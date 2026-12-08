const assert = require("node:assert/strict");
const test = require("node:test");
const { Pool } = require("pg");
const { createPostgresStorage, StorageConflictError } = require("../postgres-storage");

test("o estado PostgreSQL só transfere o documento quando muda e isola alterações concorrentes", async (context) => {
  let revision = 0n;
  let payload = { users: [{ id: "mecanico", active: true }] };
  const reads = [];
  context.mock.method(Pool.prototype, "connect", async () => ({
    query: async () => ({ rows: [] }),
    release() {},
  }));
  context.mock.method(Pool.prototype, "query", async (sql, values) => {
    if (sql.includes("CASE WHEN revision <>")) {
      const knownRevision = String(values[0]);
      reads.push(knownRevision);
      return { rows: [{
        revision: String(revision),
        payload: knownRevision === String(revision) ? null : structuredClone(payload),
      }] };
    }
    assert.match(sql, /WHERE id = 1 AND revision = \$2/);
    const [state, expectedRevision] = values;
    if (String(expectedRevision) !== String(revision)) return { rows: [] };
    payload = JSON.parse(state);
    revision += 1n;
    return { rows: [{ revision: String(revision) }] };
  });

  const storage = createPostgresStorage("postgres://postgres@127.0.0.1/postgres", () => ({ users: [] }));
  const draft = await storage.read();
  draft.users[0].active = false;
  const previous = await storage.read();
  assert.equal(previous.users[0].active, true);
  assert.deepEqual(reads, ["-1", "0"]);

  await storage.write(draft);
  draft.users[0].active = true;
  assert.equal((await storage.read()).users[0].active, false);
  assert.deepEqual(reads, ["-1", "0", "1"]);
  await assert.rejects(storage.write(previous), StorageConflictError);

  payload.users[0].active = true;
  revision += 1n;
  assert.equal((await storage.read()).users[0].active, true);
  assert.equal((await storage.read()).users[0].active, true);
  assert.deepEqual(reads, ["-1", "0", "1", "1", "2"]);
});
