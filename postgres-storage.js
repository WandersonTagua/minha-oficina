const { Pool } = require("pg");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { isServicePhotoReference, mapServicePhotos, photoKey, separateServicePhotos } = require("./service-photos");

class StorageUnavailableError extends Error {
  constructor(code) {
    super("Armazenamento persistente indisponível.");
    this.code = code;
  }
}

class StorageConflictError extends Error {}

function createPostgresStorage(connectionString, createEmptyStore) {
  let url;
  try {
    url = new URL(connectionString);
    if (!["postgres:", "postgresql:"].includes(url.protocol)) throw new Error();
  } catch {
    throw new Error("DATABASE_URL precisa conter uma conexão PostgreSQL válida.");
  }
  let ssl;
  if (/\.pooler\.supabase\.com$|^db\.[a-z0-9]+\.supabase\.co$/.test(url.hostname)) {
    for (const parameter of ["ssl", "sslmode", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) {
      url.searchParams.delete(parameter);
    }
    ssl = {
      ca: readFileSync(path.join(__dirname, "certs", "supabase-prod-ca-2021.crt"), "utf8"),
      rejectUnauthorized: true,
    };
  } else if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    url.searchParams.set("sslmode", "verify-full");
    url.searchParams.delete("uselibpqcompat");
  }
  const connection = { connectionString: url.href, ...(ssl && { ssl }) };
  const pool = new Pool({ ...connection, max: 4, connectionTimeoutMillis: 8000 });
  // A lookup may hold an advisory lock while the external provider responds.
  const vehicleLookupPool = new Pool({ ...connection, max: 4, connectionTimeoutMillis: 12000 });
  pool.on("error", (error) => console.error("PostgreSQL: conexão inativa perdida", error.code || "sem código"));
  vehicleLookupPool.on("error", (error) => console.error("PostgreSQL: conexão de consulta de placa perdida", error.code || "sem código"));
  const revisions = new WeakMap();
  let stateSnapshot;
  let setup;
  let serviceView;
  let serviceViewRequest;

  async function run(operation) {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof StorageConflictError) throw error;
      throw new StorageUnavailableError(error.code);
    }
  }

  async function inTransaction(operation) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await operation(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  async function insertPhotos(client, photos) {
    if (!photos.length) return;
    await client.query(`
      INSERT INTO minha_oficina_dev.service_photos (service_id, reference, data_url)
      SELECT service_id, reference, data_url
      FROM jsonb_to_recordset($1::jsonb) AS photo(service_id text, reference text, data_url text)
      ON CONFLICT (service_id, reference) DO NOTHING
    `, [JSON.stringify(photos)]);
  }

  function initialize() {
    setup ||= run(() => inTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('minha_oficina_dev'))");
      await client.query(`
        CREATE SCHEMA IF NOT EXISTS minha_oficina_dev;
        REVOKE ALL ON SCHEMA minha_oficina_dev FROM PUBLIC;
        CREATE TABLE IF NOT EXISTS minha_oficina_dev.app_state (
          id integer PRIMARY KEY CHECK (id = 1),
          revision bigint NOT NULL DEFAULT 0,
          payload jsonb NOT NULL
        );
        CREATE TABLE IF NOT EXISTS minha_oficina_dev.media (
          name text PRIMARY KEY,
          contents bytea NOT NULL
        );
        CREATE TABLE IF NOT EXISTS minha_oficina_dev.service_photos (
          service_id text NOT NULL,
          reference text NOT NULL,
          data_url text NOT NULL,
          PRIMARY KEY (service_id, reference)
        );
        CREATE TABLE IF NOT EXISTS minha_oficina_dev.vehicle_lookup (
          plate text PRIMARY KEY,
          payload jsonb NOT NULL
        );
        CREATE TABLE IF NOT EXISTS minha_oficina_dev.obd_explanations (
          code text PRIMARY KEY,
          payload jsonb NOT NULL
        );
        CREATE TABLE IF NOT EXISTS minha_oficina_dev.api_usage_monthly (
          month text NOT NULL,
          provider text NOT NULL,
          model text NOT NULL,
          outcome text NOT NULL,
          count bigint NOT NULL,
          input_tokens bigint NOT NULL,
          output_tokens bigint NOT NULL,
          thinking_tokens bigint NOT NULL,
          total_tokens bigint NOT NULL,
          reported bigint NOT NULL,
          PRIMARY KEY (month, provider, model, outcome)
        );
        CREATE TABLE IF NOT EXISTS minha_oficina_dev.notification_outbox (
          id uuid PRIMARY KEY,
          user_id text NOT NULL,
          payload jsonb NOT NULL,
          attempts integer NOT NULL DEFAULT 0,
          created_at timestamptz NOT NULL DEFAULT now(),
          available_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS notification_outbox_available
          ON minha_oficina_dev.notification_outbox (available_at, created_at);
        ALTER TABLE minha_oficina_dev.app_state ENABLE ROW LEVEL SECURITY;
        ALTER TABLE minha_oficina_dev.media ENABLE ROW LEVEL SECURITY;
        ALTER TABLE minha_oficina_dev.service_photos ENABLE ROW LEVEL SECURITY;
        ALTER TABLE minha_oficina_dev.vehicle_lookup ENABLE ROW LEVEL SECURITY;
        ALTER TABLE minha_oficina_dev.obd_explanations ENABLE ROW LEVEL SECURITY;
        ALTER TABLE minha_oficina_dev.api_usage_monthly ENABLE ROW LEVEL SECURITY;
        ALTER TABLE minha_oficina_dev.notification_outbox ENABLE ROW LEVEL SECURITY;
      `);
      await client.query(
        "INSERT INTO minha_oficina_dev.app_state (id, payload) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING",
        [JSON.stringify(createEmptyStore())],
      );
      const { rows: [legacy] } = await client.query(`
        SELECT payload->'services' AS services FROM minha_oficina_dev.app_state
        WHERE id = 1 AND payload->>'servicePhotosVersion' IS DISTINCT FROM '1' FOR UPDATE
      `);
      if (legacy) {
        const { records, photos } = separateServicePhotos(legacy.services);
        await insertPhotos(client, photos);
        await client.query(`
          UPDATE minha_oficina_dev.app_state
          SET payload = jsonb_set(payload, '{services}', $1::jsonb) || '{"servicePhotosVersion":1}'::jsonb,
            revision = revision + 1
          WHERE id = 1
        `, [JSON.stringify(records)]);
      }
    })).catch((error) => {
      setup = undefined;
      throw error;
    });
    return setup;
  }

  return {
    initialize,
    async check() {
      await initialize();
      await run(async () => {
        const { rowCount } = await pool.query("SELECT 1 FROM minha_oficina_dev.app_state WHERE id = 1");
        if (!rowCount) throw new Error("Estado ausente.");
      });
    },
    async read() {
      await initialize();
      return run(async () => {
        // Ask PostgreSQL for the document only when the stored revision differs.
        const snapshot = stateSnapshot;
        const { rows: [row] } = await pool.query(
          "SELECT revision, CASE WHEN revision <> $1::bigint THEN payload END AS payload FROM minha_oficina_dev.app_state WHERE id = 1",
          [snapshot?.revision ?? "-1"],
        );
        const payload = row?.payload ?? (row && row.revision === snapshot?.revision ? snapshot.payload : null);
        if (!Array.isArray(payload?.users)) throw new Error("Estado inválido.");
        if (!stateSnapshot || BigInt(stateSnapshot.revision) < BigInt(row.revision)) {
          stateSnapshot = { revision: row.revision, payload, references: separateServicePhotos(payload.services).references };
        }
        const store = structuredClone(payload);
        revisions.set(store, {
          revision: row.revision,
          references: stateSnapshot.revision === row.revision ? stateSnapshot.references : separateServicePhotos(payload.services).references,
        });
        return store;
      });
    },
    async readServiceView(loadStore, project) {
      await initialize();
      return run(async () => {
        // Recheck the database revision for each read, including changes to authentication and access.
        const { rows: [row] } = await pool.query("SELECT revision FROM minha_oficina_dev.app_state WHERE id = 1");
        if (serviceView?.revision === row.revision) return serviceView.payload;
        if (serviceViewRequest?.revision === row.revision) return serviceViewRequest.promise;
        const promise = loadStore().then((store) => {
          const { revision } = revisions.get(store);
          const payload = project(store);
          if (!serviceView || BigInt(revision) >= BigInt(serviceView.revision)) serviceView = { revision, payload };
          return payload;
        });
        serviceViewRequest = { revision: row.revision, promise };
        try {
          return await promise;
        } finally {
          if (serviceViewRequest?.promise === promise) serviceViewRequest = null;
        }
      });
    },
    async write(store, notification) {
      return run(async () => {
        const previous = revisions.get(store);
        if (!previous) throw new StorageConflictError();
        const { records, photos, references } = separateServicePhotos(store.services);
        const added = photos.filter(({ service_id, reference }) => !previous.references.has(photoKey(service_id, reference)));
        const removed = [...previous.references].filter(([key]) => !references.has(key)).map(([, photo]) => photo);
        const serialized = JSON.stringify({ ...store, services: records, servicePhotosVersion: 1 });
        const values = [serialized, previous.revision];
        const save = `
          UPDATE minha_oficina_dev.app_state
          SET payload = $1::jsonb, revision = revision + 1
          WHERE id = 1 AND revision = $2
          RETURNING revision
        `;
        const saveState = async (client) => {
          const { rows } = notification ? await client.query(`
          WITH saved AS (${save}), queued AS (
            INSERT INTO minha_oficina_dev.notification_outbox (id, user_id, payload)
            SELECT $3::uuid, $4, $5::jsonb FROM saved
            RETURNING id
          )
          SELECT revision FROM saved CROSS JOIN queued
        `, [...values, notification.id, notification.userId, JSON.stringify(notification.payload)])
            : await client.query(save, values);
          if (!rows.length) throw new StorageConflictError();
          return rows[0].revision;
        };
        const revision = added.length || removed.length ? await inTransaction(async (client) => {
          const savedRevision = await saveState(client);
          await insertPhotos(client, added);
          if (removed.length) {
            await client.query(`
              DELETE FROM minha_oficina_dev.service_photos AS stored
              USING jsonb_to_recordset($1::jsonb) AS removed(service_id text, reference text)
              WHERE stored.service_id = removed.service_id AND stored.reference = removed.reference
            `, [JSON.stringify(removed)]);
          }
          return savedRevision;
        }) : await saveState(pool);
        revisions.set(store, { revision, references });
        if (!stateSnapshot || BigInt(stateSnapshot.revision) < BigInt(revision)) {
          stateSnapshot = { revision, payload: JSON.parse(serialized), references };
        }
      });
    },
    async readServicePhotos(serviceId, key) {
      await initialize();
      const { rows: [row] } = await run(() => pool.query(
        `
          WITH selected AS (SELECT CASE WHEN $2 = 'pdf' THEN service->>'platePhoto' END AS plate,
            CASE
              WHEN $2 IN ('pdf', 'dashboard') THEN COALESCE(NULLIF(service#>>'{acceptance,dashboardPhoto}', ''), service->>'dashboardPhoto')
              WHEN $2 = 'plate' THEN service->>'platePhoto'
              ELSE service #>> ARRAY['mechanicUpdates', substring($2 from '^update-([0-9]+)$'), 'photo']
            END AS photo
          FROM minha_oficina_dev.app_state, jsonb_array_elements(payload->'services') AS service
          WHERE id = 1 AND service->>'id' = $1)
          SELECT COALESCE(image.data_url, selected.photo) AS photo, COALESCE(plate.data_url, selected.plate) AS plate
          FROM selected
          LEFT JOIN minha_oficina_dev.service_photos AS image ON image.service_id = $1 AND image.reference = selected.photo
          LEFT JOIN minha_oficina_dev.service_photos AS plate ON plate.service_id = $1 AND plate.reference = selected.plate
        `, [serviceId, key],
      ));
      if (isServicePhotoReference(row?.photo) || isServicePhotoReference(row?.plate)) throw new StorageUnavailableError("SERVICE_PHOTO_MISSING");
      return row || {};
    },
    async hydrateServicePhotos(services) {
      const { references } = separateServicePhotos(services);
      if (!references.size) return services;
      const { rows } = await run(() => pool.query(`
        SELECT stored.service_id, stored.reference, stored.data_url
        FROM minha_oficina_dev.service_photos AS stored
        JOIN jsonb_to_recordset($1::jsonb) AS requested(service_id text, reference text)
          ON stored.service_id = requested.service_id AND stored.reference = requested.reference
      `, [JSON.stringify([...references.values()])]));
      const photos = new Map(rows.map((row) => [photoKey(row.service_id, row.reference), row.data_url]));
      return mapServicePhotos(services, (serviceId, value) => {
        if (!isServicePhotoReference(value)) return value;
        const photo = photos.get(photoKey(serviceId, value));
        if (!photo) throw new StorageUnavailableError("SERVICE_PHOTO_MISSING");
        return photo;
      });
    },
    async claimNotifications() {
      await initialize();
      const { rows } = await run(() => pool.query(`
        WITH pending AS (
          SELECT id FROM minha_oficina_dev.notification_outbox
          WHERE available_at <= now()
          ORDER BY available_at, created_at
          LIMIT 4 FOR UPDATE SKIP LOCKED
        )
        UPDATE minha_oficina_dev.notification_outbox AS job
        SET available_at = now() + interval '90 seconds', attempts = job.attempts + 1
        FROM pending WHERE job.id = pending.id
        RETURNING job.id, job.user_id AS "userId", job.payload, job.attempts, job.created_at AS "createdAt"
      `));
      return rows;
    },
    async settleNotification(job, channels) {
      await run(() => channels.length
        ? pool.query(`
          UPDATE minha_oficina_dev.notification_outbox
          SET available_at = now() + ($3::integer * interval '1 second'),
              payload = jsonb_set(payload, '{channels}', $4::jsonb)
          WHERE id = $1 AND attempts = $2
        `, [job.id, job.attempts, 10 * job.attempts, JSON.stringify(channels)])
        : pool.query("DELETE FROM minha_oficina_dev.notification_outbox WHERE id = $1 AND attempts = $2", [job.id, job.attempts]));
    },
    async lookupVehicle(plate, consult, cacheKey = plate) {
      await initialize();
      return run(async () => {
        const lookup = `
          SELECT payload FROM minha_oficina_dev.vehicle_lookup
          WHERE plate IN ($1, $2) ORDER BY (plate = $1) DESC LIMIT 1
        `;
        const { rows: [cached] } = await pool.query(lookup, [plate, cacheKey]);
        if (cached) return { vehicle: cached.payload, cached: true };
        const client = await vehicleLookupPool.connect();
        try {
          await client.query("BEGIN");
          await client.query("SELECT pg_advisory_xact_lock(hashtext('minha_oficina_vehicle_lookup'), hashtext($1))", [plate]);
          const { rows: [existing] } = await client.query(lookup, [plate, cacheKey]);
          const result = existing ? { vehicle: existing.payload, cached: true } : await consult();
          if (!existing && result.vehicle && !result.homolog) {
            await client.query(
              "INSERT INTO minha_oficina_dev.vehicle_lookup (plate, payload) VALUES ($1, $2::jsonb)",
              [cacheKey, JSON.stringify(result.vehicle)],
            );
          }
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK").catch(() => {});
          throw error;
        } finally {
          client.release();
        }
      });
    },
    async readObdExplanation(code) {
      await initialize();
      const { rows } = await run(() => pool.query(
        "SELECT payload FROM minha_oficina_dev.obd_explanations WHERE code = $1", [code],
      ));
      return rows[0]?.payload;
    },
    async saveObdExplanation(code, explanation) {
      await initialize();
      return run(async () => {
        const { rowCount } = await pool.query(`
          INSERT INTO minha_oficina_dev.obd_explanations (code, payload) VALUES ($1, $2::jsonb)
          ON CONFLICT (code) DO NOTHING
        `, [code, JSON.stringify(explanation)]);
        if (rowCount) return explanation;
        const { rows: [existing] } = await pool.query(
          "SELECT payload FROM minha_oficina_dev.obd_explanations WHERE code = $1", [code],
        );
        return existing.payload;
      });
    },
    async recordApiUsage(month, entry) {
      await initialize();
      await run(() => pool.query(`
        INSERT INTO minha_oficina_dev.api_usage_monthly AS usage
          (month, provider, model, outcome, count, input_tokens, output_tokens, thinking_tokens, total_tokens, reported)
        VALUES ($1, $2, $3, $4, 1, $5, $6, $7, $8, $9)
        ON CONFLICT (month, provider, model, outcome) DO UPDATE SET
          count = usage.count + 1,
          input_tokens = usage.input_tokens + EXCLUDED.input_tokens,
          output_tokens = usage.output_tokens + EXCLUDED.output_tokens,
          thinking_tokens = usage.thinking_tokens + EXCLUDED.thinking_tokens,
          total_tokens = usage.total_tokens + EXCLUDED.total_tokens,
          reported = usage.reported + EXCLUDED.reported
      `, [month, entry.provider, entry.model, entry.outcome, entry.inputTokens, entry.outputTokens,
        entry.thinkingTokens, entry.totalTokens, entry.reported]));
    },
    async readApiUsage(month) {
      await initialize();
      const { rows } = await run(() => pool.query(`
        SELECT provider, model, outcome, count, input_tokens AS "inputTokens", output_tokens AS "outputTokens",
          thinking_tokens AS "thinkingTokens", total_tokens AS "totalTokens", reported
        FROM minha_oficina_dev.api_usage_monthly WHERE month = $1
      `, [month]));
      return rows.map(({ provider, model, outcome, count, inputTokens, outputTokens, thinkingTokens, totalTokens, reported }) => ({
        provider, model, outcome, count: Number(count), inputTokens: Number(inputTokens), outputTokens: Number(outputTokens),
        thinkingTokens: Number(thinkingTokens), totalTokens: Number(totalTokens), reported: Number(reported),
      }));
    },
    async mediaSize(name) {
      await initialize();
      const { rows } = await run(() => pool.query("SELECT octet_length(contents) AS size FROM minha_oficina_dev.media WHERE name = $1", [name]));
      return rows[0]?.size ?? null;
    },
    async readMedia(name, range) {
      await initialize();
      const { rows } = await run(() => range
        ? pool.query("SELECT substring(contents FROM $2::integer FOR $3::integer) AS contents FROM minha_oficina_dev.media WHERE name = $1",
          [name, range.start + 1, range.end - range.start + 1])
        : pool.query("SELECT contents FROM minha_oficina_dev.media WHERE name = $1", [name]));
      return rows[0]?.contents || null;
    },
    async writeMedia(name, contents) {
      await initialize();
      await run(() => pool.query("INSERT INTO minha_oficina_dev.media (name, contents) VALUES ($1, $2)", [name, contents]));
    },
    async deleteMedia(name) {
      await initialize();
      await run(() => pool.query("DELETE FROM minha_oficina_dev.media WHERE name = $1", [name]));
    },
  };
}

module.exports = { createPostgresStorage, StorageConflictError, StorageUnavailableError };
