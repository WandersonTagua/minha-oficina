const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { setTimeout: wait } = require("node:timers/promises");
const webPush = require("web-push");
const androidPush = require("./android-push");
const { createPostgresStorage, StorageConflictError, StorageUnavailableError } = require("./postgres-storage");
const { renderServicePdf } = require("./service-pdf");
const { explainObdCode } = require("./obd-explanation");
const { researchEngineOil } = require("./oil-research");

const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const root = __dirname;
const dataFile = process.env.DATA_FILE || path.join(root, "data", "store.json");
const mediaDir = process.env.MEDIA_DIR || path.join(path.dirname(dataFile), "media");
const storageBackend = process.env.STORAGE_BACKEND?.trim() || "file";
if (!["file", "postgres"].includes(storageBackend)) {
  throw new Error("STORAGE_BACKEND precisa ser file ou postgres.");
}
const postgresStorage = storageBackend === "postgres"
  ? createPostgresStorage(process.env.DATABASE_URL, createEmptyStore)
  : null;
const obdFile = `${dataFile}.obd.json`;
const apiUsageFile = `${dataFile}.api-usage.json`;
const obdStorage = postgresStorage || {
  readObdExplanation(code) {
    return readOptionalJsonFile(obdFile)[code];
  },
  saveObdExplanation(code, explanation) {
    const explanations = readOptionalJsonFile(obdFile);
    if (explanations[code]) return explanations[code];
    explanations[code] = explanation;
    try {
      writeJsonFile(obdFile, explanations);
    } catch (error) {
      throw new StorageUnavailableError(error.code);
    }
    return explanation;
  },
};
const ownerSetupKey = String(process.env.OWNER_SETUP_KEY || "").trim();
const resendApiKey = String(process.env.RESEND_API_KEY || "").trim();
const emailFrom = String(process.env.ACCOUNT_EMAIL_FROM || "").trim();
const accountEmailOrigin = String(process.env.ACCOUNT_EMAIL_ORIGIN || "").trim();
const parsedAccountEmailOrigin = URL.canParse(accountEmailOrigin) ? new URL(accountEmailOrigin) : null;
const accountEmailEnabled = Boolean(resendApiKey && emailFrom && parsedAccountEmailOrigin?.protocol === "https:"
  && !parsedAccountEmailOrigin.username && !parsedAccountEmailOrigin.password);
const devSeedKey = String(process.env.DEV_SEED_KEY || "").trim();
const devSeedEnabledDefault = process.env.NODE_ENV === "production" ? "false" : "true";
const devSeedEnabled = /^(1|true|yes|on)$/i.test(String(process.env.DEV_SEED_ENABLED || devSeedEnabledDefault).trim());
const vapidSubject = process.env.VAPID_SUBJECT || "mailto:cgerenciador@gmail.com";
const vapidPublicKey = process.env.VAPID_PUBLIC_KEY || "";
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || "";
const vehicleApiUrl = process.env.VEHICLE_API_URL || "";
const simpleVehicleApiUrl = process.env.VEHICLE_API_SIMPLE_URL || "";
const vehicleApiProvider = String(process.env.VEHICLE_API_PROVIDER || "").trim().toLocaleLowerCase("pt-BR")
  || (vehicleApiUrl.includes("apibrasil") ? "apibrasil" : "generic");
const usesApiBrasil = ["apibrasil", "apibrasil-agrupados"].includes(vehicleApiProvider);
const vehicleApiKey = process.env.VEHICLE_API_KEY || "";
const vehicleApiType = process.env.VEHICLE_API_TYPE || "";
const vehicleApiHomolog = process.env.VEHICLE_API_HOMOLOG !== "false";
const groupedVehicleApiUrl = "https://gateway.apibrasil.io/api/v2/consulta/veiculos/credits";
const termsVersion = "2026-09-16.1";
const subscriptionRetentionDays = 60;
const registrationInviteLifetimeDays = 7;
const accessLogRetentionDays = 183;
const sessionLifetimeSeconds = 30 * 24 * 60 * 60;
const accountEmailAttempts = new Map();
const loginAttempts = new Map();
const autonomousApplicationAttempts = new Map();
const vehicleLookupsInProgress = new Map();
const oilChassisLookups = new Map();
const salesDateFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
});

const staticFiles = new Map([
  ["/", "index.html"],
  ["/tv", "tv.html"],
  ["/tv.html", "tv.html"],
  ["/index.html", "index.html"],
  ["/styles.css", "styles.css"],
  ["/app.js", "app.js"],
  ["/sales-tickets.js", "sales-tickets.js"],
  ["/tv.css", "tv.css"],
  ["/tv.js", "tv.js"],
  ["/manifest.webmanifest", "manifest.webmanifest"],
  ["/service-worker.js", "service-worker.js"],
  ["/icon.svg", "icon-192.png"],
  ["/favicon.ico", "favicon.png"],
  ["/favicon.png", "favicon.png"],
  ["/apple-touch-icon.png", "apple-touch-icon.png"],
  ["/icon-192.png", "icon-192.png"],
  ["/icon-512.png", "icon-512.png"],
  ["/icon-maskable.png", "icon-maskable.png"],
  ["/termos", "terms.html"],
  ["/termos.html", "terms.html"],
  ["/privacidade", "privacy.html"],
  ["/privacidade.html", "privacy.html"],
]);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".ogv": "video/ogg",
};

if (!postgresStorage) ensureStore();

function ensureStore() {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.mkdirSync(mediaDir, { recursive: true });
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(createEmptyStore(), null, 2), { mode: 0o600 });
  }
  try {
    fs.chmodSync(dataFile, 0o600);
  } catch {
    // Alguns sistemas de arquivos não oferecem permissões POSIX.
  }
}

function createEmptyStore() {
  return {
    users: [],
    authSessions: {},
    organizations: [],
    customers: [],
    registrationInvites: [],
    autonomousApplications: [],
    auditLog: [],
    accessLog: [],
    attendance: [],
    services: [],
    vehicles: [],
    vehicleLookupCache: {},
    push: {
      subscriptions: [],
      vapid: null,
    },
    tv: {
      mechanic: "",
      queue: [],
      notice: "Colaboradores: verifiquem todas as lâmpadas do veículo para evitar acidentes.",
      highlight: "Promoção do dia: alinhamento por apenas R$44,99",
      audioMuted: true,
      queueSource: "manual",
      playlist: [],
      updatedAt: new Date().toISOString(),
    },
  };
}

async function readStore({ strict = false, retryMigration = true } = {}) {
  try {
    const store = postgresStorage ? await postgresStorage.read() : JSON.parse(fs.readFileSync(dataFile, "utf8"));
    if (strict && !Array.isArray(store.users)) throw new Error("Cadastro de usuários inválido.");
    store.users ||= [];
    store.organizations ||= [];
    store.customers ||= [];
    store.registrationInvites ||= [];
    store.auditLog ||= [];
    store.accessLog ||= [];
    store.attendance ||= [];
    store.services ||= [];
    store.vehicles ||= [];
    store.push ||= {};
    store.push.subscriptions ||= [];
    store.tv ||= createEmptyStore().tv;
    store.tv.queue ||= [];
    store.tv.playlist ||= [];
    if (migrateStore(store)) await writeStore(store);
    return store;
  } catch (error) {
    if (retryMigration && error instanceof StorageConflictError) return readStore({ strict, retryMigration: false });
    if (strict || postgresStorage) throw error;
    return createEmptyStore();
  }
}

function migrateStore(store) {
  let changed = false;
  store.push ||= {};
  store.push.subscriptions ||= [];
  store.registrationInvites ||= [];
  store.auditLog ||= [];
  store.accessLog ||= [];
  store.vehicles ||= [];
  const accessLogLimit = Date.now() - accessLogRetentionDays * 86400000;
  const retainedAccessLog = store.accessLog.filter((entry) => new Date(entry.accessedAt).getTime() >= accessLogLimit);
  if (retainedAccessLog.length !== store.accessLog.length) {
    store.accessLog = retainedAccessLog;
    changed = true;
  }
  const inviteExpirationLimit = Date.now() - registrationInviteLifetimeDays * 86400000;
  store.registrationInvites.forEach((invite) => {
    if (invite.status === "open" && new Date(invite.createdAt).getTime() < inviteExpirationLimit) {
      invite.status = "expired";
      invite.expiredAt = new Date().toISOString();
      invite.submission = null;
      changed = true;
    }
    if (["approved", "rejected"].includes(invite.status) && invite.submission) {
      invite.submission = null;
      changed = true;
    }
  });
  if (!vapidPublicKey && !vapidPrivateKey && !store.push.vapid) {
    store.push.vapid = webPush.generateVAPIDKeys();
    changed = true;
  }
  store.users.forEach((user, index) => {
    if (!user.role) {
      user.role = index === 0 ? "owner" : "manager";
      changed = true;
    }
    if (!["owner", "manager", "employee", "reception", "counter", "cashier", "warehouse", "autonomous"].includes(user.role)) {
      user.role = "employee";
      changed = true;
    }
    if (user.active === undefined) {
      user.active = true;
      changed = true;
    }
    if (user.role === "manager" && !user.organizationId) {
      const organization = createOrganization(store, user.profile?.shop || user.name || "Oficina");
      user.organizationId = organization.id;
      changed = true;
    }
  });
  (store.attendance || []).forEach((entry) => {
    if (!entry.id) {
      entry.id = crypto.randomUUID();
      changed = true;
    }
    if (!entry.arrivedAt) {
      entry.arrivedAt = entry.checkedInAt || new Date().toISOString();
      changed = true;
    }
    if (!entry.queuePositionAt) {
      entry.queuePositionAt = entry.checkedInAt || entry.arrivedAt;
      changed = true;
    }
    if (!entry.queueEvents) {
      entry.queueEvents = [{ type: "check-in", at: entry.arrivedAt }];
      changed = true;
    }
  });
  (store.services || []).forEach((service) => {
    if (!service.timeLog) {
      service.timeLog = {};
      changed = true;
    }
    if (service.acceptedAt && !service.timeLog.startedAt) {
      service.timeLog.startedAt = service.acceptedAt;
      changed = true;
    }
    if (service.finishedAt && !service.timeLog.finishedAt) {
      service.timeLog.finishedAt = service.finishedAt;
      changed = true;
    }
    if (!service.acceptance) {
      service.acceptance = {
        plate: service.plate || "",
        mileage: service.mileage || "",
        dashboardPhoto: service.dashboardPhoto || "",
        vehicle: service.vehicle || null,
        acceptedAt: service.acceptedAt || "",
      };
      changed = true;
    }
    if (service.dashboardPhoto && !service.acceptance.dashboardPhoto) {
      service.acceptance.dashboardPhoto = service.dashboardPhoto;
      changed = true;
    }
    if (service.plate && service.vehicle) {
      const scope = service.autonomous ? service.mechanicId : "";
      if (!findVehicle(store, service.plate, scope)) {
        upsertVehicle(store, service.plate, service.vehicle, scope);
        changed = true;
      }
    }
  });
  (store.organizations || []).forEach((organization) => {
    if (!organization.subscription) {
      organization.subscription = createSubscription("monthly");
      changed = true;
    }
    if (refreshSubscriptionStatus(organization.subscription)) {
      changed = true;
    }
    if (["blocked", "expired"].includes(organization.subscription.status) && !organization.subscription.retentionUntil) {
      const retentionStart = organization.subscription.blockedAt
        || organization.subscription.expiredAt
        || organization.subscription.updatedAt
        || new Date().toISOString();
      organization.subscription.retentionUntil = addRetentionPeriod(retentionStart);
      changed = true;
    }
    if (organization.legalName === undefined) {
      organization.legalName = "";
      organization.cnpj = "";
      organization.phone = "";
      organization.email = "";
      organization.address = "";
      organization.city = "";
      organization.state = "";
      organization.logo = "";
      organization.terms = { accepted: false, acceptedAt: "", version: "" };
      changed = true;
    }
    if (!organization.location) {
      organization.location = { latitude: null, longitude: null, radiusMeters: 150 };
      changed = true;
    }
  });
  return changed;
}

async function writeStore(store, notification) {
  if (postgresStorage) return postgresStorage.write(store, notification);
  writeJsonFile(dataFile, store);
}

function writeJsonFile(file, value) {
  const temporaryFile = `${file}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(temporaryFile, file);
}

function readOptionalJsonFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw new StorageUnavailableError(error.code);
  }
}

function apiUsageMonth(at = new Date()) {
  return salesDateFormatter.format(at).slice(0, 7);
}

function tokenUsageCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

async function recordApiUsage({ provider, model = "", outcome, at = new Date(), usage }) {
  const month = apiUsageMonth(at);
  const inputTokens = tokenUsageCount(usage?.promptTokenCount);
  const outputTokens = tokenUsageCount(usage?.candidatesTokenCount);
  const thinkingTokens = tokenUsageCount(usage?.thoughtsTokenCount);
  const totalTokens = tokenUsageCount(usage?.totalTokenCount);
  const reported = Number(Number.isSafeInteger(usage?.totalTokenCount) && usage.totalTokenCount >= 0);
  const next = { provider, model, outcome, count: 1, inputTokens, outputTokens, thinkingTokens, totalTokens, reported };
  try {
    if (postgresStorage) {
      await postgresStorage.recordApiUsage(month, next);
      return;
    }
    const store = readOptionalJsonFile(apiUsageFile);
    const entries = store[month] ||= [];
    const prior = entries.find((entry) => entry.provider === provider && entry.model === model && entry.outcome === outcome);
    if (prior) {
      for (const field of ["count", "inputTokens", "outputTokens", "thinkingTokens", "totalTokens", "reported"]) {
        prior[field] += next[field];
      }
    } else {
      entries.push(next);
    }
    writeJsonFile(apiUsageFile, store);
  } catch (error) {
    console.warn("Uso de APIs: falha ao registrar", provider, error instanceof StorageUnavailableError ? error.code || "armazenamento" : "arquivo");
  }
}

function userForExport(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organizationId: user.organizationId || "",
    active: user.active !== false,
    profile: user.profile || {},
    tools: user.tools || [],
    createdAt: user.createdAt,
  };
}

function inviteForExport(invite) {
  return {
    id: invite.id,
    status: invite.status,
    createdAt: invite.createdAt,
    submittedAt: invite.submittedAt || "",
    approvedAt: invite.approvedAt || "",
    rejectedAt: invite.rejectedAt || "",
    expiredAt: invite.expiredAt || "",
    organizationId: invite.organizationId || "",
    managerId: invite.managerId || "",
  };
}

function organizationExport(store, organizationId, generatedAt = new Date().toISOString()) {
  const organization = findOrganization(store, organizationId);
  const services = (store.services || []).filter((service) => service.organizationId === organizationId);
  const plates = new Set(services.map((service) => normalizePlate(service.plate)).filter(Boolean));
  return {
    metadata: {
      generatedAt,
      scope: "organization",
      organizationId,
      organizationName: organization?.name || "Oficina",
      version: 2,
      excludesAuthenticationSecrets: true,
    },
    data: {
      users: (store.users || []).filter((item) => item.organizationId === organizationId).map(userForExport),
      organizations: organization ? [organization] : [],
      customers: (store.customers || []).filter((customer) => customer.organizationId === organizationId),
      registrationInvites: [],
      attendance: (store.attendance || []).filter((entry) => entry.organizationId === organizationId),
      services,
      vehicles: (store.vehicles || []).filter((vehicle) => !vehicle.scope && plates.has(normalizePlate(vehicle.plate))),
      tv: organization?.tv || store.tv || createEmptyStore().tv,
    },
  };
}

function backupForUser(store, user) {
  const generatedAt = new Date().toISOString();
  if (user.role !== "owner") return organizationExport(store, user.organizationId, generatedAt);
  return {
    metadata: {
      generatedAt,
      scope: "platform",
      version: 2,
      excludesAuthenticationSecrets: true,
    },
    data: {
      users: (store.users || []).map(userForExport),
      organizations: store.organizations || [],
      customers: store.customers || [],
      registrationInvites: (store.registrationInvites || []).map(inviteForExport),
      attendance: store.attendance || [],
      services: store.services || [],
      vehicles: store.vehicles || [],
      tv: store.tv || createEmptyStore().tv,
      auditLog: store.auditLog || [],
    },
  };
}

function recordAudit(store, actor, action, details = {}) {
  store.auditLog ||= [];
  store.auditLog.push({
    id: crypto.randomUUID(),
    action,
    actorUserId: actor?.id || "system",
    actorRole: actor?.role || "system",
    organizationId: details.organizationId || actor?.organizationId || "",
    targetId: details.targetId || "",
    plan: details.plan || "",
    createdAt: new Date().toISOString(),
  });
  if (store.auditLog.length > 5000) store.auditLog = store.auditLog.slice(-5000);
}

function recordApplicationAccess(store, user, request) {
  store.accessLog ||= [];
  store.accessLog.push({
    id: crypto.randomUUID(),
    userId: user.id,
    organizationId: user.organizationId || "",
    ipAddress: loginAddress(request),
    accessedAt: new Date().toISOString(),
  });
}

async function getVapidKeys(store) {
  if (vapidPublicKey && vapidPrivateKey) {
    return { publicKey: vapidPublicKey, privateKey: vapidPrivateKey };
  }
  store.push ||= {};
  if (!store.push.vapid) {
    store.push.vapid = webPush.generateVAPIDKeys();
    await writeStore(store);
  }
  return store.push.vapid;
}

async function configureWebPush(store) {
  const keys = await getVapidKeys(store);
  webPush.setVapidDetails(vapidSubject, keys.publicKey, keys.privateKey);
  return keys;
}

function normalizeSubscription(subscription) {
  if (!subscription || typeof subscription !== "object") return null;
  if (!subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) return null;
  return {
    endpoint: String(subscription.endpoint),
    expirationTime: subscription.expirationTime || null,
    keys: {
      p256dh: String(subscription.keys.p256dh),
      auth: String(subscription.keys.auth),
    },
  };
}

async function sendWebPushToUser(store, userId, payload) {
  const subscriptions = store.push?.subscriptions || [];
  const targets = subscriptions.filter((item) => item.userId === userId);
  if (!targets.length) return false;
  await configureWebPush(store);
  const message = JSON.stringify({ ...payload, recipientId: userId });
  const failedEndpoints = new Set();
  const results = await Promise.all(
    targets.map(async (item) => {
      try {
        await webPush.sendNotification(item.subscription, message, { timeout: 5000 });
        return true;
      } catch (error) {
        if ([400, 403, 404, 410].includes(error.statusCode)) failedEndpoints.add(item.subscription.endpoint);
        return false;
      }
    }),
  );
  if (failedEndpoints.size) {
    try {
      const currentStore = await readStore();
      currentStore.push.subscriptions = currentStore.push.subscriptions.filter(
        (item) => item.userId !== userId || !failedEndpoints.has(item.subscription.endpoint),
      );
      await writeStore(currentStore);
    } catch {
      // An outdated subscription can be cleaned up on the next delivery.
    }
  }
  return results.includes(true);
}

async function sendAndroidPushToUser(store, userId, payload) {
  if (!androidPush.enabled) return false;
  const targets = Object.entries(store.authSessions || {}).filter(([, session]) =>
    session.userId === userId && session.expiresAt > Date.now() && session.androidPushToken);
  const results = await Promise.all(targets.map(([, session]) => androidPush.send(session.androidPushToken, payload)));
  if (results.includes("unregistered")) {
    try {
      const currentStore = await readStore();
      let changed = false;
      for (const [index, [digest, target]] of targets.entries()) {
        const session = currentStore.authSessions?.[digest];
        if (results[index] === "unregistered" && session?.androidPushToken === target.androidPushToken) {
          delete session.androidPushToken;
          changed = true;
        }
      }
      if (changed) await writeStore(currentStore);
    } catch {
      // Keep a delivery that succeeded even if cleaning an expired registration fails.
    }
  }
  return results.includes("sent");
}

async function sendPushToUser(store, userId, payload) {
  const results = await Promise.allSettled([
    sendWebPushToUser(store, userId, payload),
    sendAndroidPushToUser(store, userId, payload),
  ]);
  return results.some((result) => result.status === "fulfilled" && result.value);
}

const pushSenders = {
  web: sendWebPushToUser,
  android: sendAndroidPushToUser,
};

function pushChannelsForUser(store, userId) {
  const channels = [];
  if ((store.push?.subscriptions || []).some((item) => item.userId === userId)) channels.push("web");
  if (androidPush.enabled && Object.values(store.authSessions || {}).some((session) =>
    session.userId === userId && session.expiresAt > Date.now() && session.androidPushToken)) channels.push("android");
  return channels;
}

async function saveServiceAndNotification(request, store, userId, payload) {
  const deferred = postgresStorage && request.headers["x-oficina-notifications"] === "queued";
  if (deferred) {
    const channels = pushChannelsForUser(store, userId);
    const job = channels.length ? { id: crypto.randomUUID(), userId, payload: { ...payload, channels } } : undefined;
    await writeStore(store, job);
    return { notificationQueued: Boolean(job) };
  }
  await writeStore(store);
  return { notificationSent: await sendPushToUser(store, userId, payload).catch(() => false) };
}

let drainingNotifications = false;
let notificationTimer;

async function drainNotifications() {
  if (!postgresStorage || drainingNotifications || !server.listening) return;
  drainingNotifications = true;
  try {
    for (let batch = 0; batch < 3 && server.listening; batch += 1) {
      const jobs = await postgresStorage.claimNotifications();
      if (!jobs.length) break;
      const store = await readStore({ strict: true });
      await Promise.all(jobs.map(async (job) => {
        const { channels, ...payload } = job.payload;
        const { serviceId, sound, approvedAt } = payload;
        const user = store.users.find((item) => item.id === job.userId && item.role === "employee" && item.active !== false);
        const service = store.services.find((item) => item.id === serviceId && item.mechanicId === job.userId);
        const relevant = sound === "dispatched" ? service?.status === "pending"
          : sound === "approved" && service?.status === "approval_granted" && service.approvedAt === approvedAt;
        const expired = Date.now() - new Date(job.createdAt).getTime() >= 5 * 60_000;
        if (expired || job.attempts > 3 || !user || !relevant ||
          subscriptionAccessError(findOrganization(store, user.organizationId))) {
          await postgresStorage.settleNotification(job, []);
          return;
        }
        const pending = pushChannelsForUser(store, job.userId).filter((channel) => channels.includes(channel));
        const outcomes = await Promise.allSettled(pending.map((channel) => pushSenders[channel](store, job.userId, payload)));
        const retry = job.attempts < 3
          ? pending.filter((_, index) => outcomes[index].status !== "fulfilled" || !outcomes[index].value)
          : [];
        await postgresStorage.settleNotification(job, retry);
      }));
    }
  } catch (error) {
    console.warn("Fila de notificações: nova tentativa após falha", error.code || "indisponível");
  } finally {
    drainingNotifications = false;
  }
}

function normalizeEmail(value) {
  return String(value || "").trim().toLocaleLowerCase("pt-BR");
}

function sanitizeText(value, maxLength = 200) {
  return String(value || "").trim().slice(0, maxLength);
}

function onlyDigits(value, maxLength = 30) {
  return String(value || "").replace(/\D/g, "").slice(0, maxLength);
}

function normalizePlate(value) {
  return String(value || "").replace(/[^a-z0-9]/gi, "").toLocaleUpperCase("pt-BR").slice(0, 12);
}

function isBrazilianPlate(plate) {
  return /^[A-Z]{3}(?:\d{4}|\d[A-Z]\d{2})$/.test(plate);
}

function cleanVehicleData(body = {}) {
  return {
    plate: normalizePlate(body.plate),
    brand: sanitizeText(body.brand || body.marca, 80),
    model: sanitizeText(body.model || body.modelo, 100),
    year: sanitizeText(body.year || body.ano, 20),
    color: sanitizeText(body.color || body.cor, 50),
    source: sanitizeText(body.source, 40) || "manual",
    updatedAt: new Date().toISOString(),
  };
}

function findVehicle(store, plate, scope = "") {
  const cleanPlate = normalizePlate(plate);
  return (store.vehicles || []).find((vehicle) => vehicle.plate === cleanPlate && (vehicle.scope || "") === scope) || null;
}

function upsertVehicle(store, plate, data = {}, scope = "") {
  const vehicle = cleanVehicleData({ ...data, plate });
  if (data.technicalDetails) vehicle.technicalDetails = data.technicalDetails;
  if (!vehicle.plate) return null;
  store.vehicles ||= [];
  const existing = findVehicle(store, vehicle.plate, scope);
  if (existing) {
    ["brand", "model", "year", "color"].forEach((field) => {
      if (vehicle[field]) existing[field] = vehicle[field];
    });
    if (vehicle.technicalDetails) existing.technicalDetails = vehicle.technicalDetails;
    existing.source = vehicle.source || existing.source || "manual";
    existing.updatedAt = vehicle.updatedAt;
    return existing;
  }
  vehicle.id = crypto.randomUUID();
  if (scope) vehicle.scope = scope;
  store.vehicles.push(vehicle);
  return vehicle;
}

function firstFilledValue(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return "";
}

function vehicleResponseCandidates(data) {
  if (!data || typeof data !== "object") return [];
  const candidates = [data];
  ["data", "dados", "response", "result", "resultado", "vehicle", "veiculo", "VEICULO"].forEach((field) => {
    const value = data[field];
    if (value && typeof value === "object") {
      candidates.push(value);
      if (Array.isArray(value)) candidates.push(...value.filter((item) => item && typeof item === "object"));
    }
  });
  return candidates;
}

function vehicleFromApiResponse(data, plate, source = "api") {
  const candidates = vehicleResponseCandidates(data);
  const read = (...keys) => {
    for (const item of candidates) {
      const value = firstFilledValue(...keys.map((key) => item[key]));
      if (value) return value;
    }
    return "";
  };
  const vehicle = cleanVehicleData({
    plate,
    brand: read("brand", "marca", "MARCA", "marca_veiculo", "Marca"),
    model: read("model", "modelo", "MODELO", "modelo_veiculo", "Modelo", "versao", "VERSAO"),
    year: read("year", "ano", "ANO", "anoModelo", "ano_modelo", "ano_fabricacao", "anoFabricacao"),
    color: read("color", "cor", "COR", "cor_veiculo", "Cor"),
    source,
  });
  return vehicle.brand || vehicle.model || vehicle.year || vehicle.color ? vehicle : null;
}

function firstVehicleModel(...values) {
  return values.find((value) =>
    typeof value === "string" && value.trim() && !/^(?:true|false|\[object Object\])$/i.test(value.trim())
  )?.trim() || "";
}

function vehicleModelFromDetails(details) {
  return firstVehicleModel(
    details?.modeloDetalhes?.sintetico,
    details?.modelo,
    details?.modelo_bruto,
    details?.modeloDetalhes?.nome,
    details?.modeloDetalhes?.descricao,
    details?.modelo?.nome,
    details?.modelo?.descricao,
  );
}

function withLookupVehicleModel(vehicle) {
  if (firstVehicleModel(vehicle.model)) return vehicle;
  return { ...vehicle, model: sanitizeText(vehicleModelFromDetails(vehicle.technicalDetails), 100) };
}

function groupedVehicleFromDetails(plate, details) {
  return {
    ...cleanVehicleData({
      plate,
      brand: firstFilledValue(details.marcaDetalhes?.nome, details.marca, details.fabricante),
      model: vehicleModelFromDetails(details),
      year: firstFilledValue(details.ano_modelo, details.ano_fabricacao),
      color: details.cor?.descricao || details.cor?.nome || (typeof details.cor === "string" ? details.cor : details.cor_veiculo),
      source: "apibrasil-agrupados",
    }),
    technicalDetails: details,
  };
}

async function lookupSharedVehicle(plate, store, simple) {
  const cacheKey = simple ? `simple:${plate}` : plate;
  let apiUsage;
  const consult = async (snapshot) => {
    const previous = snapshot.vehicles.find((vehicle) => vehicle.plate === plate && vehicle.technicalDetails);
    if (previous) return { vehicle: groupedVehicleFromDetails(plate, previous.technicalDetails), cached: true };
    return lookupVehicleFromApi(plate, simple, (entry) => { apiUsage = entry; });
  };
  const pending = vehicleLookupsInProgress.get(cacheKey);
  if (pending) {
    const result = await pending;
    return result.vehicle && !result.homolog ? { ...result, cached: true } : result;
  }
  const operation = postgresStorage ? postgresStorage.lookupVehicle(plate, () => consult(store), cacheKey) : (async () => {
    if (simple && vehicleLookupsInProgress.has(plate)) {
      const full = await vehicleLookupsInProgress.get(plate);
      if (full.vehicle && !full.homolog) return { ...full, cached: true };
    }
    const latest = await readStore();
    const cached = latest.vehicleLookupCache?.[plate] || latest.vehicleLookupCache?.[cacheKey];
    if (cached) return { vehicle: cached, cached: true };
    const result = await consult(latest);
    if (result.vehicle && !result.homolog) {
      const current = await readStore();
      current.vehicleLookupCache ||= {};
      current.vehicleLookupCache[cacheKey] = result.vehicle;
      await writeStore(current);
    }
    return result;
  })();
  vehicleLookupsInProgress.set(cacheKey, operation);
  try {
    return await operation;
  } finally {
    vehicleLookupsInProgress.delete(cacheKey);
    if (apiUsage) await recordApiUsage(apiUsage);
  }
}

async function saveVehicleLookupForScope(plate, apiVehicle, scope, simple) {
  for (let attempt = 0; ; attempt += 1) {
    const store = await readStore();
    if (scope && !store.users.some((user) => user.id === scope && user.active !== false)) {
      return withLookupVehicleModel(apiVehicle);
    }
    const existing = findVehicle(store, plate, scope);
    if (existing && (existing.technicalDetails || (!simple && !apiVehicle.technicalDetails))) {
      return withLookupVehicleModel(existing);
    }
    const vehicle = upsertVehicle(store, plate, withLookupVehicleModel(apiVehicle), scope);
    try {
      await writeStore(store);
      return vehicle;
    } catch (error) {
      if (!(error instanceof StorageConflictError) || attempt >= 2) throw error;
    }
  }
}

function vehicleAuthorizationHeader() {
  if (!vehicleApiKey) return {};
  const value = vehicleApiKey.trim();
  return {
    Authorization: /^bearer\s+/i.test(value) ? value : `Bearer ${value}`,
    "x-api-key": value,
  };
}

function normalizeChassis(value) {
  return typeof value === "string" ? value.toUpperCase().replace(/[\s-]/g, "") : "";
}

async function requestOilChassisIdentification(chassis) {
  const at = new Date();
  let outcome = "error";
  try {
    const { Authorization } = vehicleAuthorizationHeader();
    const response = await fetch(groupedVehicleApiUrl, {
      method: "POST",
      headers: { Authorization, "Content-Type": "application/json", Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({ tipo: "agregados-chassi", chassi: chassis, homolog: false }),
    });
    const payload = response.ok ? await response.json() : null;
    if (!response.ok || payload?.error !== false) {
      await response.body?.cancel().catch(() => {});
      const status = response.ok ? Number(payload?.status_code) : response.status;
      if (status === 402) {
        return { status: 402, body: { error: "Saldo insuficiente na APIBrasil. Confirme o motor manualmente." } };
      }
      if ([401, 403].includes(status)) {
        return { status: 502, body: { error: "A APIBrasil recusou a consulta por chassi. Confira o acesso ao Decodificador de Chassi." } };
      }
      return { status: 502, body: { error: "Consulta por chassi indisponível. Confirme o motor manualmente." } };
    }
    const details = payload?.data;
    if (!payload.homolog && payload.api_limit_for !== "homolog" && normalizeChassis(details?.chassi) === chassis) {
      const vehicle = groupedVehicleFromDetails("", details);
      const version = firstVehicleModel(details.versao, details.versao?.nome);
      const model = version && !vehicle.model.toLowerCase().includes(version.toLowerCase())
        ? [vehicle.model, version].filter(Boolean).join(" ") : vehicle.model;
      const identification = {
        brand: vehicle.brand.slice(0, 64),
        model: model.slice(0, 80),
        year: String(details.ano_modelo || "").match(/^\d{4}$/)?.[0] || "",
        engine: sanitizeText(firstVehicleModel(details.motor_descricao, details.codigo_motor), 64),
        fuel: sanitizeText(firstVehicleModel(details.combustivel, details.combustivel?.descricao), 50),
      };
      if (Object.values(identification).some(Boolean)) {
        outcome = "success";
        return { status: 200, body: { identification } };
      }
    }
    outcome = "no_data";
    return { status: 404, body: { error: "Não foi possível confirmar os dados pelo chassi. Confira o motor manualmente." } };
  } catch {
    return { status: 502, body: { error: "Consulta por chassi indisponível. Confirme o motor manualmente." } };
  } finally {
    await recordApiUsage({ provider: "apibrasil", model: "agregados-chassi", outcome, at });
  }
}

async function lookupOilChassis(chassis, userId) {
  const cacheKey = crypto.createHash("sha256").update(userId + ":" + chassis).digest("hex");
  const now = Date.now();
  for (const [key, entry] of oilChassisLookups) {
    if (entry.expiresAt <= now) oilChassisLookups.delete(key);
  }
  const existing = oilChassisLookups.get(cacheKey);
  if (existing) {
    const result = await existing.result;
    if (result.status === 200) await recordApiUsage({ provider: "apibrasil", model: "agregados-chassi", outcome: "cache" });
    return result;
  }
  const entry = { result: requestOilChassisIdentification(chassis), expiresAt: Infinity };
  oilChassisLookups.set(cacheKey, entry);
  const result = await entry.result;
  if (result.status === 200) {
    entry.expiresAt = now + 24 * 60 * 60_000;
    if (oilChassisLookups.size > 256) {
      const oldest = [...oilChassisLookups].find(([, item]) => Number.isFinite(item.expiresAt));
      if (oldest) oilChassisLookups.delete(oldest[0]);
    }
  } else {
    oilChassisLookups.delete(cacheKey);
  }
  return result;
}

async function lookupVehicleFromApi(plate, simple, reportUsage) {
  const provider = vehicleApiProvider;
  const grouped = !simple && provider === "apibrasil-agrupados";
  const endpoint = simple ? simpleVehicleApiUrl || groupedVehicleApiUrl
    : vehicleApiUrl || (grouped ? groupedVehicleApiUrl : "");
  if (!endpoint || ((grouped || simple) && !vehicleApiKey.trim())) return { lookupStatus: "not_configured" };
  if ((grouped || simple) && !isBrazilianPlate(plate)) return { lookupStatus: "invalid_plate" };
  const url = endpoint.replace("{plate}", encodeURIComponent(plate));
  const headers = vehicleAuthorizationHeader();
  const options = { headers, signal: null };
  if (provider === "apibrasil" || grouped || simple) {
    const body = simple ? { tipo: "agregados-simples", placa: plate, homolog: vehicleApiHomolog } : grouped
      ? {
          tipo: "veicular-agrupados",
          placa: plate,
          agrupados: { "agregados-propria": true, fipe: false, "proprietario-atual": false },
          homolog: vehicleApiHomolog,
        }
      : { placa: plate, homolog: false };
    if (!grouped && !simple && vehicleApiType) body.tipo = vehicleApiType;
    options.method = "POST";
    options.headers = { "Content-Type": "application/json", Accept: "application/json" };
    if (headers.Authorization) options.headers.Authorization = headers.Authorization;
    options.body = JSON.stringify(body);
  }
  const at = new Date();
  const result = await requestVehicleFromApi(url, options, { grouped, simple, provider, plate });
  if (usesApiBrasil) {
    const outcome = result.homolog ? "homologation" : result.vehicle ? "success"
      : result.lookupStatus === "not_found" ? "no_data" : "error";
    reportUsage({ provider: "apibrasil", model: simple ? "agregados-simples" : "", outcome, at });
  }
  return result;
}

async function requestVehicleFromApi(url, options, { grouped, simple, provider, plate }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), grouped ? 12000 : 8000);
  try {
    options.signal = controller.signal;
    const response = await fetch(url, options);
    if (!response.ok) return { lookupStatus: "provider_error", upstreamStatus: response.status };
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== "object") return { lookupStatus: "unexpected_response" };
    if (grouped) {
      const block = data?.["veicular-agrupados"]?.["agregados-propria"];
      const details = block?.data?.dados;
      if (data.error || block?.error) return { lookupStatus: "provider_error" };
      if (!block?.data || !Object.hasOwn(block.data, "dados")) return { lookupStatus: "unexpected_response" };
      if (!details || (typeof details === "object" && !Object.keys(details).length)) return { lookupStatus: "not_found" };
      if (typeof details !== "object" || Array.isArray(details)) return { lookupStatus: "unexpected_response" };
      return {
        vehicle: groupedVehicleFromDetails(plate, details),
        homolog: vehicleApiHomolog || data.homolog === true,
      };
    }
    if (data.error) return { lookupStatus: "provider_error" };
    if (simple) {
      if (!Object.hasOwn(data, "data")) return { lookupStatus: "unexpected_response" };
      if (!data.data || (typeof data.data === "object" && !Object.keys(data.data).length)) return { lookupStatus: "not_found" };
      if (typeof data.data !== "object" || Array.isArray(data.data)) return { lookupStatus: "unexpected_response" };
      const details = data.data;
      const vehicle = cleanVehicleData({
        plate,
        brand: details.marca?.fabricante,
        model: firstVehicleModel(details.marca?.modelo),
        year: firstFilledValue(details.ano?.modelo, details.ano?.fabricacao),
        color: details.cor,
        source: "apibrasil-simples",
      });
      if (!vehicle.brand && !vehicle.model && !vehicle.year && !vehicle.color) return { lookupStatus: "not_found" };
      return { vehicle, homolog: vehicleApiHomolog || data.homolog === true };
    }
    const vehicle = vehicleFromApiResponse(data, plate, provider === "apibrasil" ? "apibrasil" : "api");
    return vehicle ? { vehicle } : { lookupStatus: "not_found" };
  } catch {
    return { lookupStatus: controller.signal.aborted ? "timeout" : "connection_error" };
  } finally {
    clearTimeout(timeout);
  }
}

function sanitizeImageDataUrl(value) {
  const text = String(value || "");
  if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(text)) return "";
  return text.length <= 1_500_000 ? text : "";
}

function slugify(value) {
  const base = sanitizeText(value, 80)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || `oficina-${crypto.randomBytes(3).toString("hex")}`;
}

function createOrganization(store, name) {
  return createOrganizationWithPlan(store, name, "monthly");
}

function normalizePlan(plan) {
  if (plan === "trial") return "trial";
  return plan === "annual" ? "annual" : "monthly";
}

function addPlanPeriod(fromDate, plan) {
  const date = new Date(fromDate);
  const cleanPlan = normalizePlan(plan);
  if (cleanPlan === "trial") {
    date.setDate(date.getDate() + 7);
  } else if (cleanPlan === "annual") {
    date.setFullYear(date.getFullYear() + 1);
  } else {
    date.setMonth(date.getMonth() + 1);
  }
  return date.toISOString();
}

function createSubscription(plan = "monthly") {
  const cleanPlan = normalizePlan(plan);
  const now = new Date();
  return {
    plan: cleanPlan,
    status: "active",
    expiresAt: addPlanPeriod(now, cleanPlan),
    updatedAt: now.toISOString(),
  };
}

function createTrialSubscription() {
  const now = new Date();
  return {
    plan: "trial",
    status: "active",
    expiresAt: addPlanPeriod(now, "trial"),
    updatedAt: now.toISOString(),
  };
}

function addRetentionPeriod(fromDate) {
  const date = new Date(fromDate);
  date.setDate(date.getDate() + subscriptionRetentionDays);
  return date.toISOString();
}

function refreshSubscriptionStatus(subscription, now = new Date()) {
  if (!subscription || subscription.status !== "active" || !subscription.expiresAt) return false;
  const expiresAt = new Date(subscription.expiresAt);
  if (Number.isNaN(expiresAt.getTime()) || expiresAt > now) return false;
  subscription.status = "expired";
  subscription.expiredAt = expiresAt.toISOString();
  subscription.retentionUntil ||= addRetentionPeriod(now);
  subscription.updatedAt = now.toISOString();
  return true;
}

function publicOrganizationSubscription(organization) {
  const subscription = organization?.subscription || createSubscription("monthly");
  const expiresAt = subscription.expiresAt ? new Date(subscription.expiresAt) : null;
  const remainingMilliseconds = expiresAt && !Number.isNaN(expiresAt.getTime())
    ? expiresAt.getTime() - Date.now()
    : null;
  const daysRemaining = remainingMilliseconds === null ? null : Math.max(0, Math.ceil(remainingMilliseconds / 86400000));
  return {
    ...subscription,
    daysRemaining,
    expiringSoon: subscription.status === "active" && daysRemaining !== null && daysRemaining <= 3,
    retentionDays: subscriptionRetentionDays,
    canDelete: ["blocked", "expired"].includes(subscription.status) && Boolean(
      subscription.retentionUntil && new Date(subscription.retentionUntil) <= new Date(),
    ),
  };
}

function createOrganizationWithPlan(store, name, plan = "monthly", details = {}) {
  const id = crypto.randomUUID();
  const baseSlug = slugify(name);
  let slug = baseSlug;
  let count = 2;
  while ((store.organizations || []).some((item) => item.slug === slug)) {
    slug = `${baseSlug}-${count}`;
    count += 1;
  }
  const organization = {
    id,
    name: sanitizeText(name, 120) || "Oficina",
    legalName: sanitizeText(details.legalName, 160),
    cnpj: onlyDigits(details.cnpj, 14),
    phone: sanitizeText(details.phone, 30),
    email: normalizeEmail(details.email),
    address: sanitizeText(details.address, 220),
    city: sanitizeText(details.city, 80),
    state: sanitizeText(details.state, 2).toLocaleUpperCase("pt-BR"),
    logo: sanitizeImageDataUrl(details.logo),
    terms: {
      accepted: Boolean(details.termsAccepted),
      acceptedAt: details.termsAccepted ? details.termsAcceptedAt || new Date().toISOString() : "",
      version: details.termsAccepted ? details.termsVersion || termsVersion : "",
    },
    slug,
    tv: {
      ...createEmptyStore().tv,
      queueSource: "attendance",
    },
    location: {
      latitude: null,
      longitude: null,
      radiusMeters: 150,
    },
    subscription: plan === "trial" ? createTrialSubscription() : createSubscription(plan),
    createdAt: new Date().toISOString(),
  };
  store.organizations ||= [];
  store.organizations.push(organization);
  return organization;
}

function organizationName(store, organizationId) {
  return (store.organizations || []).find((item) => item.id === organizationId)?.name || "";
}

function organizationSlug(store, organizationId) {
  return (store.organizations || []).find((item) => item.id === organizationId)?.slug || "";
}

function findOrganization(store, organizationId) {
  return (store.organizations || []).find((item) => item.id === organizationId) || null;
}

function normalizeCoordinate(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseWorkshopCoordinate(value) {
  const text = String(value ?? "").trim().replace(",", ".");
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
  return normalizeCoordinate(text);
}

function distanceInMeters(from, to) {
  const earthRadius = 6371000;
  const toRadians = (value) => (value * Math.PI) / 180;
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const deltaLat = toRadians(to.latitude - from.latitude);
  const deltaLon = toRadians(to.longitude - from.longitude);
  const a = Math.sin(deltaLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function publicOrganizationLocation(organization) {
  const location = organization?.location || {};
  return {
    latitude: normalizeCoordinate(location.latitude),
    longitude: normalizeCoordinate(location.longitude),
    radiusMeters: Number(location.radiusMeters || 150),
  };
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function passwordMatches(password, user) {
  const candidate = Buffer.from(hashPassword(password, user.passwordSalt).hash, "hex");
  const saved = Buffer.from(user.passwordHash, "hex");
  return candidate.length === saved.length && crypto.timingSafeEqual(candidate, saved);
}

function createUser({ name, email, password, role, organizationId = "", profile = {} }) {
  const passwordData = hashPassword(password);
  return createUserWithPasswordData({ name, email, passwordData, role, organizationId, profile });
}

function createUserWithPasswordData({ name, email, passwordData, role, organizationId = "", profile = {} }) {
  return {
    id: crypto.randomUUID(),
    name,
    email,
    role,
    organizationId,
    active: true,
    passwordSalt: passwordData.salt,
    passwordHash: passwordData.hash,
    profile: {
      name,
      specialty: profile.specialty || "",
      phone: profile.phone || "",
      shop: profile.shop || "",
    },
    tools: [],
    createdAt: new Date().toISOString(),
  };
}

function createFreeAutonomousUser({ name, email, passwordData, acceptedAt, version }) {
  const user = createUserWithPasswordData({ name, email, passwordData, role: "autonomous" });
  user.autonomousPlan = "free";
  user.terms = { accepted: true, acceptedAt, version };
  return user;
}

const accountEmailDigest = (token) => crypto.createHash("sha256").update(token).digest("hex");

function prepareAccountEmail(user, kind, recipient = user.email) {
  const token = crypto.randomBytes(32).toString("base64url");
  const now = Date.now();
  const minutes = kind === "verify" ? 60 : 30;
  const action = {
    kind, email: user.email, digest: accountEmailDigest(token), issuedAt: now, expiresAt: now + minutes * 60_000,
  };
  if (kind === "change") user.pendingEmailChange = { ...action, newEmail: recipient };
  else user.accountEmailAction = action;
  const url = new URL("/", accountEmailOrigin);
  url.hash = new URLSearchParams({ account: kind, token }).toString();
  const subject = {
    verify: "Confirme seu e-mail no Minha Oficina",
    reset: "Redefina sua senha do Minha Oficina",
    change: "Confirme seu novo e-mail no Minha Oficina",
  }[kind];
  return { from: emailFrom, to: [recipient], subject,
    text: `${subject}\n\n${url.href}\n\nO link vale por ${minutes} minutos. Se você não solicitou, ignore esta mensagem.` };
}

async function sendAccountEmail(message) {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(message),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) console.error("Falha no envio de e-mail de conta. HTTP", response.status);
    return response.ok;
  } catch {
    console.error("Falha na comunicação com o serviço de e-mail de conta.");
    return false;
  }
}

function accountEmailInUse(store, email) {
  return store.users.some((user) => user.email === email)
    || (store.autonomousApplications || []).some((application) => application.email === email);
}

function pendingAccountEmailChange(user) {
  return user.pendingEmailChange || user.pendingOwnerEmail;
}

function canConfirmAccountEmailChange(user) {
  return user.role === "owner" || (user.role === "autonomous" && user.emailVerifiedAddress !== user.email);
}

function isOperationalRole(role) {
  return ["manager", "reception", "counter"].includes(role);
}

function normalizeTeamRole(value, fallback = "employee") {
  const role = sanitizeText(value, 20);
  return ["employee", "manager", "reception", "counter", "cashier", "warehouse"].includes(role) ? role : fallback;
}

function roleLabel(role) {
  const labels = {
    owner: "Dono do site",
    autonomous: "Mecânico autônomo",
    manager: "Administrador da oficina",
    reception: "Recepção",
    counter: "Balcão",
    cashier: "Caixa",
    warehouse: "Almoxarifado",
    employee: "Mecânico",
  };
  return labels[role] || role;
}

function setUserPassword(user, password) {
  const passwordData = hashPassword(password);
  user.passwordSalt = passwordData.salt;
  user.passwordHash = passwordData.hash;
  delete user.accountEmailAction;
  delete user.pendingEmailChange;
  delete user.pendingOwnerEmail;
}

function ensureSeedUser(store, data) {
  const email = normalizeEmail(data.email);
  let user = store.users.find((item) => item.email === email);
  if (!user) {
    user = createUser({
      name: data.name,
      email,
      password: data.password,
      role: data.role,
      organizationId: data.organizationId,
      profile: data.profile,
    });
    store.users.push(user);
  } else {
    user.name = data.name;
    user.role = data.role;
    user.organizationId = data.organizationId || "";
    user.profile = {
      ...(user.profile || {}),
      name: data.name,
      specialty: data.profile?.specialty || "",
      phone: data.profile?.phone || "",
      shop: data.profile?.shop || "",
    };
    user.tools ||= [];
    user.active = data.active !== undefined ? Boolean(data.active) : true;
    setUserPassword(user, data.password);
  }
  return user;
}

function seedTools(user, tools) {
  user.tools ||= [];
  if (user.tools.length) return;
  user.tools.push(
    ...tools.map((tool) => cleanTool({
      name: tool.name,
      brand: tool.brand,
      model: tool.model,
      category: tool.category,
      date: tool.date,
      price: tool.price,
      serial: tool.serial,
      notes: tool.notes,
      photo: "",
    })),
  );
}

function seedAttendance(store, user, minutesAgo) {
  const existing = (store.attendance || []).find((entry) => entry.userId === user.id && entry.active);
  if (existing) return;
  const checkedInAt = new Date(Date.now() - minutesAgo * 60 * 1000).toISOString();
  store.attendance.push({
    id: crypto.randomUUID(),
    userId: user.id,
    name: user.name,
    organizationId: user.organizationId,
    checkedInAt,
    arrivedAt: checkedInAt,
    queuePositionAt: checkedInAt,
    queueEvents: [{ type: "check-in", at: checkedInAt }],
    active: true,
  });
}

function seedTestData(store, { reset = false } = {}) {
  if (reset) {
    store.users = [];
    store.organizations = [];
    store.attendance = [];
    store.services = [];
    store.push ||= {};
    store.push.subscriptions = [];
  }
  store.users ||= [];
  store.organizations ||= [];
  store.attendance ||= [];
  store.services ||= [];

  let organization = (store.organizations || []).find((item) => item.slug === "oficina-teste");
  if (!organization) {
    organization = createOrganizationWithPlan(store, "Oficina Teste", "monthly");
    organization.slug = "oficina-teste";
  }
  organization.subscription ||= createSubscription("monthly");
  organization.subscription.status = "active";
  organization.tv = {
    ...(organization.tv || createEmptyStore().tv),
    mechanic: "Wanderson",
    queueSource: "attendance",
    notice: "Ambiente de teste: confira as ordens de serviço e a fila.",
    highlight: "Teste de painel TV ativo",
  };

  const password = "12345678";
  const owner = ensureSeedUser(store, {
    name: "Dono Teste",
    email: "dono@minhaoficina.teste",
    password,
    role: "owner",
    profile: { shop: "Minha Oficina Plataforma" },
  });
  const manager = ensureSeedUser(store, {
    name: "Gestor Oficina Teste",
    email: "gestor@minhaoficina.teste",
    password,
    role: "manager",
    organizationId: organization.id,
    profile: { shop: organization.name },
  });
  const mechanics = [
    ensureSeedUser(store, {
      name: "Wanderson Mecânico",
      email: "wanderson@mecanico.teste",
      password,
      role: "employee",
      organizationId: organization.id,
      profile: { specialty: "Diagnóstico", shop: organization.name },
    }),
    ensureSeedUser(store, {
      name: "Henrique Mecânico",
      email: "henrique@mecanico.teste",
      password,
      role: "employee",
      organizationId: organization.id,
      profile: { specialty: "Suspensão", shop: organization.name },
    }),
    ensureSeedUser(store, {
      name: "Leo Mecânico",
      email: "leo@mecanico.teste",
      password,
      role: "employee",
      organizationId: organization.id,
      profile: { specialty: "Elétrica", shop: organization.name },
    }),
  ];

  seedTools(manager, [
    { name: "Scanner automotivo", brand: "Launch", model: "CRP", category: "Diagnóstico", date: "2026-01-10", price: 1800, serial: "TESTE-001", notes: "Ferramenta da oficina." },
    { name: "Carregador de bateria", brand: "JFA", model: "150A", category: "Elétrica", date: "2026-02-15", price: 650, serial: "TESTE-002", notes: "Uso compartilhado." },
  ]);
  seedTools(mechanics[0], [
    { name: "Multímetro", brand: "Minipa", model: "ET-1002", category: "Elétrica", date: "2025-09-12", price: 120, serial: "WAN-001", notes: "Ferramenta do mecânico." },
    { name: "Jogo de soquetes", brand: "Gedore", model: "1/2", category: "Manual", date: "2025-11-20", price: 380, serial: "WAN-002", notes: "Completo." },
  ]);
  seedTools(mechanics[1], [
    { name: "Torquímetro", brand: "Vonder", model: "20-100Nm", category: "Manual", date: "2025-10-05", price: 260, serial: "HEN-001", notes: "Calibrado." },
  ]);

  seedAttendance(store, mechanics[0], 25);
  seedAttendance(store, mechanics[1], 15);
  seedAttendance(store, mechanics[2], 5);

  return {
    ok: true,
    organization: {
      name: organization.name,
      slug: organization.slug,
      plan: organization.subscription.plan,
      status: organization.subscription.status,
    },
    credentials: {
      password,
      owner: owner.email,
      manager: manager.email,
      mechanics: mechanics.map((user) => user.email),
    },
  };
}

function canManageTeam(user) {
  return user.role === "owner" || user.role === "manager";
}

function canOperateYard(user) {
  return isOperationalRole(user.role);
}

function ensureTeamAccess(user, response) {
  if (!canManageTeam(user)) {
    sendJson(response, 403, { error: "Acesso restrito ao gestor." });
    return false;
  }
  return true;
}

function attendanceQueue(store, organizationId) {
  const activeUsers = new Set((store.users || []).filter((user) => user.active !== false).map((user) => user.id));
  return (store.attendance || [])
    .filter((entry) => entry.active && activeUsers.has(entry.userId) && (!organizationId || entry.organizationId === organizationId))
    .sort((a, b) => new Date(a.queuePositionAt || a.checkedInAt) - new Date(b.queuePositionAt || b.checkedInAt));
}

function isUserPresent(store, userId) {
  return (store.attendance || []).some((entry) => entry.userId === userId && entry.active);
}

function busyMechanicIds(store, organizationId) {
  return new Set(
    (store.services || [])
      .filter(
        (service) =>
          service.organizationId === organizationId &&
          ["pending", "running", "paused"].includes(service.status),
      )
      .map((service) => service.mechanicId),
  );
}

function availableAttendanceQueue(store, organizationId) {
  const busy = busyMechanicIds(store, organizationId);
  return attendanceQueue(store, organizationId).filter((entry) => !busy.has(entry.userId));
}

function moveMechanicToEndOfQueue(store, userId) {
  const entry = (store.attendance || []).find((item) => item.userId === userId && item.active);
  if (entry) {
    const now = new Date().toISOString();
    entry.queuePositionAt = now;
    entry.lastReturnedAt = now;
    entry.queueEvents ||= [];
    entry.queueEvents.push({ type: "return-to-queue", at: now });
  }
}

function publicAttendance(entry) {
  return {
    userId: entry.userId,
    name: entry.name,
    organizationId: entry.organizationId,
    checkedInAt: entry.arrivedAt || entry.checkedInAt,
    arrivedAt: entry.arrivedAt || entry.checkedInAt,
    queuePositionAt: entry.queuePositionAt || entry.checkedInAt,
    lastReturnedAt: entry.lastReturnedAt || "",
  };
}

function projectServiceStore(store) {
  return {
    authSessions: store.authSessions,
    users: store.users,
    organizations: store.organizations,
    attendance: store.attendance,
    registrationInvites: store.registrationInvites,
    tv: store.tv,
    services: store.services.map((service) => ({
      ...service,
      dashboardPhoto: Boolean(service.dashboardPhoto),
      platePhoto: Boolean(service.platePhoto),
      acceptance: service.acceptance && { ...service.acceptance, dashboardPhoto: Boolean(service.acceptance.dashboardPhoto) },
      mechanicUpdates: (service.mechanicUpdates || []).map((update) => ({ ...update, photo: Boolean(update.photo) })),
    })),
  };
}

function publicService(service, includeChargedAmount = false, compact = false) {
  const acceptance = service.acceptance || {};
  const usePhotoUrls = compact || Boolean(postgresStorage);
  const photoUrl = (photo, key) => usePhotoUrls && photo
    ? `/api/services/${encodeURIComponent(service.id)}/photos/${encodeURIComponent(key)}`
    : photo || "";
  const dashboardPhoto = photoUrl(acceptance.dashboardPhoto || service.dashboardPhoto, "dashboard");
  const updates = service.mechanicUpdates || [];
  return {
    id: service.id,
    organizationId: service.organizationId,
    mechanicId: service.mechanicId,
    mechanicName: service.mechanicName,
    managerId: service.managerId,
    managerName: service.managerName,
    customerName: service.customerName || "",
    title: service.title,
    notes: service.notes,
    mechanicUpdates: usePhotoUrls ? updates.map((update, index) => ({ ...update, photo: photoUrl(update.photo, `update-${index}`) })) : updates,
    status: service.status,
    plate: service.plate || "",
    mileage: service.mileage || "",
    dashboardPhoto,
    ...(service.autonomous ? { platePhoto: photoUrl(service.platePhoto, "plate"), historyEditVersion: service.historyEditVersion || 0 } : {}),
    acceptance: {
      plate: acceptance.plate || service.plate || "",
      mileage: acceptance.mileage || service.mileage || "",
      vehicleOwnerName: acceptance.vehicleOwnerName || "",
      dashboardPhoto,
      acceptedAt: acceptance.acceptedAt || service.acceptedAt || "",
      vehicle: acceptance.vehicle || service.vehicle || null,
    },
    vehicle: acceptance.vehicle || service.vehicle || null,
    timeLog: service.timeLog || {},
    rejectionReason: service.rejectionReason || "",
    createdAt: service.createdAt,
    acceptedAt: service.acceptedAt || "",
    rejectedAt: service.rejectedAt || "",
    finishedAt: service.finishedAt || "",
    pausedAt: service.pausedAt || "",
    pausedFromStatus: service.pausedFromStatus || "",
    approvalPausedAt: service.approvalPausedAt || "",
    approvedAt: service.approvedAt || "",
    ...(includeChargedAmount ? {
      chargedAmountCents: service.chargedAmountCents ?? null,
      serviceItems: service.serviceItems || [],
    } : {}),
  };
}

function activeServiceStatuses() {
  return ["pending", "running", "paused", "approval_paused", "approval_granted"];
}

function servicesInScope(store, user) {
  return store.services.filter((service) => user.role === "autonomous"
    ? service.autonomous === true && service.mechanicId === user.id
    : !service.autonomous && service.organizationId === user.organizationId);
}

function isClosedService(service) {
  return ["finished", "rejected"].includes(service.status);
}

function compareServiceDates(first, second, includeAcceptance = false) {
  const date = (service) => service.finishedAt || service.rejectedAt || (includeAcceptance && service.acceptedAt) || service.createdAt || "";
  return Date.parse(date(second)) - Date.parse(date(first)) || String(first.id).localeCompare(String(second.id));
}

function serviceRecordsVersion(records) {
  const hash = crypto.createHash("sha256");
  for (const service of records) {
    hash.update(JSON.stringify([service.id, service.plate, service.status, service.finishedAt, service.rejectedAt, service.acceptedAt,
      service.pausedAt, service.approvalPausedAt, service.approvedAt, service.historyEditVersion, service.mechanicUpdates?.length]));
  }
  return hash.digest("hex").slice(0, 20);
}

function servicesPayload(store, user, compact = false) {
  const services = servicesInScope(store, user);
  const active = services.filter((service) => activeServiceStatuses().includes(service.status))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  if (canOperateYard(user)) {
    const records = services.filter((service) => service.plate);
    return {
      availableMechanics: availableAttendanceQueue(store, user.organizationId).map(publicAttendance),
      active: active.map((service) => publicService(service, false, compact)),
      ...(compact ? { recordsVersion: serviceRecordsVersion(records) }
        : { all: records.sort((a, b) => compareServiceDates(a, b, true)).map((service) => publicService(service)) }),
    };
  }
  if (["employee", "autonomous"].includes(user.role)) {
    const history = services.filter((service) => service.mechanicId === user.id && isClosedService(service));
    return {
      mine: active.filter((service) => service.mechanicId === user.id)
        .map((service) => publicService(service, true, compact)),
      ...(compact ? { recordsVersion: serviceRecordsVersion(history) }
        : { history: history.sort((a, b) => compareServiceDates(a, b)).map((service) => publicService(service, true)) }),
    };
  }
  return { availableMechanics: [], active: [], mine: [], history: [] };
}

function normalizeServiceSearch(value) {
  return String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function matchesHistoryQuery(service, query) {
  if (!query) return true;
  const plate = normalizePlate(query);
  if (plate && normalizePlate(service.plate).includes(plate)) return true;
  const vehicle = service.acceptance?.vehicle || service.vehicle;
  const description = normalizeServiceSearch([service.plate, service.acceptance?.vehicleOwnerName,
    vehicle?.brand, vehicle?.model].filter(Boolean).join(" "));
  return normalizeServiceSearch(query).split(/\s+/).every((word) => description.includes(word));
}

function pastServiceSuggestions(store, user, query) {
  const normalize = (text) => normalizeServiceSearch(text).replace(/\s+/g, " ").trim();
  const search = normalize(query);
  if (search.length < 2) return [];
  const matches = new Map();
  const orders = servicesInScope(store, user).filter((service) => service.status === "finished")
    .sort((a, b) => compareServiceDates(a, b));
  for (const order of orders) {
    const items = order.serviceItems?.length ? order.serviceItems.slice().reverse()
      : [{ description: order.title, amountCents: order.chargedAmountCents }];
    for (const item of items) {
      if (!item.description || !Number.isSafeInteger(item.amountCents)) continue;
      const key = normalize(item.description);
      if (key === "atendimento" || !key.includes(search) || matches.has(key)) continue;
      matches.set(key, { description: item.description, amountCents: item.amountCents });
      if (matches.size === 5) return [...matches.values()];
    }
  }
  return [...matches.values()];
}

function startService(store, service, body, scope = "") {
  const plate = scope ? normalizePlate(body.plate) : sanitizeText(body.plate, 12).toLocaleUpperCase("pt-BR");
  const mileage = sanitizeText(body.mileage, 20);
  const dashboardPhoto = String(body.dashboardPhoto || "");
  if (!plate || (!service.autonomous && !mileage) || !dashboardPhoto.startsWith("data:image/")) return false;
  const acceptedAt = new Date().toISOString();
  const vehicle = upsertVehicle(store, plate, cleanVehicleData({ ...body.vehicle, plate }), scope) || { plate };
  service.status = "running";
  service.plate = plate;
  service.mileage = mileage;
  service.dashboardPhoto = dashboardPhoto.slice(0, 6_000_000);
  service.vehicle = vehicle;
  service.acceptance = {
    plate, mileage, vehicle, acceptedAt,
    vehicleOwnerName: sanitizeText(body.vehicleOwnerName, 120),
    dashboardPhoto: service.dashboardPhoto,
  };
  service.mechanicUpdates ||= [];
  service.acceptedAt = acceptedAt;
  service.timeLog ||= {};
  service.timeLog.startedAt = acceptedAt;
  return true;
}

function isSalesDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseChargedAmount(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(text);
  return match ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0")) : null;
}

function parseAutonomousServiceItems(items) {
  if (!Array.isArray(items) || !items.length) {
    return { error: "Adicione pelo menos um serviço realizado e informe o valor." };
  }
  const serviceItems = [];
  let chargedAmountCents = 0;
  for (const item of items) {
    const description = typeof item?.description === "string" ? sanitizeText(item.description, 140) : "";
    const amountCents = parseChargedAmount(item?.amount);
    if (!description || amountCents === null) {
      return { error: "Preencha a descrição e um valor válido para cada serviço." };
    }
    chargedAmountCents += amountCents;
    serviceItems.push({ description, amountCents });
  }
  if (!Number.isSafeInteger(chargedAmountCents)) return { error: "O valor total excede o limite permitido." };
  return { serviceItems, chargedAmountCents, title: serviceItems[0].description };
}

function publicTeamUser(user, store) {
  const organization = findOrganization(store, user.organizationId);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleLabel: roleLabel(user.role),
    active: user.active !== false,
    organizationId: user.organizationId || "",
    organizationName: organization?.name || "",
    organizationLegalName: organization?.legalName || "",
    organizationCnpj: organization?.cnpj || "",
    organizationPhone: organization?.phone || "",
    organizationEmail: organization?.email || "",
    organizationAddress: organization?.address || "",
    organizationCity: organization?.city || "",
    organizationState: organization?.state || "",
    organizationLogo: organization?.logo || "",
    organizationTerms: organization?.terms || { accepted: false, acceptedAt: "", version: "" },
    organizationSlug: organization?.slug || "",
    organizationSubscription: publicOrganizationSubscription(organization),
    createdAt: user.createdAt,
  };
}

function sessionDigest(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function requestSessionDigest(request) {
  const token = /(?:^|;\s*)session=([a-f0-9]{64})(?=;|$)/.exec(request.headers.cookie || "")?.[1];
  return token ? sessionDigest(token) : "";
}

function getSession(store, digest) {
  const session = store.authSessions?.[digest];
  return session?.expiresAt > Date.now() ? { digest, userId: session.userId } : null;
}

async function createSession(response, store, userId, request) {
  const now = Date.now();
  store.authSessions ||= {};
  for (const [digest, session] of Object.entries(store.authSessions)) {
    if (session.expiresAt <= now) delete store.authSessions[digest];
  }
  delete store.authSessions[requestSessionDigest(request)];
  const token = crypto.randomBytes(32).toString("hex");
  store.authSessions[sessionDigest(token)] = {
    userId,
    expiresAt: now + sessionLifetimeSeconds * 1000,
  };
  await writeStore(store);
  const secure = request.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionLifetimeSeconds}${secure}`,
  );
}

async function clearSession(response, request) {
  const digest = requestSessionDigest(request);
  for (let attempt = 0; digest; attempt += 1) {
    const store = await readStore({ strict: true });
    if (!store.authSessions?.[digest]) break;
    delete store.authSessions[digest];
    try {
      await writeStore(store);
      break;
    } catch (error) {
      if (!(error instanceof StorageConflictError) || attempt >= 2) throw error;
    }
  }
  const secure = request.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`,
  );
}

function invalidateUserSessions(store, userId, exceptDigest = "") {
  for (const [digest, session] of Object.entries(store.authSessions || {})) {
    if (session.userId === userId && digest !== exceptDigest) delete store.authSessions[digest];
  }
}

function invalidateOrganizationSessions(store, organizationId) {
  const userIds = new Set(
    (store.users || []).filter((user) => user.organizationId === organizationId).map((user) => user.id),
  );
  for (const [digest, session] of Object.entries(store.authSessions || {})) {
    if (userIds.has(session.userId)) delete store.authSessions[digest];
  }
}

function subscriptionAccessError(organization) {
  const status = organization?.subscription?.status;
  if (!status || status === "active") return "";
  if (status === "expired") {
    return organization.subscription.plan === "trial"
      ? "Seu período de teste terminou. Fale com o responsável pela plataforma para escolher um plano."
      : "A assinatura da oficina venceu. Fale com o responsável pela plataforma para renovar o acesso.";
  }
  return "Cadastro da oficina bloqueado. Fale com o responsável pela plataforma.";
}

function publicUser(user, store) {
  const organization = findOrganization(store, user.organizationId);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerifiedAddress === user.email,
    role: user.role || "manager",
    roleLabel: roleLabel(user.role || "manager"),
    ...(user.role === "autonomous" ? { autonomousPlan: user.autonomousPlan || "free" } : {}),
    active: user.active !== false,
    organizationId: user.organizationId || "",
    organizationName: organization?.name || "",
    organizationLegalName: organization?.legalName || "",
    organizationLogo: organization?.logo || "",
    organizationSlug: organization?.slug || "",
    organizationSubscription: publicOrganizationSubscription(organization),
    organizationLocation: publicOrganizationLocation(organization),
    profile: user.profile || {},
  };
}

function publicRegistrationInvite(invite) {
  const submission = invite.submission || {};
  return {
    id: invite.id,
    token: invite.token,
    status: invite.status,
    createdAt: invite.createdAt,
    submittedAt: invite.submittedAt || "",
    approvedAt: invite.approvedAt || "",
    rejectedAt: invite.rejectedAt || "",
    submission: {
      managerName: submission.managerName || "",
      managerEmail: submission.managerEmail || "",
      organizationName: submission.organizationName || "",
      organizationLegalName: submission.organizationLegalName || "",
      organizationCnpj: submission.organizationCnpj || "",
      organizationPhone: submission.organizationPhone || "",
      organizationEmail: submission.organizationEmail || "",
      organizationAddress: submission.organizationAddress || "",
      organizationCity: submission.organizationCity || "",
      organizationState: submission.organizationState || "",
      organizationLogo: submission.organizationLogo || "",
    },
  };
}

function cleanRegistrationSubmission(body) {
  return {
    managerName: sanitizeText(body.managerName, 100),
    managerEmail: normalizeEmail(body.managerEmail),
    passwordData: hashPassword(String(body.managerPassword || "")),
    passwordLength: String(body.managerPassword || "").length,
    organizationName: sanitizeText(body.organizationName, 120),
    organizationLegalName: sanitizeText(body.organizationLegalName, 160),
    organizationCnpj: onlyDigits(body.organizationCnpj, 14),
    organizationPhone: sanitizeText(body.organizationPhone, 30),
    organizationEmail: normalizeEmail(body.organizationEmail),
    organizationAddress: sanitizeText(body.organizationAddress, 220),
    organizationCity: sanitizeText(body.organizationCity, 80),
    organizationState: sanitizeText(body.organizationState, 2).toLocaleUpperCase("pt-BR"),
    organizationLogo: sanitizeImageDataUrl(body.organizationLogo),
    organizationTermsAccepted: Boolean(body.organizationTermsAccepted),
    organizationTermsAcceptedAt: body.organizationTermsAccepted ? new Date().toISOString() : "",
    organizationTermsVersion: body.organizationTermsAccepted ? termsVersion : "",
  };
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body));
}

function sendJsonDownload(response, fileName, body) {
  response.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Disposition": `attachment; filename="${fileName}"`,
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(body, null, 2));
}

const requestBodies = new WeakMap();

function readJsonBody(request) {
  if (requestBodies.has(request)) return requestBodies.get(request);
  const promise = new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 8_000_000) {
        reject(new Error("BODY_TOO_LARGE"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    request.on("error", reject);
  });
  requestBodies.set(request, promise);
  return promise;
}

function readBinaryBody(request, maxBytes = 120_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("BODY_TOO_LARGE"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", reject);
  });
}

function readServiceView() {
  const loadStore = () => readStore({ strict: true });
  return postgresStorage ? postgresStorage.readServiceView(loadStore, projectServiceStore) : loadStore();
}

async function requireUser(request, response, compact = false) {
  const digest = requestSessionDigest(request);
  const store = !digest ? null : await (compact ? readServiceView() : readStore({ strict: true }));
  const session = store && getSession(store, digest);
  if (!session) {
    sendJson(response, 401, { code: "session_required", error: "Faça login para continuar." });
    return null;
  }
  const user = store.users.find((item) => item.id === session.userId);
  if (!user) {
    sendJson(response, 401, { code: "session_required", error: "Sua sessão não é mais válida." });
    return null;
  }
  if (user.active === false) {
    await clearSession(response, request);
    sendJson(response, 403, { code: "account_disabled", error: "Seu acesso está desativado. Fale com o responsável pela oficina." });
    return null;
  }
  const organization = findOrganization(store, user.organizationId);
  const accessError = ["manager", "employee", "reception", "counter", "cashier", "warehouse"].includes(user.role)
    ? subscriptionAccessError(organization)
    : "";
  if (accessError) {
    await clearSession(response, request);
    sendJson(response, 403, { error: accessError, code: organization.subscription.status });
    return null;
  }
  return { store, user, session };
}

function loginAddress(request) {
  return String(request.headers["x-forwarded-for"] || request.socket.remoteAddress || "unknown")
    .split(",")[0]
    .trim();
}

function isRateLimited(request, attempts = loginAttempts) {
  const current = attempts.get(loginAddress(request));
  if (!current) return false;
  if (Date.now() - current.startedAt > 15 * 60 * 1000) {
    attempts.delete(loginAddress(request));
    return false;
  }
  return current.count >= 10;
}

function recordFailedLogin(request, attempts = loginAttempts) {
  const address = loginAddress(request);
  const current = attempts.get(address);
  if (!current || Date.now() - current.startedAt > 15 * 60 * 1000) {
    attempts.set(address, { count: 1, startedAt: Date.now() });
    return;
  }
  current.count += 1;
}

function clearLoginAttempts(request) {
  loginAttempts.delete(loginAddress(request));
}

function cleanTool(body, existing = {}) {
  return {
    id: existing.id || crypto.randomUUID(),
    name: sanitizeText(body.name, 120),
    brand: sanitizeText(body.brand, 80),
    model: sanitizeText(body.model, 80),
    category: sanitizeText(body.category, 80),
    date: sanitizeText(body.date, 10),
    price: Math.max(0, Number(body.price || 0)),
    serial: sanitizeText(body.serial, 100),
    notes: sanitizeText(body.notes, 1000),
    photo: String(body.photo || "").startsWith("data:image/")
      ? String(body.photo).slice(0, 6_000_000)
      : "",
    createdAt: existing.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function cleanTvSettings(body, existing = {}) {
  const incomingPlaylist = Array.isArray(body.playlist) ? body.playlist : [];
  const playlist = incomingPlaylist
    .map((item) => ({
      id: sanitizeText(item.id, 80) || crypto.randomUUID(),
      type: item.type === "youtube" ? "youtube" : "video",
      title: sanitizeText(item.title, 120),
      url: sanitizeText(item.url, 1000),
    }))
    .filter((item) => item.url);

  return {
    mechanic: sanitizeText(body.mechanic, 100),
    queue: Array.isArray(body.queue)
      ? body.queue.map((name) => sanitizeText(name, 80)).filter(Boolean).slice(0, 20)
      : [],
    notice: sanitizeText(body.notice, 300),
    highlight: sanitizeText(body.highlight, 180),
    audioMuted: body.audioMuted !== false,
    queueSource: ["attendance", "services"].includes(body.queueSource) ? body.queueSource : "attendance",
    playlist,
    updatedAt: new Date().toISOString(),
    createdAt: existing.createdAt || new Date().toISOString(),
  };
}

function extensionForContentType(contentType) {
  if (contentType.includes("video/mp4")) return ".mp4";
  if (contentType.includes("video/webm")) return ".webm";
  if (contentType.includes("video/ogg")) return ".ogv";
  return "";
}

async function handleApi(request, response, pathname) {
  if (request.method === "GET" && pathname === "/api/health") {
    if (postgresStorage) await postgresStorage.check();
    response.setHeader("Cache-Control", "no-store");
    sendJson(response, 200, { ok: true, storage: storageBackend, androidPushConfigured: androidPush.enabled });
    return;
  }
  const isTvLogo = pathname === "/api/tv/logo";
  if ((request.method === "GET" && pathname === "/api/tv") || (isTvLogo && ["GET", "HEAD"].includes(request.method))) {
    const store = await readServiceView();
    const params = new URL(request.url, `http://${request.headers.host}`).searchParams;
    const organization = (store.organizations || []).find((item) => item.slug === params.get("org"));
    const logo = /^data:(image\/(?:png|jpe?g|webp));base64,([a-z0-9+/=]+)$/i.exec(organization?.logo || "");
    const version = logo ? crypto.createHash("sha256").update(logo[0]).digest("hex") : "";
    if (isTvLogo) {
      if (!logo || version !== params.get("v")) {
        sendJson(response, 404, { error: "Logotipo não encontrado." });
        return;
      }
      const etag = `"${version}"`;
      const headers = { "Cache-Control": "public, max-age=604800, immutable", ETag: etag };
      const validators = (request.headers["if-none-match"] || "").split(",").map((tag) => tag.trim());
      if (validators.some((tag) => tag === "*" || tag.replace(/^W\//, "") === etag)) {
        response.writeHead(304, headers);
        response.end();
        return;
      }
      const image = Buffer.from(logo[2], "base64");
      response.writeHead(200, {
        ...headers,
        "Content-Type": logo[1].toLowerCase().replace("image/jpg", "image/jpeg"),
        "Content-Length": image.length,
      });
      response.end(request.method === "HEAD" ? undefined : image);
      return;
    }
    const tv = { ...(organization?.tv || store.tv || createEmptyStore().tv) };
    if (tv.queueSource === "attendance") {
      const queue = availableAttendanceQueue(store, organization?.id).map(publicAttendance);
      tv.mechanic = queue[0]?.name || tv.mechanic;
      tv.queue = queue.slice(1).map((entry) => entry.name);
    }
    sendJson(response, 200, {
      tv,
      organization: {
        name: organization?.name || "Minha Oficina",
        logo: logo ? `/api/tv/logo?${new URLSearchParams({ org: organization.slug, v: version })}` : "",
      },
    });
    return;
  }

  if (["GET", "POST"].includes(request.method) && pathname === "/api/dev/seed") {
    if (!devSeedEnabled) {
      sendJson(response, 404, { error: "Ambiente de teste desativado." });
      return;
    }
    const body = request.method === "POST" ? await readJsonBody(request) : {};
    const params = new URL(request.url, `http://${request.headers.host}`).searchParams;
    const providedKey = String(request.headers["x-seed-key"] || body.key || params.get("key") || "").trim();
    if (!devSeedKey || providedKey !== devSeedKey) {
      sendJson(response, 403, { error: "Chave de teste inválida." });
      return;
    }
    const store = await readStore();
    const seeded = seedTestData(store, {
      reset: body.reset === true || params.get("reset") === "1",
    });
    await writeStore(store);
    sendJson(response, 200, seeded);
    return;
  }

  if (pathname === "/api/auth/owner-setup" && ["GET", "POST"].includes(request.method)) {
    response.setHeader("Cache-Control", "no-store");
    const setupEnabled = ownerSetupKey.length >= 32 && !devSeedEnabled;
    if (request.method === "GET") {
      const enabled = setupEnabled && (await readStore({ strict: true })).users.length === 0;
      sendJson(response, 200, { enabled });
      return;
    }
    if (!setupEnabled) {
      sendJson(response, 403, { error: "Configuração inicial indisponível." });
      return;
    }
    if (isRateLimited(request)) {
      sendJson(response, 429, { error: "Muitas tentativas. Aguarde alguns minutos." });
      return;
    }
    const body = await readJsonBody(request);
    const store = await readStore({ strict: true });
    if (store.users.length !== 0) {
      sendJson(response, 409, { error: "Configuração inicial já concluída. Entre com sua conta." });
      return;
    }
    const providedKey = typeof body.key === "string" ? body.key.trim() : "";
    const digest = (key) => crypto.createHash("sha256").update(key).digest();
    if (!crypto.timingSafeEqual(digest(providedKey), digest(ownerSetupKey))) {
      recordFailedLogin(request);
      sendJson(response, 403, { error: "Código de configuração inválido." });
      return;
    }
    const name = sanitizeText(body.name, 120);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    if (!name || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || password.length < 12 || password.length > 128 || password.trim() === ownerSetupKey) {
      sendJson(response, 400, { error: "Informe nome, e-mail válido e uma senha de 12 a 128 caracteres diferente do código." });
      return;
    }
    const user = createUser({ name, email, password, role: "owner" });
    store.users.push(user);
    recordApplicationAccess(store, user, request);
    await createSession(response, store, user.id, request);
    clearLoginAttempts(request);
    sendJson(response, 201, { user: publicUser(user, store) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/auth/register") {
    sendJson(response, 403, {
      error: "Cadastro público desativado. Acesse com uma conta liberada pelo gestor.",
    });
    return;
  }

  const inviteSubmitMatch = pathname.match(/^\/api\/registration-invites\/([^/]+)\/submit$/);
  if (request.method === "POST" && inviteSubmitMatch) {
    const body = await readJsonBody(request);
    const store = await readStore();
    const token = sanitizeText(decodeURIComponent(inviteSubmitMatch[1]), 120);
    const invite = (store.registrationInvites || []).find((item) => item.token === token);
    if (!invite || invite.status !== "open") {
      sendJson(response, 404, { error: "Link inválido, expirado ou já utilizado." });
      return;
    }
    const submission = cleanRegistrationSubmission(body);
    if (submission.managerName.length < 2 || !submission.managerEmail.includes("@") || submission.passwordLength < 8) {
      sendJson(response, 400, { error: "Informe nome, e-mail válido e senha com pelo menos 8 caracteres." });
      return;
    }
    if (!submission.organizationName || !submission.organizationLegalName) {
      sendJson(response, 400, { error: "Informe nome fantasia e razão social da oficina." });
      return;
    }
    if (submission.organizationCnpj.length !== 14) {
      sendJson(response, 400, { error: "Informe o CNPJ da oficina com 14 dígitos." });
      return;
    }
    if (!submission.organizationPhone && !submission.organizationEmail) {
      sendJson(response, 400, { error: "Informe telefone ou e-mail comercial da oficina." });
      return;
    }
    if (!submission.organizationAddress || !submission.organizationCity || submission.organizationState.length !== 2) {
      sendJson(response, 400, { error: "Informe endereço, cidade e UF da oficina." });
      return;
    }
    if (body.organizationTermsAccepted !== true) {
      sendJson(response, 400, { error: "Aceite os termos de uso para enviar o cadastro." });
      return;
    }
    if (store.users.some((user) => user.email === submission.managerEmail)) {
      sendJson(response, 409, { error: "Já existe uma conta com este e-mail." });
      return;
    }
    if ((store.organizations || []).some((organization) => organization.cnpj === submission.organizationCnpj)) {
      sendJson(response, 409, { error: "Já existe uma oficina cadastrada com este CNPJ." });
      return;
    }
    invite.status = "submitted";
    invite.submission = submission;
    invite.submittedAt = new Date().toISOString();
    await writeStore(store);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST" && pathname === "/api/mechanical-tom/applications") {
    if (isRateLimited(request, autonomousApplicationAttempts)) {
      sendJson(response, 429, { error: "Muitas tentativas. Tente novamente em alguns minutos." });
      return;
    }
    recordFailedLogin(request, autonomousApplicationAttempts);
    const body = await readJsonBody(request);
    const name = sanitizeText(body.name, 100);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    if (name.length < 2 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || password.length < 8 || password.length > 128 || body.termsAccepted !== true) {
      sendJson(response, 400, { error: "Informe nome, e-mail, senha de 8 a 128 caracteres e aceite os termos." });
      return;
    }
    const store = await readStore();
    if (!store.users.some((user) => user.role === "owner" && user.active !== false)) {
      sendJson(response, 409, { error: "O cadastro estará disponível após a configuração inicial do aplicativo." });
      return;
    }
    store.autonomousApplications ||= [];
    if (store.users.some((user) => user.email === email)
      || store.autonomousApplications.some((application) => application.email === email)) {
      sendJson(response, 409, { error: "Este e-mail já foi cadastrado. Entre com seu e-mail e senha." });
      return;
    }
    const user = createFreeAutonomousUser({
      name, email, passwordData: hashPassword(password),
      acceptedAt: new Date().toISOString(), version: termsVersion,
    });
    if (accountEmailEnabled) user.emailVerificationRequired = true;
    const message = accountEmailEnabled ? prepareAccountEmail(user, "verify") : null;
    store.users.push(user);
    if (!message) recordApplicationAccess(store, user, request);
    if (message) {
      await writeStore(store);
      sendJson(response, 201, { verificationRequired: true });
      void sendAccountEmail(message);
      return;
    }
    await createSession(response, store, user.id, request);
    sendJson(response, 201, { user: publicUser(user, store) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/auth/login") {
    if (isRateLimited(request)) {
      sendJson(response, 429, { error: "Muitas tentativas. Aguarde alguns minutos." });
      return;
    }
    const body = await readJsonBody(request);
    const store = await readStore();
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");
    let user = store.users.find((item) => item.email === email);
    if (!user && store.users.some((item) => item.role === "owner" && item.active !== false)) {
      const applications = store.autonomousApplications || [];
      const index = applications.findIndex((application) => application.email === email);
      const pending = applications[index];
      if (pending?.passwordData?.salt && pending.passwordData.hash
        && passwordMatches(password, { passwordSalt: pending.passwordData.salt, passwordHash: pending.passwordData.hash })) {
        user = createFreeAutonomousUser({
          ...pending, acceptedAt: pending.submittedAt, version: pending.termsVersion,
        });
        store.users.push(user);
        applications.splice(index, 1);
      }
    }
    if (!user || !passwordMatches(password, user)) {
      recordFailedLogin(request);
      sendJson(response, 401, { error: "E-mail ou senha incorretos." });
      return;
    }
    if (user.active === false) {
      sendJson(response, 403, { error: "Seu acesso está desativado. Fale com o responsável pela oficina." });
      return;
    }
    if (user.emailVerificationRequired && user.emailVerifiedAddress !== user.email) {
      sendJson(response, 403, { code: "email_unverified", error: "Confirme o e-mail antes de entrar." });
      return;
    }
    const organization = findOrganization(store, user.organizationId);
    const accessError = ["manager", "employee", "reception", "counter", "cashier", "warehouse"].includes(user.role)
      ? subscriptionAccessError(organization)
      : "";
    if (accessError) {
      sendJson(response, 403, { error: accessError, code: organization.subscription.status });
      return;
    }
    clearLoginAttempts(request);
    recordApplicationAccess(store, user, request);
    await createSession(response, store, user.id, request);
    sendJson(response, 200, { user: publicUser(user, store) });
    return;
  }

  if (request.method === "POST" && ["/api/auth/account-email/request", "/api/auth/account-email/complete"].includes(pathname)) {
    response.setHeader("Cache-Control", "no-store");
    if (isRateLimited(request, accountEmailAttempts)) {
      sendJson(response, 429, { error: "Muitas tentativas. Aguarde alguns minutos." });
      return;
    }
    recordFailedLogin(request, accountEmailAttempts);
    const body = await readJsonBody(request);
    const { kind } = body;
    if (!["verify", "reset", "change"].includes(kind)) {
      sendJson(response, 400, { error: "Solicitação inválida." });
      return;
    }
    const store = await readStore();
    if (pathname.endsWith("/request")) {
      if (!accountEmailEnabled) {
        sendJson(response, 503, { error: "O envio de e-mails ainda não está disponível." });
        return;
      }
      const email = normalizeEmail(body.email);
      if (kind === "change") {
        const session = getSession(store, requestSessionDigest(request));
        const owner = session && store.users.find((item) => item.id === session.userId && item.active !== false && item.role === "owner");
        if (!owner) {
          sendJson(response, 403, { error: "Entre na conta do dono para alterar o e-mail de login." });
          return;
        }
        const password = typeof body.password === "string" ? body.password : "";
        if (password.length < 8 || password.length > 128 || !passwordMatches(password, owner)) {
          sendJson(response, 401, { error: "A senha atual está incorreta." });
          return;
        }
        const accountId = typeof body.accountId === "string" ? body.accountId : "";
        const account = accountId
          ? store.users.find((item) => item.id === accountId && item.role === "autonomous" && item.active !== false)
          : owner;
        if (!account) {
          sendJson(response, 404, { error: "Perfil autônomo ativo não encontrado." });
          return;
        }
        if (!canConfirmAccountEmailChange(account)) {
          sendJson(response, 409, { error: "A troca pelo painel do dono está disponível para perfis com e-mail não confirmado." });
          return;
        }
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email === account.email) {
          sendJson(response, 400, { error: "Informe um endereço de e-mail válido e diferente do atual." });
          return;
        }
        if (accountEmailInUse(store, email)) {
          sendJson(response, 409, { error: "Este e-mail já está vinculado a uma conta ou solicitação." });
          return;
        }
        if (pendingAccountEmailChange(account)?.issuedAt > Date.now() - 60_000) {
          sendJson(response, 429, { error: "Aguarde um minuto antes de solicitar outro link." });
          return;
        }
        const message = prepareAccountEmail(account, kind, email);
        if (accountId) recordAudit(store, owner, "autonomous.email_change_requested", { targetId: account.id });
        await writeStore(store);
        if (!await sendAccountEmail(message)) {
          sendJson(response, 502, { error: "Não foi possível confirmar o envio. Aguarde um minuto e tente novamente." });
          return;
        }
        sendJson(response, 200, { ok: true });
        return;
      }
      const session = kind === "verify" && !email ? getSession(store, requestSessionDigest(request)) : null;
      const user = store.users.find((item) => item.active !== false && (session ? item.id === session.userId : item.email === email));
      const eligible = user && (kind === "reset" ? user.emailVerifiedAddress === user.email
        : user.emailVerifiedAddress !== user.email && (session || user.emailVerificationRequired));
      let message;
      if (eligible && !(user.accountEmailAction?.issuedAt > Date.now() - 60_000)) {
        message = prepareAccountEmail(user, kind);
        await writeStore(store);
      }
      sendJson(response, 200, { ok: true });
      if (message) void sendAccountEmail(message);
      return;
    }
    const token = typeof body.token === "string" ? body.token : "";
    const password = typeof body.password === "string" ? body.password : "";
    const digest = /^[A-Za-z0-9_-]{43}$/.test(token) ? accountEmailDigest(token) : null;
    const user = digest && store.users.find((item) => {
      if (item.active === false || (kind === "change" && !canConfirmAccountEmailChange(item))) return false;
      const action = kind === "change" ? pendingAccountEmailChange(item) : item.accountEmailAction;
      return action?.digest === digest && action.kind === kind && action.email === item.email && action.expiresAt > Date.now();
    });
    if (!user || (kind === "reset" && user.emailVerifiedAddress !== user.email)) {
      sendJson(response, 400, { error: "Este link é inválido ou expirou. Solicite outro e-mail." });
      return;
    }
    if (password.length < 8 || password.length > 128 || (kind !== "reset" && !passwordMatches(password, user))) {
      sendJson(response, 400, { error: kind === "reset" ? "Informe uma senha de 8 a 128 caracteres." : "Informe a senha atual da conta." });
      return;
    }
    if (kind === "change") {
      const { newEmail } = pendingAccountEmailChange(user);
      if (accountEmailInUse(store, newEmail)) {
        sendJson(response, 409, { error: "Este e-mail já está vinculado a uma conta ou solicitação." });
        return;
      }
      const previousEmail = user.email;
      user.email = newEmail;
      user.emailVerifiedAddress = newEmail;
      delete user.pendingEmailChange;
      delete user.pendingOwnerEmail;
      delete user.accountEmailAction;
      recordAudit(store, user, "account.email_changed", { targetId: user.id });
      invalidateUserSessions(store, user.id);
      await writeStore(store);
      sendJson(response, 200, { ok: true, email: newEmail, previousEmail });
      return;
    }
    if (kind === "verify") user.emailVerifiedAddress = user.email;
    else {
      setUserPassword(user, password);
      invalidateUserSessions(store, user.id);
    }
    delete user.accountEmailAction;
    await writeStore(store);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST" && pathname === "/api/auth/logout") {
    await clearSession(response, request);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET" && pathname === "/api/auth/me") {
    const context = await requireUser(request, response, true);
    if (context) sendJson(response, 200, { user: publicUser(context.user, context.store) });
    return;
  }

  const compactServices = request.headers["x-oficina-services-view"] === "compact";
  const compactRead = request.method === "GET" && (
    ["/api/services/records", "/api/services/suggestions", "/api/services/sales", "/api/team", "/api/tools"].includes(pathname) ||
    /^\/api\/services\/[^/]+\/(?:pdf|photos\/[^/]+)$/.test(pathname) ||
    (compactServices && ["/api/services", "/api/attendance"].includes(pathname))
  );
  const context = await requireUser(request, response, compactRead);
  if (!context) return;
  const serviceResponse = (store = context.store) => servicesPayload(store, context.user, compactServices);
  if (context.user.role === "autonomous" && pathname !== "/api/auth/change-password"
    && pathname !== "/api/vehicles/lookup" && pathname !== "/api/services" && pathname !== "/api/obd/explain"
    && pathname !== "/api/mechanical-tom/sponsor" && pathname !== "/api/vehicles/oil" && pathname !== "/api/vehicles/oil/chassis"
    && !/^\/api\/services\/(?:start|sales|records|suggestions|[^/]+\/(?:update|finish|history|open|pdf|photos\/[^/]+))$/.test(pathname)) {
    sendJson(response, 403, { error: "Função indisponível para mecânicos autônomos." });
    return;
  }

  if (context.user.role === "warehouse" && pathname !== "/api/auth/change-password") {
    sendJson(response, 403, { error: "Função indisponível para o almoxarifado." }); return;
  }

  if (context.user.role === "cashier" && !["/api/cashier", "/api/auth/change-password"].includes(pathname)
    && !/^\/api\/services\/[^/]+\/(?:pdf|checkout)$/.test(pathname)) {
    sendJson(response, 403, { error: "Função indisponível para o caixa." }); return;
  }

  if (context.user.role === "counter" && (pathname === "/api/profile" && request.method === "PUT"
    || pathname === "/api/tv" && request.method === "PUT"
    || pathname === "/api/tv/media" && request.method === "POST"
    || (pathname === "/api/tools" || pathname.startsWith("/api/tools/")) && request.method !== "GET")) {
    sendJson(response, 403, { error: "Esta função é restrita à administração da oficina." }); return;
  }

  if (request.method === "POST" && pathname === "/api/obd/explain") {
    if (context.user.role !== "autonomous" || context.user.autonomousPlan !== "premium") {
      sendJson(response, 403, { error: "Os Códigos OBD2 estão disponíveis para o Mecânico Autônomo Premium." });
      return;
    }
    const body = await readJsonBody(request);
    const result = await explainObdCode(body?.code, context.user.id, obdStorage, recordApiUsage);
    sendJson(response, result.status, result.body);
    return;
  }

  if (request.method === "POST" && ["/api/vehicles/oil", "/api/vehicles/oil/chassis"].includes(pathname)) {
    if (context.user.role !== "autonomous" || context.user.autonomousPlan !== "premium") {
      sendJson(response, 403, { error: "A Tabela de Óleo está disponível para o Mecânico Autônomo Premium." });
      return;
    }
    const body = await readJsonBody(request);
    if (pathname === "/api/vehicles/oil/chassis") {
      const plate = normalizePlate(body?.plate);
      const vehicle = isBrazilianPlate(plate) ? findVehicle(context.store, plate, context.user.id) : null;
      const chassis = normalizeChassis(body?.chassis || vehicle?.technicalDetails?.chassi);
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(chassis)) {
        sendJson(response, 400, { code: "oil_chassis_required", error: "Informe um chassi de 17 caracteres para confirmar o veículo." });
        return;
      }
      if (!usesApiBrasil || !vehicleApiKey.trim() || vehicleApiHomolog) {
        sendJson(response, 503, { error: "O decodificador por chassi precisa da APIBrasil configurada para consultas reais. Você pode confirmar o motor manualmente." });
        return;
      }
      const result = await lookupOilChassis(chassis, context.user.id);
      sendJson(response, result.status, result.body);
      return;
    }
    const result = await researchEngineOil(body, context.user.id, recordApiUsage);
    sendJson(response, result.status, result.body);
    return;
  }

  if (request.method === "GET" && pathname === "/api/admin/api-usage") {
    if (context.user.role !== "owner") {
      sendJson(response, 403, { error: "Acesso restrito ao dono do aplicativo." });
      return;
    }
    const month = new URL(request.url, `http://${request.headers.host}`).searchParams.get("month") || apiUsageMonth();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      sendJson(response, 400, { error: "Selecione um mês válido." });
      return;
    }
    const entries = postgresStorage ? await postgresStorage.readApiUsage(month) : readOptionalJsonFile(apiUsageFile)[month] || [];
    sendJson(response, 200, { month, entries });
    return;
  }

  if (pathname === "/api/mechanical-tom/sponsor") {
    const isOwner = context.user.role === "owner";
    const previous = context.store.autonomousSponsor || null;
    if (request.method === "GET" && (isOwner || context.user.role === "autonomous")) {
      const sponsor = previous;
      sendJson(response, 200, {
        sponsor: isOwner || (sponsor?.visible && context.user.autonomousPlan !== "premium") ? sponsor : null,
      });
      return;
    }
    if (!isOwner) {
      sendJson(response, 403, { error: "Acesso restrito ao dono do aplicativo." });
      return;
    }
    if (request.method === "POST") {
      const types = {
        "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
        "video/mp4": ".mp4", "video/webm": ".webm",
      };
      const contentType = request.headers["content-type"];
      const extension = Object.hasOwn(types, contentType) ? types[contentType] : null;
      const name = sanitizeText(new URL(request.url, "http://localhost").searchParams.get("name"), 80);
      if (!name || !extension) {
        sendJson(response, 400, { error: "Informe o patrocinador e envie JPG, PNG, WebP, MP4 ou WebM." });
        return;
      }
      const contents = await readBinaryBody(request, 10_000_000);
      if (!contents.length) {
        sendJson(response, 400, { error: "O arquivo de publicidade está vazio." });
        return;
      }
      const fileName = `${crypto.randomUUID()}${extension}`;
      const removeMedia = async (name) => {
        try {
          if (postgresStorage) await postgresStorage.deleteMedia(name);
          else await fs.promises.unlink(path.join(mediaDir, name));
        } catch (error) {
          console.warn("Falha ao remover mídia de publicidade:", error.message);
        }
      };
      if (postgresStorage) await postgresStorage.writeMedia(fileName, contents);
      else await fs.promises.writeFile(path.join(mediaDir, fileName), contents, { mode: 0o600 });
      context.store.autonomousSponsor = { name, type: contentType.startsWith("video/") ? "video" : "image", url: `/media/${fileName}`, visible: true };
      try {
        await writeStore(context.store);
      } catch (error) {
        await removeMedia(fileName);
        throw error;
      }
      if (previous) await removeMedia(path.basename(previous.url));
    } else if (request.method === "PATCH" && context.store.autonomousSponsor) {
      const { visible } = await readJsonBody(request);
      if (typeof visible !== "boolean") {
        sendJson(response, 400, { error: "Informe se a campanha deve aparecer." });
        return;
      }
      context.store.autonomousSponsor.visible = visible;
      await writeStore(context.store);
    } else {
      sendJson(response, 404, { error: "Campanha não encontrada." });
      return;
    }
    sendJson(response, 200, { sponsor: context.store.autonomousSponsor });
    return;
  }

  const autonomousMember = pathname.match(/^\/api\/mechanical-tom\/users\/([^/]+)$/);
  if ((request.method === "GET" && pathname === "/api/mechanical-tom/users")
    || (["PATCH", "DELETE"].includes(request.method) && autonomousMember)) {
    if (context.user.role !== "owner") {
      sendJson(response, 403, { error: "Acesso restrito ao dono do aplicativo." });
      return;
    }
    response.setHeader("Cache-Control", "no-store");
    const body = autonomousMember ? await readJsonBody(request) : null;
    const store = autonomousMember ? await readStore({ strict: true }) : context.store;
    if (autonomousMember) {
      const account = store.users.find((user) => user.role === "autonomous" && user.id === autonomousMember[1]);
      if (!account) {
        sendJson(response, 404, { error: "Conta autônoma não encontrada." });
        return;
      }
      if (request.method === "DELETE") {
        if (typeof body?.confirmation !== "string" || body.confirmation.trim() !== account.email) {
          sendJson(response, 400, { error: "Digite exatamente o e-mail da conta para confirmar a exclusão." });
          return;
        }
        store.users = store.users.filter((user) => user.id !== account.id);
        store.services = store.services.filter((service) => !(service.autonomous && service.mechanicId === account.id));
        store.vehicles = store.vehicles.filter((vehicle) => vehicle.scope !== account.id);
        store.autonomousApplications = (store.autonomousApplications || []).filter((application) => application.email !== account.email);
        store.push.subscriptions = store.push.subscriptions.filter((subscription) => subscription.userId !== account.id);
        recordAudit(store, context.user, "autonomous.deleted", { targetId: account.id });
        invalidateUserSessions(store, account.id);
        await writeStore(store);
      } else {
        const { plan, active } = body || {};
        const changingPlan = ["free", "premium"].includes(plan) && active === undefined;
        const changingAccess = typeof active === "boolean" && plan === undefined;
        if (!changingPlan && !changingAccess) {
          sendJson(response, 400, { error: "Informe um plano ou status de acesso válido." });
          return;
        }
        if (changingPlan) account.autonomousPlan = plan;
        if (changingAccess) {
          account.active = active;
          if (!active) {
            delete account.accountEmailAction;
            delete account.pendingEmailChange;
            invalidateUserSessions(store, account.id);
          }
        }
        recordAudit(store, context.user, changingPlan ? "autonomous.plan_changed" : "autonomous.access_changed",
          { targetId: account.id, ...(changingPlan ? { plan } : { active }) });
        await writeStore(store);
      }
    }
    const users = store.users.filter((user) => user.role === "autonomous");
    sendJson(response, 200, { users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.autonomousPlan === "premium" ? "premium" : "free",
      active: user.active !== false,
      emailVerified: user.emailVerifiedAddress === user.email,
    })) });
    return;
  }

  const applicationAction = pathname.match(/^\/api\/mechanical-tom\/applications\/([^/]+)\/(approve|reject)$/);
  if ((request.method === "GET" && pathname === "/api/mechanical-tom/applications")
    || (request.method === "POST" && applicationAction)) {
    if (context.user.role !== "owner") {
      sendJson(response, 403, { error: "Acesso restrito ao dono do aplicativo." });
      return;
    }
    const applications = context.store.autonomousApplications ||= [];
    if (applicationAction) {
      const index = applications.findIndex((application) => application.id === applicationAction[1]);
      if (index < 0) {
        sendJson(response, 404, { error: "Solicitação pendente não encontrada." });
        return;
      }
      const application = applications[index];
      if (applicationAction[2] === "approve") {
        if (context.store.users.some((user) => user.email === application.email)) {
          sendJson(response, 409, { error: "Já existe uma conta para este e-mail." });
          return;
        }
        const user = createFreeAutonomousUser({
          ...application, acceptedAt: application.submittedAt, version: application.termsVersion,
        });
        context.store.users.push(user);
      }
      applications.splice(index, 1);
      recordAudit(context.store, context.user, `autonomous.${applicationAction[2]}`, { targetId: application.id });
      await writeStore(context.store);
    }
    sendJson(response, 200, {
      applications: applications.map(({ id, name, email, submittedAt }) => ({ id, name, email, submittedAt })),
    });
    return;
  }

  if (request.method === "POST" && pathname === "/api/auth/change-password") {
    const body = await readJsonBody(request);
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    if (!passwordMatches(currentPassword, context.user)) {
      sendJson(response, 401, { error: "A senha atual está incorreta." });
      return;
    }
    if (newPassword.length < 8) {
      sendJson(response, 400, { error: "A nova senha precisa ter pelo menos 8 caracteres." });
      return;
    }
    if (newPassword === currentPassword) {
      sendJson(response, 400, { error: "Escolha uma senha diferente da senha atual." });
      return;
    }
    setUserPassword(context.user, newPassword);
    invalidateUserSessions(context.store, context.user.id, context.session.digest);
    await writeStore(context.store);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET" && pathname === "/api/backup/export") {
    if (!["owner", "manager"].includes(context.user.role)) {
      sendJson(response, 403, { error: "Apenas o dono do site ou o gestor pode exportar dados." });
      return;
    }
    const date = new Date().toISOString().slice(0, 10);
    const scope = context.user.role === "owner" ? "plataforma" : organizationSlug(context.store, context.user.organizationId) || "oficina";
    recordAudit(context.store, context.user, "data.exported", { organizationId: context.user.organizationId });
    await writeStore(context.store);
    const backup = backupForUser(context.store, context.user);
    if (postgresStorage) backup.data.services = await postgresStorage.hydrateServicePhotos(backup.data.services);
    sendJsonDownload(response, `minha-oficina-backup-${scope}-${date}.json`, backup);
    return;
  }

  if (request.method === "GET" && pathname === "/api/push/public-key") {
    const keys = await configureWebPush(context.store);
    sendJson(response, 200, { publicKey: keys.publicKey });
    return;
  }

  if (request.method === "POST" && pathname === "/api/push/android/subscribe") {
    if (context.user.role !== "employee") {
      sendJson(response, 403, { error: "Notificações de serviço disponíveis para mecânicos da oficina." });
      return;
    }
    if (!androidPush.enabled) {
      sendJson(response, 503, { error: "As notificações nativas ainda não foram configuradas no servidor." });
      return;
    }
    const { token } = await readJsonBody(request);
    if (typeof token !== "string" || !/^[A-Za-z0-9:_-]{20,4096}$/.test(token)) {
      sendJson(response, 400, { error: "Registro de notificação Android inválido." });
      return;
    }
    const sessions = context.store.authSessions;
    const activeSession = sessions[context.session.digest];
    if (activeSession.androidPushToken !== token) {
      for (const session of Object.values(sessions)) {
        if (session.androidPushToken === token) delete session.androidPushToken;
      }
      activeSession.androidPushToken = token;
      await writeStore(context.store);
    }
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST" && pathname === "/api/push/android/unsubscribe") {
    if (context.user.role !== "employee") {
      sendJson(response, 403, { error: "Notificações de serviço disponíveis para mecânicos da oficina." });
      return;
    }
    const activeSession = context.store.authSessions[context.session.digest];
    if (activeSession?.androidPushToken) {
      delete activeSession.androidPushToken;
      await writeStore(context.store);
    }
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST" && pathname === "/api/push/subscribe") {
    const body = await readJsonBody(request);
    const subscription = normalizeSubscription(body.subscription || body);
    if (!subscription) {
      sendJson(response, 400, { error: "InscriÃ§Ã£o de notificaÃ§Ã£o invÃ¡lida." });
      return;
    }
    context.store.push ||= {};
    context.store.push.subscriptions ||= [];
    context.store.push.subscriptions = context.store.push.subscriptions.filter(
      (item) => item.subscription.endpoint !== subscription.endpoint,
    );
    context.store.push.subscriptions.push({
      userId: context.user.id,
      organizationId: context.user.organizationId || "",
      role: context.user.role,
      subscription,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await writeStore(context.store);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST" && pathname === "/api/push/unsubscribe") {
    const body = await readJsonBody(request);
    const endpoint = String(body.endpoint || "");
    context.store.push ||= {};
    context.store.push.subscriptions ||= [];
    context.store.push.subscriptions = context.store.push.subscriptions.filter(
      (item) => item.subscription.endpoint !== endpoint || item.userId !== context.user.id,
    );
    await writeStore(context.store);
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET" && pathname === "/api/team") {
    if (!ensureTeamAccess(context.user, response)) return;
    const users = context.user.role === "owner"
      ? context.store.users.filter((user) => user.role === "manager")
      : context.store.users.filter(
          (user) => ["employee", "reception", "counter", "cashier", "warehouse"].includes(user.role) && user.organizationId === context.user.organizationId,
        );
    sendJson(response, 200, {
      role: context.user.role,
      users: users.map((user) => publicTeamUser(user, context.store)),
      organizations: context.user.role === "owner" ? context.store.organizations : [],
      invites: context.user.role === "owner"
        ? (context.store.registrationInvites || []).map(publicRegistrationInvite)
        : [],
    });
    return;
  }

  const teamMemberMatch = pathname.match(/^\/api\/team\/([^/]+)$/);
  if (teamMemberMatch && request.method === "PUT") {
    if (!ensureTeamAccess(context.user, response)) return;
    const target = context.store.users.find((user) => user.id === teamMemberMatch[1]);
    if (!target) {
      sendJson(response, 404, { error: "Usuário não encontrado." });
      return;
    }
    const isOwnerEditingManager = context.user.role === "owner" && target.role === "manager";
    const isManagerEditingOwnTeam = context.user.role === "manager" &&
      target.organizationId === context.user.organizationId &&
      ["employee", "reception", "counter", "cashier", "warehouse"].includes(target.role);
    if (!isOwnerEditingManager && !isManagerEditingOwnTeam) {
      sendJson(response, 403, { error: "Você não tem permissão para editar este cadastro." });
      return;
    }
    const body = await readJsonBody(request);
    const name = sanitizeText(body.name, 100);
    const email = normalizeEmail(body.email);
    if (name.length < 2 || !email.includes("@")) {
      sendJson(response, 400, { error: "Informe nome e e-mail válido." });
      return;
    }
    const emailInUse = context.store.users.some((user) => user.id !== target.id && user.email === email);
    if (emailInUse) {
      sendJson(response, 409, { error: "Já existe uma conta com este e-mail." });
      return;
    }
    const emailChanged = target.email !== email;
    target.name = name;
    if (emailChanged) {
      delete target.emailVerifiedAddress;
      delete target.accountEmailAction;
    }
    target.email = email;
    target.active = body.active !== false;
    target.profile ||= {};
    target.profile.name = name;
    target.profile.phone = sanitizeText(body.phone ?? target.profile.phone, 30);
    target.profile.specialty = sanitizeText(body.specialty ?? target.profile.specialty, 100);
    const password = String(body.password || "");
    if (password) {
      if (password.length < 8) {
        sendJson(response, 400, { error: "A nova senha precisa ter pelo menos 8 caracteres." });
        return;
      }
      setUserPassword(target, password);
    }
    if (emailChanged || password || !target.active) invalidateUserSessions(context.store, target.id);
    if (isManagerEditingOwnTeam) {
      target.role = normalizeTeamRole(body.role, target.role);
      if (target.role === "manager") target.role = "reception";
    }
    if (isOwnerEditingManager) {
      const organization = findOrganization(context.store, target.organizationId);
      if (organization) {
        organization.name = sanitizeText(body.organizationName, 120) || organization.name;
        organization.legalName = sanitizeText(body.organizationLegalName, 160) || organization.legalName;
        organization.phone = sanitizeText(body.organizationPhone, 30);
        organization.email = normalizeEmail(body.organizationEmail);
        organization.address = sanitizeText(body.organizationAddress, 220) || organization.address;
        organization.city = sanitizeText(body.organizationCity, 80) || organization.city;
        organization.state = sanitizeText(body.organizationState, 2).toLocaleUpperCase("pt-BR") || organization.state;
        target.profile.shop = organization.name;
      }
    }
    await writeStore(context.store);
    const users = context.user.role === "owner"
      ? context.store.users.filter((user) => user.role === "manager")
      : context.store.users.filter((user) => ["employee", "reception", "counter", "cashier", "warehouse"].includes(user.role) && user.organizationId === context.user.organizationId);
    sendJson(response, 200, { user: publicTeamUser(target, context.store), users: users.map((user) => publicTeamUser(user, context.store)) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/registration-invites") {
    if (context.user.role !== "owner") {
      sendJson(response, 403, { error: "Apenas o dono do site pode gerar links de cadastro." });
      return;
    }
    const invite = {
      id: crypto.randomUUID(),
      token: crypto.randomBytes(18).toString("base64url"),
      status: "open",
      createdBy: context.user.id,
      createdAt: new Date().toISOString(),
      submission: null,
    };
    context.store.registrationInvites ||= [];
    context.store.registrationInvites.push(invite);
    await writeStore(context.store);
    const isLocalHost = /^localhost(:|$)|^127\.0\.0\.1(:|$)/.test(String(request.headers.host || ""));
    const protocol = request.headers["x-forwarded-proto"] || (isLocalHost ? "http" : "https");
    const hostName = request.headers["x-forwarded-host"] || request.headers.host;
    sendJson(response, 201, {
      invite: publicRegistrationInvite(invite),
      link: `${protocol}://${hostName}/cadastro/${invite.token}`,
    });
    return;
  }

  const inviteApproveMatch = pathname.match(/^\/api\/registration-invites\/([^/]+)\/approve$/);
  if (request.method === "POST" && inviteApproveMatch) {
    if (context.user.role !== "owner") {
      sendJson(response, 403, { error: "Apenas o dono do site pode aprovar cadastros." });
      return;
    }
    const body = await readJsonBody(request);
    context.store = await readStore();
    const invite = (context.store.registrationInvites || []).find((item) => item.id === inviteApproveMatch[1]);
    if (!invite || invite.status !== "submitted" || !invite.submission) {
      sendJson(response, 404, { error: "Cadastro pendente não encontrado." });
      return;
    }
    const action = sanitizeText(body.action, 20);
    if (action === "reject") {
      invite.status = "rejected";
      invite.rejectedAt = new Date().toISOString();
      invite.submission = null;
      recordAudit(context.store, context.user, "registration.rejected", { targetId: invite.id });
      await writeStore(context.store);
      const users = context.store.users.filter((user) => user.role === "manager").map((user) => publicTeamUser(user, context.store));
      sendJson(response, 200, { users, invites: context.store.registrationInvites.map(publicRegistrationInvite) });
      return;
    }
    const plan = action === "trial" ? "trial" : action === "annual" ? "annual" : "monthly";
    const submission = invite.submission;
    if (context.store.users.some((user) => user.email === submission.managerEmail)) {
      sendJson(response, 409, { error: "Já existe uma conta com este e-mail." });
      return;
    }
    if ((context.store.organizations || []).some((organization) => organization.cnpj === submission.organizationCnpj)) {
      sendJson(response, 409, { error: "Já existe uma oficina cadastrada com este CNPJ." });
      return;
    }
    const organization = createOrganizationWithPlan(context.store, submission.organizationName, plan, {
      legalName: submission.organizationLegalName,
      cnpj: submission.organizationCnpj,
      phone: submission.organizationPhone,
      email: submission.organizationEmail,
      address: submission.organizationAddress,
      city: submission.organizationCity,
      state: submission.organizationState,
      logo: submission.organizationLogo,
      termsAccepted: true,
      termsAcceptedAt: submission.organizationTermsAcceptedAt,
      termsVersion: submission.organizationTermsVersion,
    });
    const user = createUserWithPasswordData({
      name: submission.managerName,
      email: submission.managerEmail,
      passwordData: submission.passwordData,
      role: "manager",
      organizationId: organization.id,
      profile: { shop: organization.name },
    });
    context.store.users.push(user);
    invite.status = "approved";
    invite.approvedAt = new Date().toISOString();
    invite.organizationId = organization.id;
    invite.managerId = user.id;
    invite.submission = null;
    recordAudit(context.store, context.user, "registration.approved", {
      organizationId: organization.id,
      targetId: user.id,
      plan,
    });
    await writeStore(context.store);
    const users = context.store.users.filter((item) => item.role === "manager").map((item) => publicTeamUser(item, context.store));
    sendJson(response, 200, { users, invites: context.store.registrationInvites.map(publicRegistrationInvite) });
    return;
  }

  if (request.method === "POST" && pathname === "/api/team") {
    if (!ensureTeamAccess(context.user, response)) return;
    const body = await readJsonBody(request);
    context.store = await readStore();
    const name = sanitizeText(body.name, 100);
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");
    if (name.length < 2 || !email.includes("@") || password.length < 8) {
      sendJson(response, 400, {
        error: "Informe nome, e-mail válido e senha com pelo menos 8 caracteres.",
      });
      return;
    }
    if (context.store.users.some((user) => user.email === email)) {
      sendJson(response, 409, { error: "Já existe uma conta com este e-mail." });
      return;
    }

    let role = "employee";
    let organizationId = context.user.organizationId;
    let profile = {};
    if (context.user.role === "owner") {
      role = "manager";
      const organizationName = sanitizeText(body.organizationName, 120) || `${name} Oficina`;
      const legalName = sanitizeText(body.organizationLegalName, 160);
      const phone = sanitizeText(body.organizationPhone, 30);
      const commercialEmail = normalizeEmail(body.organizationEmail);
      const address = sanitizeText(body.organizationAddress, 220);
      const city = sanitizeText(body.organizationCity, 80);
      const state = sanitizeText(body.organizationState, 2).toLocaleUpperCase("pt-BR");
      if (!organizationName || !legalName) {
        sendJson(response, 400, { error: "Informe nome fantasia e razão social da oficina." });
        return;
      }
      const organizationCnpj = onlyDigits(body.organizationCnpj, 14);
      if (organizationCnpj.length !== 14) {
        sendJson(response, 400, { error: "Informe o CNPJ da oficina com 14 dígitos." });
        return;
      }
      if (!phone && !commercialEmail) {
        sendJson(response, 400, { error: "Informe telefone ou e-mail comercial da oficina." });
        return;
      }
      if (!address || !city || state.length !== 2) {
        sendJson(response, 400, { error: "Informe endereço, cidade e UF da oficina." });
        return;
      }
      if ((context.store.organizations || []).some((organization) => organization.cnpj === organizationCnpj)) {
        sendJson(response, 409, { error: "Já existe uma oficina cadastrada com este CNPJ." });
        return;
      }
      const organization = createOrganizationWithPlan(context.store, organizationName, body.plan, {
        legalName,
        cnpj: organizationCnpj,
        phone,
        email: commercialEmail,
        address,
        city,
        state,
        logo: body.organizationLogo,
      });
      organizationId = organization.id;
      profile = { shop: organization.name };
    } else {
      role = normalizeTeamRole(body.role, "employee");
      if (role === "manager") role = "reception";
    }

    const user = createUser({
      name,
      email,
      password,
      role,
      organizationId,
      profile,
    });
    context.store.users.push(user);
    await writeStore(context.store);
    sendJson(response, 201, { user: publicTeamUser(user, context.store) });
    return;
  }

  const subscriptionMatch = pathname.match(/^\/api\/organizations\/([^/]+)\/subscription$/);
  if (request.method === "POST" && subscriptionMatch) {
    if (context.user.role !== "owner") {
      sendJson(response, 403, { error: "Apenas o dono do site pode alterar assinaturas." });
      return;
    }
    const organization = findOrganization(context.store, subscriptionMatch[1]);
    if (!organization) {
      sendJson(response, 404, { error: "Oficina não encontrada." });
      return;
    }
    const body = await readJsonBody(request);
    const action = sanitizeText(body.action, 20);
    organization.subscription ||= createSubscription(body.plan || "monthly");
    const now = new Date();
    const requestedPlan = ["monthly", "annual"].includes(body.plan) ? body.plan : "";
    if (body.plan && !requestedPlan) {
      sendJson(response, 400, { error: "Escolha o plano mensal ou anual." });
      return;
    }
    const currentPlan = organization.subscription.plan;
    const nextPlan = requestedPlan || (currentPlan === "trial" ? "monthly" : normalizePlan(currentPlan));
    const planChanged = nextPlan !== currentPlan;

    if (action === "block") {
      organization.subscription.status = "blocked";
      organization.subscription.blockedAt = now.toISOString();
      organization.subscription.retentionUntil = addRetentionPeriod(now);
      invalidateOrganizationSessions(context.store, organization.id);
    } else if (action === "renew") {
      organization.subscription.plan = nextPlan;
      organization.subscription.status = "active";
      const baseDate = !planChanged && organization.subscription.expiresAt && new Date(organization.subscription.expiresAt) > now
        ? new Date(organization.subscription.expiresAt)
        : now;
      organization.subscription.expiresAt = addPlanPeriod(baseDate, organization.subscription.plan);
    } else if (action === "activate") {
      organization.subscription.plan = nextPlan;
      organization.subscription.status = "active";
      if (planChanged || !organization.subscription.expiresAt || new Date(organization.subscription.expiresAt) < now) {
        organization.subscription.expiresAt = addPlanPeriod(now, organization.subscription.plan);
      }
    } else {
      sendJson(response, 400, { error: "Ação de assinatura inválida." });
      return;
    }

    if (["activate", "renew"].includes(action)) {
      delete organization.subscription.expiredAt;
      delete organization.subscription.blockedAt;
      delete organization.subscription.retentionUntil;
    }
    organization.subscription.updatedAt = now.toISOString();
    recordAudit(context.store, context.user, `subscription.${action}`, {
      organizationId: organization.id,
      targetId: organization.id,
      plan: organization.subscription.plan,
    });
    await writeStore(context.store);
    const users = context.store.users
      .filter((user) => user.role === "manager")
      .map((user) => publicTeamUser(user, context.store));
    sendJson(response, 200, { organization, users });
    return;
  }

  const organizationExportMatch = pathname.match(/^\/api\/organizations\/([^/]+)\/export$/);
  if (request.method === "GET" && organizationExportMatch) {
    if (context.user.role !== "owner") {
      sendJson(response, 403, { error: "Apenas o dono do site pode exportar os dados desta oficina." });
      return;
    }
    const organization = findOrganization(context.store, organizationExportMatch[1]);
    if (!organization) {
      sendJson(response, 404, { error: "Oficina não encontrada." });
      return;
    }
    recordAudit(context.store, context.user, "data.exported", {
      organizationId: organization.id,
      targetId: organization.id,
    });
    await writeStore(context.store);
    const date = new Date().toISOString().slice(0, 10);
    const backup = organizationExport(context.store, organization.id);
    if (postgresStorage) backup.data.services = await postgresStorage.hydrateServicePhotos(backup.data.services);
    sendJsonDownload(
      response,
      `minha-oficina-dados-${organization.slug}-${date}.json`,
      backup,
    );
    return;
  }

  const organizationDeleteMatch = pathname.match(/^\/api\/organizations\/([^/]+)$/);
  if (request.method === "DELETE" && organizationDeleteMatch) {
    if (context.user.role !== "owner") {
      sendJson(response, 403, { error: "Apenas o dono do site pode excluir uma oficina." });
      return;
    }
    const organization = findOrganization(context.store, organizationDeleteMatch[1]);
    if (!organization) {
      sendJson(response, 404, { error: "Oficina não encontrada." });
      return;
    }
    const subscription = publicOrganizationSubscription(organization);
    if (!subscription.canDelete) {
      sendJson(response, 409, {
        error: `Os dados ficam protegidos por ${subscriptionRetentionDays} dias após o bloqueio ou vencimento.`,
      });
      return;
    }
    const body = await readJsonBody(request);
    if (sanitizeText(body.confirmation, 120) !== organization.name) {
      sendJson(response, 400, { error: "Digite exatamente o nome da oficina para confirmar a exclusão." });
      return;
    }

    const organizationId = organization.id;
    const removedServices = (context.store.services || []).filter((service) => service.organizationId === organizationId);
    const removedPlates = new Set(removedServices.map((service) => normalizePlate(service.plate)).filter(Boolean));
    const remainingServices = (context.store.services || []).filter((service) => service.organizationId !== organizationId);
    const retainedPlates = new Set(remainingServices.filter((service) => !service.autonomous).map((service) => normalizePlate(service.plate)).filter(Boolean));
    const removedUserIds = new Set(
      (context.store.users || []).filter((user) => user.organizationId === organizationId).map((user) => user.id),
    );
    const removedMediaUrls = new Set(
      (organization.tv?.playlist || [])
        .filter((item) => item.type === "video" && String(item.url || "").startsWith("/media/"))
        .map((item) => item.url),
    );

    invalidateOrganizationSessions(context.store, organizationId);
    recordAudit(context.store, context.user, "organization.deleted", {
      organizationId,
      targetId: organizationId,
    });
    context.store.organizations = context.store.organizations.filter((item) => item.id !== organizationId);
    context.store.customers = (context.store.customers || []).filter((item) => item.organizationId !== organizationId);
    context.store.users = context.store.users.filter((user) => user.organizationId !== organizationId);
    context.store.attendance = (context.store.attendance || []).filter((entry) => entry.organizationId !== organizationId);
    context.store.services = remainingServices;
    context.store.vehicles = (context.store.vehicles || []).filter((vehicle) => {
      const plate = normalizePlate(vehicle.plate);
      return Boolean(vehicle.scope) || !removedPlates.has(plate) || retainedPlates.has(plate);
    });
    context.store.registrationInvites = (context.store.registrationInvites || []).filter(
      (invite) => invite.organizationId !== organizationId,
    );
    context.store.push.subscriptions = (context.store.push?.subscriptions || []).filter(
      (item) => item.organizationId !== organizationId && !removedUserIds.has(item.userId),
    );
    await writeStore(context.store);
    const retainedMediaUrls = new Set([
      ...(context.store.tv?.playlist || []).map((item) => item.url),
      ...context.store.organizations.flatMap((item) => (item.tv?.playlist || []).map((media) => media.url)),
    ]);
    for (const url of removedMediaUrls) {
      if (retainedMediaUrls.has(url)) continue;
      const name = path.basename(url);
      try {
        if (postgresStorage) await postgresStorage.deleteMedia(name);
        else fs.unlinkSync(path.join(mediaDir, name));
      } catch {
        // O arquivo pode já ter sido removido; a exclusão dos demais dados continua.
      }
    }
    const users = context.store.users
      .filter((user) => user.role === "manager")
      .map((user) => publicTeamUser(user, context.store));
    sendJson(response, 200, { ok: true, users });
    return;
  }

  if (request.method === "GET" && pathname === "/api/cashier") {
    if (!["cashier", "manager"].includes(context.user.role) || !context.user.organizationId) { sendJson(response, 403, { error: "Acesso restrito ao caixa." }); return; }
    const entries = (context.store.services || []).filter((service) => !service.autonomous && service.organizationId === context.user.organizationId && service.status === "finished" && service.cashierEnabled)
      .sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));
    const toEntry = (service) => ({ id: service.id, title: service.title, plate: service.plate || "", customerName: service.customerName || service.acceptance?.vehicleOwnerName || "Cliente não informado", mechanicName: service.mechanicName, finishedAt: service.finishedAt, chargedAmountCents: service.chargedAmountCents ?? null, paymentSuggestion: service.paymentSuggestion || "", payment: service.cashierPayment || null });
    response.setHeader("Cache-Control", "no-store");
    sendJson(response, 200, { pending: entries.filter((service) => !service.cashierPayment).map(toEntry), recent: entries.filter((service) => service.cashierPayment).slice(0, 20).map(toEntry) }); return;
  }

  if (["/api/customers", "/api/customers/lookup"].includes(pathname) && request.method === "POST") {
    if (!canOperateYard(context.user) || !context.user.organizationId) { sendJson(response, 403, { error: "Cadastro de clientes indisponível para este perfil." }); return; }
    const validCpf = (value) => {
      if (!/^\d{11}$/.test(value) || /^(\d)\1{10}$/.test(value)) return false;
      for (let n = 9; n <= 10; n++) {
        let sum = 0;
        for (let i = 0; i < n; i++) sum += Number(value[i]) * (n + 1 - i);
        if ((sum * 10 % 11) % 10 !== Number(value[n])) return false;
      }
      return true;
    };
    response.setHeader("Cache-Control", "no-store");
    const body = await readJsonBody(request);
    const rawCpf = String(body.cpf || "");
    const cpf = rawCpf.replace(/\D/g, "");
    if (!validCpf(cpf)) { sendJson(response, 400, { error: "Informe um CPF válido." }); return; }
    const customers = context.store.customers ||= [];
    const existing = customers.find((item) => item.organizationId === context.user.organizationId && item.cpf === cpf);
    if (pathname === "/api/customers/lookup") { sendJson(response, 200, { customer: existing || null }); return; }
    if (existing) { sendJson(response, 409, { error: "Já existe um cliente com este CPF nesta oficina." }); return; }
    const name = sanitizeText(body.name, 120);
    const phone = sanitizeText(body.phone, 30);
    if (name.length < 3 || phone.replace(/\D/g, "").length < 10 || phone.replace(/\D/g, "").length > 11) { sendJson(response, 400, { error: "Informe o nome e um telefone com DDD válidos." }); return; }
    const customer = { id: crypto.randomUUID(), organizationId: context.user.organizationId, cpf, name, phone, createdAt: new Date().toISOString() };
    customers.push(customer);
    recordAudit(context.store, context.user, "customer.created", { organizationId: context.user.organizationId, targetId: customer.id });
    await writeStore(context.store);
    sendJson(response, 201, { customer });
    return;
  }

  if (request.method === "GET" && pathname === "/api/attendance") {
    const organizationId = context.user.role === "owner" ? "" : context.user.organizationId;
    const queue = availableAttendanceQueue(context.store, organizationId).map(publicAttendance);
    const mine = attendanceQueue(context.store, organizationId).map(publicAttendance).find((entry) => entry.userId === context.user.id) || null;
    sendJson(response, 200, { queue, mine });
    return;
  }

  if (request.method === "POST" && pathname === "/api/attendance/check-in") {
    if (context.user.role !== "employee") {
      sendJson(response, 403, { error: "Apenas mecânicos podem marcar presença na fila." });
      return;
    }
    if (!context.user.organizationId) {
      sendJson(response, 400, { error: "Usuário sem oficina vinculada." });
      return;
    }
    const body = await readJsonBody(request);
    const organization = findOrganization(context.store, context.user.organizationId);
    const workshopLocation = publicOrganizationLocation(organization);
    if (workshopLocation.latitude === null || workshopLocation.longitude === null) {
      sendJson(response, 400, { error: "O gestor precisa cadastrar a localização da oficina antes da presença." });
      return;
    }
    const currentLocation = {
      latitude: normalizeCoordinate(body.latitude),
      longitude: normalizeCoordinate(body.longitude),
    };
    if (currentLocation.latitude === null || currentLocation.longitude === null) {
      sendJson(response, 400, { error: "Envie sua localização para marcar presença." });
      return;
    }
    const distance = distanceInMeters(currentLocation, workshopLocation);
    if (distance > workshopLocation.radiusMeters) {
      sendJson(response, 403, {
        error: `Você precisa estar na oficina para marcar presença. Distância aproximada: ${Math.round(distance)}m.`,
      });
      return;
    }
    context.store.attendance ||= [];
    const existing = context.store.attendance.find(
      (entry) => entry.userId === context.user.id && entry.active,
    );
    if (!existing) {
      const now = new Date().toISOString();
      context.store.attendance.push({
        id: crypto.randomUUID(),
        userId: context.user.id,
        name: context.user.name,
        organizationId: context.user.organizationId,
        checkedInAt: now,
        arrivedAt: now,
        queuePositionAt: now,
        queueEvents: [{ type: "check-in", at: now }],
        active: true,
      });
    }
    (context.store.services || []).forEach((service) => {
      if (service.mechanicId !== context.user.id || service.status !== "paused") return;
      service.status = service.pausedFromStatus || "running";
      service.resumedAt = new Date().toISOString();
    });
    await writeStore(context.store);
    const queue = availableAttendanceQueue(context.store, context.user.organizationId).map(publicAttendance);
    const mine = attendanceQueue(context.store, context.user.organizationId).map(publicAttendance).find((entry) => entry.userId === context.user.id) || null;
    sendJson(response, 200, { queue, mine });
    return;
  }

  if (request.method === "POST" && pathname === "/api/attendance/check-out") {
    if (context.user.role !== "employee") {
      sendJson(response, 403, { error: "Apenas mecânicos podem encerrar presença na fila." });
      return;
    }
    let changed = false;
    (context.store.services || []).forEach((service) => {
      if (service.mechanicId !== context.user.id || !["pending", "running"].includes(service.status)) return;
      service.pausedFromStatus = service.status;
      service.status = "paused";
      service.pausedAt = new Date().toISOString();
      service.timeLog ||= {};
      service.timeLog.pausedAt = service.pausedAt;
      changed = true;
    });
    context.store.attendance = (context.store.attendance || []).map((entry) => {
      if (entry.userId !== context.user.id || !entry.active) return entry;
      changed = true;
      return { ...entry, active: false, checkedOutAt: new Date().toISOString() };
    });
    if (changed) await writeStore(context.store);
    const queue = availableAttendanceQueue(context.store, context.user.organizationId).map(publicAttendance);
    const mine = attendanceQueue(context.store, context.user.organizationId).map(publicAttendance).find((entry) => entry.userId === context.user.id) || null;
    sendJson(response, 200, { queue, mine });
    return;
  }

  if (request.method === "GET" && pathname === "/api/services") {
    sendJson(response, 200, serviceResponse());
    return;
  }

  if (request.method === "GET" && pathname === "/api/services/records") {
    const operational = canOperateYard(context.user);
    const personal = ["employee", "autonomous"].includes(context.user.role);
    if (!operational && !personal) {
      sendJson(response, 403, { error: "Histórico indisponível para este perfil." });
      return;
    }
    const params = new URL(request.url, `http://${request.headers.host}`).searchParams;
    const query = sanitizeText(params.get("q"), 120);
    const plate = normalizePlate(query);
    const requestedPage = Number(params.get("page") || 1);
    const size = 20;
    const records = servicesInScope(context.store, context.user).filter((service) => operational
      ? plate && normalizePlate(service.plate).includes(plate)
      : service.mechanicId === context.user.id && isClosedService(service) && matchesHistoryQuery(service, query));
    records.sort((a, b) => compareServiceDates(a, b, operational));
    const pageCount = Math.max(1, Math.ceil(records.length / size));
    const page = Number.isSafeInteger(requestedPage) ? Math.max(1, Math.min(requestedPage, pageCount)) : 1;
    const services = records.slice((page - 1) * size, page * size).map((service) => publicService(service, personal, true));
    sendJson(response, 200, { services, page, pageCount });
    return;
  }

  if (request.method === "GET" && pathname === "/api/services/suggestions") {
    if (context.user.role !== "autonomous") {
      sendJson(response, 403, { error: "Sugestões disponíveis no Mecânico Autônomo." });
      return;
    }
    const params = new URL(request.url, `http://${request.headers.host}`).searchParams;
    sendJson(response, 200, { items: pastServiceSuggestions(context.store, context.user, sanitizeText(params.get("q"), 140)) });
    return;
  }

  if (request.method === "GET" && pathname === "/api/vehicles/lookup") {
    const params = new URL(request.url, `http://${request.headers.host}`).searchParams;
    const startServiceLookup = params.get("purpose") === "start-service";
    const freeAutonomous = context.user.role === "autonomous" && context.user.autonomousPlan !== "premium";
    if (freeAutonomous && !startServiceLookup) {
      sendJson(response, 403, { error: "A Consulta Placa está disponível para o Mecânico Autônomo Premium." });
      return;
    }
    const plate = normalizePlate(params.get("plate"));
    if (!plate) {
      sendJson(response, 400, { error: "Informe a placa para consulta." });
      return;
    }
    const scope = context.user.role === "autonomous" ? context.user.id : "";
    const simple = usesApiBrasil && startServiceLookup;
    const basicFieldsOnly = simple || freeAutonomous;
    const vehicleForForm = (vehicle) => {
      const normalized = withLookupVehicleModel(vehicle);
      if (!basicFieldsOnly) return normalized;
      const { plate, brand, model, year, color, source } = normalized;
      return { plate, brand, model, year, color, source };
    };
    const usageModel = simple ? "agregados-simples" : "";
    const existing = findVehicle(context.store, plate, scope);
    if (existing && (existing.technicalDetails
        || (simple ? existing.source === "apibrasil-simples" : vehicleApiProvider !== "apibrasil-agrupados"))) {
      if (usesApiBrasil && (existing.technicalDetails || ["apibrasil", "apibrasil-simples"].includes(existing.source))) {
        await recordApiUsage({ provider: "apibrasil", model: usageModel, outcome: "cache" });
      }
      sendJson(response, 200, { found: true, source: "local", vehicle: vehicleForForm(existing) });
      return;
    }
    const { vehicle: apiVehicle, homolog, cached, lookupStatus, upstreamStatus } = await lookupSharedVehicle(plate, context.store, simple);
    if (apiVehicle) {
      if (homolog) {
        sendJson(response, 200, { found: true, homolog: true, source: apiVehicle.source, vehicle: vehicleForForm(apiVehicle) });
        return;
      }
      const vehicle = await saveVehicleLookupForScope(plate, simple ? vehicleForForm(apiVehicle) : apiVehicle, scope, simple);
      if (cached && usesApiBrasil) await recordApiUsage({ provider: "apibrasil", model: usageModel, outcome: "cache" });
      sendJson(response, 200, { found: true, source: cached ? "local" : vehicle.source || "api", vehicle: vehicleForForm(vehicle) });
      return;
    }
    if (existing) {
      sendJson(response, 200, { found: true, source: "local", vehicle: vehicleForForm(existing), lookupStatus, upstreamStatus });
      return;
    }
    sendJson(response, 200, { found: false, source: lookupStatus === "not_configured" ? "none" : "api", vehicle: { plate }, lookupStatus, upstreamStatus });
    return;
  }

  if (request.method === "GET" && pathname === "/api/management/services") {
    if (context.user.role !== "manager" || !context.user.organizationId) {
      sendJson(response, 403, { error: "Disponível apenas para a administração da oficina." }); return;
    }
    const params = new URL(request.url, "http://localhost").searchParams;
    const from = params.get("from") || "";
    const to = params.get("to") || "";
    if (!isSalesDate(from) || !isSalesDate(to) || from > to) { sendJson(response, 400, { error: "Informe um intervalo válido de datas." }); return; }
    const closed = (context.store.services || []).filter((service) => {
      if (service.autonomous || service.organizationId !== context.user.organizationId || service.status !== "finished") return false;
      const time = Date.parse(service.finishedAt);
      if (!Number.isFinite(time)) return false;
      const day = salesDateFormatter.format(time);
      return day >= from && day <= to;
    }).sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt) || String(a.id).localeCompare(String(b.id)));
    const mechanics = new Map(); let totalCents = 0; let withoutAmount = 0;
    for (const service of closed) {
      const amount = Number.isSafeInteger(service.chargedAmountCents) ? service.chargedAmountCents : null;
      if (amount === null) withoutAmount++; else totalCents += amount;
      const id = service.mechanicId || "";
      const group = mechanics.get(id) || { id, name: service.mechanicName || "Mecânico não informado", count: 0, totalCents: 0, withoutAmount: 0 };
      group.count++; if (amount === null) group.withoutAmount++; else group.totalCents += amount;
      mechanics.set(id, group);
    }
    const requested = Number(params.get("page") || 1); const pageCount = Math.max(1, Math.ceil(closed.length / 20));
    const page = Number.isSafeInteger(requested) ? Math.max(1, Math.min(requested, pageCount)) : 1;
    response.setHeader("Cache-Control", "no-store");
    sendJson(response, 200, { count: closed.length, totalCents, withoutAmount, mechanics: [...mechanics.values()], page, pageCount,
      services: closed.slice((page - 1) * 20, page * 20).map((service) => ({ id: service.id, title: service.title, plate: service.plate || "", customerName: service.customerName || service.acceptance?.vehicleOwnerName || "", mechanicName: service.mechanicName || "", finishedAt: service.finishedAt, chargedAmountCents: Number.isSafeInteger(service.chargedAmountCents) ? service.chargedAmountCents : null })) });
    return;
  }

  if (request.method === "GET" && pathname === "/api/services/sales") {
    if (!["autonomous", "employee"].includes(context.user.role)) {
      sendJson(response, 403, { error: "Consulta disponível para mecânicos." });
      return;
    }
    const params = new URL(request.url, `http://${request.headers.host}`).searchParams;
    const from = params.get("from") || "";
    const to = params.get("to") || "";
    if (!isSalesDate(from) || !isSalesDate(to) || from > to) {
      sendJson(response, 400, { error: "Informe um intervalo válido de datas." });
      return;
    }
    const services = [];
    let totalCents = 0;
    let withoutAmount = 0;
    for (const service of context.store.services) {
      if (service.mechanicId !== context.user.id || service.status !== "finished") continue;
      const sameScope = context.user.role === "autonomous"
        ? service.autonomous === true
        : !service.autonomous && service.organizationId === context.user.organizationId;
      if (!sameScope) continue;
      const finishedAt = Date.parse(service.finishedAt);
      if (!Number.isFinite(finishedAt)) continue;
      const date = salesDateFormatter.format(finishedAt);
      if (date < from || date > to) continue;
      const amount = service.chargedAmountCents ?? null;
      if (amount === null) withoutAmount += 1;
      else totalCents += amount;
      const vehicle = service.acceptance?.vehicle || service.vehicle;
      services.push({
        id: service.id, title: service.title, plate: service.plate, finishedAt: service.finishedAt,
        finishedOn: date, chargedAmountCents: amount, serviceItems: service.serviceItems || [],
        vehicle: vehicle ? { brand: vehicle.brand, model: vehicle.model } : undefined,
      });
    }
    services.sort((first, second) => second.finishedAt.localeCompare(first.finishedAt));
    response.setHeader("Cache-Control", "no-store");
    sendJson(response, 200, { totalCents, withoutAmount, services });
    return;
  }

  if (request.method === "POST" && pathname === "/api/services/start") {
    if (context.user.role !== "autonomous") {
      sendJson(response, 403, { error: "Apenas mecânicos autônomos podem iniciar uma ordem própria." });
      return;
    }
    const body = await readJsonBody(request);
    const store = await readStore();
    if (!store.users.some((user) => user.id === context.user.id && user.active !== false)) {
      sendJson(response, 401, { code: "session_required", error: "Sua sessão não é mais válida." });
      return;
    }
    const requestId = sanitizeText(body.requestId, 80);
    if (requestId && store.services.some((service) => service.autonomous
      && service.mechanicId === context.user.id && service.startRequestId === requestId)) {
      sendJson(response, 200, serviceResponse(store));
      return;
    }
    if (!isBrazilianPlate(normalizePlate(body.plate))) {
      sendJson(response, 400, { error: "Informe uma placa antiga (ABC-1234) ou Mercosul (ABC1D23)." });
      return;
    }
    const mileage = sanitizeText(body.mileage, 20);
    if (mileage && !/^\d+$/.test(mileage)) {
      sendJson(response, 400, { error: "Informe a quilometragem em números inteiros (ex.: 85420)." });
      return;
    }
    const service = {
      id: crypto.randomUUID(), autonomous: true, organizationId: "",
      mechanicId: context.user.id, mechanicName: context.user.name,
      title: "Atendimento", notes: sanitizeText(body.notes, 500),
      createdAt: new Date().toISOString(), startRequestId: requestId,
    };
    service.platePhoto = sanitizeImageDataUrl(body.platePhoto);
    if (!service.platePhoto) {
      sendJson(response, 400, { error: "Envie uma foto da placa válida em JPEG, PNG ou WebP." });
      return;
    }
    if (!startService(store, service, body, context.user.id)) {
      sendJson(response, 400, { error: "Envie a foto do painel em funcionamento." });
      return;
    }
    store.services.push(service);
    await writeStore(store);
    sendJson(response, 201, serviceResponse(store));
    return;
  }

  if (request.method === "POST" && pathname === "/api/services") {
    if (!canOperateYard(context.user)) {
      sendJson(response, 403, { error: "Apenas gestor ou recepção podem despachar serviços." });
      return;
    }
    const body = await readJsonBody(request);
    const cashierEnabled = Object.hasOwn(body, "paymentSuggestion");
    const paymentSuggestion = sanitizeText(body.paymentSuggestion, 30);
    const paymentMethods = ["dinheiro", "pix", "debito", "credito", "a_combinar"];
    const quotedText = String(body.quotedAmount ?? "").trim();
    const quotedAmountCents = quotedText ? parseChargedAmount(quotedText) : null;
    if (cashierEnabled && (!paymentMethods.includes(paymentSuggestion) || quotedAmountCents === null)) {
      sendJson(response, 400, { error: "Informe um valor previsto válido e a forma de pagamento sugerida." }); return;
    }
    const customerId = sanitizeText(body.customerId, 80);
    const customer = customerId && (context.store.customers || []).find((item) => item.id === customerId && item.organizationId === context.user.organizationId);
    if (customerId && !customer) { sendJson(response, 400, { error: "Cliente não encontrado nesta oficina." }); return; }
    const mechanicId = sanitizeText(body.mechanicId, 80);
    const title = sanitizeText(body.title, 140);
    const notes = sanitizeText(body.notes, 500);
    const plate = normalizePlate(body.plate);
    if (plate && !isBrazilianPlate(plate)) {
      sendJson(response, 400, { error: "Informe uma placa válida ou deixe o campo em branco." });
      return;
    }
    if (!mechanicId || title.length < 3) {
      sendJson(response, 400, { error: "Escolha o mecÃ¢nico e descreva o serviÃ§o." });
      return;
    }
    const available = availableAttendanceQueue(context.store, context.user.organizationId);
    if (!available.some((entry) => entry.userId === mechanicId)) {
      sendJson(response, 409, { error: "Este mecÃ¢nico nÃ£o estÃ¡ disponÃ­vel na fila agora." });
      return;
    }
    const mechanic = context.store.users.find(
      (user) =>
        user.id === mechanicId &&
        user.role === "employee" &&
        user.active !== false &&
        user.organizationId === context.user.organizationId,
    );
    if (!mechanic) {
      sendJson(response, 404, { error: "MecÃ¢nico nÃ£o encontrado nesta oficina." });
      return;
    }
    context.store.services ||= [];
    const service = {
      id: crypto.randomUUID(),
      organizationId: context.user.organizationId,
      managerId: context.user.id,
      managerName: context.user.name,
      customerId: customer?.id || "",
      customerName: customer?.name || "",
      cashierEnabled, paymentSuggestion, quotedAmountCents,
      mechanicId: mechanic.id,
      mechanicName: mechanic.name,
      title,
      notes,
      plate,
      status: "pending",
      createdAt: new Date().toISOString(),
      timeLog: {},
    };
    context.store.services.push(service);
    const notification = await saveServiceAndNotification(request, context.store, mechanic.id, {
      title: "Novo serviço recebido",
      body: `${context.user.name} enviou: ${title}`,
      url: "/",
      serviceId: service.id,
      sound: "dispatched",
    });
    const services = serviceResponse();
    if (typeof notification.notificationQueued === "boolean") services.notificationQueued = notification.notificationQueued;
    sendJson(response, 201, services);
    if (notification.notificationQueued) void drainNotifications();
    return;
  }

  if (pathname.startsWith("/api/services/")) {
    const [, , , id, action, photoKey] = pathname.split("/");
    const isFinish = request.method === "POST" && action === "finish";
    const isHistoryEdit = request.method === "PATCH" && action === "history";
    const isHistoryDelete = request.method === "DELETE" && pathname === `/api/services/${id}/history`;
    const isOpenDelete = request.method === "DELETE" && pathname === `/api/services/${id}/open`;
    const isCheckout = request.method === "POST" && action === "checkout";
    const writesService = isFinish || isHistoryEdit || isHistoryDelete || isOpenDelete || isCheckout;
    const serviceBody = writesService ? await readJsonBody(request) : null;
    if (writesService) context.store = await readStore();
    const service = (context.store.services || []).find((item) => item.id === id);
    if (!service || (service.autonomous
      ? context.user.role !== "autonomous" || service.mechanicId !== context.user.id
      : context.user.role === "autonomous" || service.organizationId !== context.user.organizationId)) {
      sendJson(response, 404, { error: "ServiÃ§o nÃ£o encontrado." });
      return;
    }

    if (isCheckout) {
      if (!["cashier", "manager"].includes(context.user.role)) { sendJson(response, 403, { error: "Apenas o caixa ou administrador pode registrar o pagamento." }); return; }
      if (service.autonomous || !service.cashierEnabled || service.status !== "finished") { sendJson(response, 409, { error: "A ordem não está disponível para o caixa." }); return; }
      if (service.cashierPayment) { sendJson(response, 409, { error: "O pagamento desta ordem já foi registrado." }); return; }
      if (!Number.isSafeInteger(service.chargedAmountCents) || service.chargedAmountCents < 0) { sendJson(response, 400, { error: "A ordem está sem valor informado." }); return; }
      const method = sanitizeText(serviceBody?.method, 30);
      if (!["dinheiro", "pix", "debito", "credito"].includes(method)) { sendJson(response, 400, { error: "Selecione a forma de pagamento recebida." }); return; }
      service.cashierPayment = { method, amountCents: service.chargedAmountCents, receivedAt: new Date().toISOString(), receivedBy: context.user.id, receivedByName: context.user.name };
      recordAudit(context.store, context.user, "service.payment_recorded", { organizationId: context.user.organizationId, targetId: service.id });
      await writeStore(context.store); sendJson(response, 200, { ok: true, payment: service.cashierPayment }); return;
    }

    if (request.method === "GET" && action === "photos" && pathname === `/api/services/${id}/photos/${photoKey}`) {
      if (service.mechanicId !== context.user.id && !canOperateYard(context.user)) {
        sendJson(response, 404, { error: "Foto não encontrada." });
        return;
      }
      const updateIndex = /^update-(\d+)$/.exec(photoKey)?.[1];
      let photo = photoKey === "dashboard" ? service.acceptance?.dashboardPhoto || service.dashboardPhoto
        : photoKey === "plate" ? service.platePhoto
        : service.mechanicUpdates?.[updateIndex]?.photo;
      if (photo && postgresStorage) {
        ({ photo } = await postgresStorage.readServicePhotos(id, photoKey));
      }
      const image = /^data:(image\/(?:png|jpe?g|webp|gif));base64,([a-z0-9+/=]+)$/i.exec(photo || "");
      if (!image) {
        sendJson(response, 404, { error: "Foto não encontrada." });
        return;
      }
      const data = Buffer.from(image[2], "base64");
      response.writeHead(200, {
        "Content-Type": image[1].toLowerCase().replace("image/jpg", "image/jpeg"),
        "Content-Length": data.length,
        "Cache-Control": "private, no-store",
      });
      response.end(data);
      return;
    }

    if (request.method === "GET" && action === "pdf" && pathname === `/api/services/${id}/pdf`) {
      if (service.status !== "finished") { sendJson(response, 409, { error: "O PDF fica disponível após a conclusão do serviço." }); return; }
      if (!service.autonomous && !["cashier", "manager", "counter", "reception"].includes(context.user.role) && service.mechanicId !== context.user.id) {
        sendJson(response, 403, { error: "O PDF está disponível para pessoas autorizadas." }); return;
      }
      let printableService = service;
      if (postgresStorage) {
        const { photo, plate: platePhoto } = await postgresStorage.readServicePhotos(id, "pdf");
        printableService = {
          ...service, platePhoto, dashboardPhoto: photo,
          acceptance: { ...service.acceptance, dashboardPhoto: photo },
        };
      }
      const organization = findOrganization(context.store, service.organizationId);
      const pdf = await renderServicePdf({ ...printableService, organizationName: organization?.name || "" });
      const plate = normalizePlate(service.plate) || "veiculo";
      const reference = id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8);
      response.writeHead(200, {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${new URL(request.url, "http://localhost").searchParams.get("view") === "1" ? "inline" : "attachment"}; filename="ordem-${plate}-${reference}.pdf"`,
        "Content-Length": pdf.length,
        "Cache-Control": "private, no-store",
      });
      response.end(pdf);
      return;
    }

    if (isOpenDelete) {
      if (!service.autonomous || service.status !== "running") {
        sendJson(response, 409, { error: "A ordem não está mais em andamento. Atualize a tela para conferir." });
        return;
      }
      context.store.services = context.store.services.filter((item) => item.id !== id);
      recordAudit(context.store, context.user, "service.open_deleted", { targetId: id });
      await writeStore(context.store);
      sendJson(response, 200, { ok: true });
      return;
    }

    if (isHistoryEdit || isHistoryDelete) {
      const allowedStatuses = isHistoryDelete ? ["finished", "rejected"] : ["finished"];
      if (!service.autonomous || !allowedStatuses.includes(service.status)) {
        sendJson(response, 403, { error: isHistoryDelete
          ? "A exclusão está disponível para os seus serviços do Histórico."
          : "A edição está disponível para serviços autônomos finalizados." });
        return;
      }
      const version = service.historyEditVersion || 0;
      if (serviceBody?.historyEditVersion !== version) {
        sendJson(response, 409, { error: "Este registro foi atualizado. Reabra o serviço para ver a versão mais recente." });
        return;
      }
      if (isHistoryDelete) {
        context.store.services = context.store.services.filter((item) => item.id !== id);
        recordAudit(context.store, context.user, "service.history_deleted", { targetId: id });
        await writeStore(context.store);
        sendJson(response, 200, { ok: true });
        return;
      }
      const items = parseAutonomousServiceItems(serviceBody.serviceItems);
      if (items.error) {
        sendJson(response, 400, { error: items.error });
        return;
      }
      const mileage = sanitizeText(serviceBody.mileage ?? service.mileage, 20);
      if (mileage && !/^\d+$/.test(mileage)) {
        sendJson(response, 400, { error: "Informe a quilometragem em números inteiros (ex.: 85420)." });
        return;
      }
      Object.assign(service, items, { mileage, historyEditVersion: version + 1 });
      service.acceptance ||= {};
      service.acceptance.mileage = mileage;
      if (typeof serviceBody.vehicleOwnerName === "string") {
        service.acceptance.vehicleOwnerName = sanitizeText(serviceBody.vehicleOwnerName, 120);
      }
      if (typeof serviceBody.notes === "string") service.notes = sanitizeText(serviceBody.notes, 500);
      await writeStore(context.store);
      sendJson(response, 200, serviceResponse());
      return;
    }

    if (request.method === "POST" && action === "accept") {
      if (service.status === "paused") {
        sendJson(response, 409, { error: "Marque presença para retomar este serviço antes de continuar." });
        return;
      }
      if (context.user.id !== service.mechanicId || service.status !== "pending") {
        sendJson(response, 403, { error: "Este serviÃ§o nÃ£o pode ser aceito por este usuÃ¡rio." });
        return;
      }
      const body = await readJsonBody(request);
      if (!startService(context.store, service, body)) {
        sendJson(response, 400, {
          error: "Informe placa, quilometragem e foto do painel em funcionamento.",
        });
        return;
      }
      await writeStore(context.store);
      sendJson(response, 200, serviceResponse());
      return;
    }

    if (request.method === "POST" && action === "update") {
      if (context.user.id !== service.mechanicId || service.status !== "running") {
        sendJson(response, 403, { error: "Este serviço não pode receber atualização agora." });
        return;
      }
      const body = await readJsonBody(request);
      const observation = sanitizeText(body.observation, 1000);
      const photo = String(body.photo || "");
      if (!observation && !photo.startsWith("data:image/")) {
        sendJson(response, 400, { error: "Adicione uma observação ou uma foto." });
        return;
      }
      service.mechanicUpdates ||= [];
      service.mechanicUpdates.push({
        id: crypto.randomUUID(),
        observation,
        photo: photo.startsWith("data:image/") ? photo.slice(0, 6_000_000) : "",
        createdAt: new Date().toISOString(),
      });
      await writeStore(context.store);
      sendJson(response, 200, serviceResponse());
      return;
    }

    if (request.method === "POST" && action === "resume") {
      if (context.user.id !== service.mechanicId || !["paused", "approval_granted"].includes(service.status)) {
        sendJson(response, 403, { error: "Este serviço não pode ser retomado agora." });
        return;
      }
      if (!isUserPresent(context.store, context.user.id)) {
        sendJson(response, 409, { error: "Marque presença para retomar este serviço." });
        return;
      }
      service.status = service.status === "approval_granted" ? "running" : service.pausedFromStatus || "running";
      service.resumedAt = new Date().toISOString();
      service.timeLog ||= {};
      service.timeLog.lastResumedAt = service.resumedAt;
      await writeStore(context.store);
      sendJson(response, 200, serviceResponse());
      return;
    }

    if (request.method === "POST" && action === "reject") {
      if (service.status === "paused") {
        sendJson(response, 409, { error: "Marque presença para retomar este serviço antes de rejeitar." });
        return;
      }
      if (context.user.id !== service.mechanicId || service.status !== "pending") {
        sendJson(response, 403, { error: "Este serviÃ§o nÃ£o pode ser rejeitado por este usuÃ¡rio." });
        return;
      }
      const body = await readJsonBody(request);
      const rejectionReason = sanitizeText(body.rejectionReason, 500);
      if (rejectionReason.length < 3) {
        sendJson(response, 400, { error: "Informe o motivo da rejeição com pelo menos 3 caracteres." });
        return;
      }
      service.status = "rejected";
      service.rejectionReason = rejectionReason;
      service.rejectedAt = new Date().toISOString();
      service.timeLog ||= {};
      service.timeLog.rejectedAt = service.rejectedAt;
      moveMechanicToEndOfQueue(context.store, context.user.id);
      service.timeLog.returnedToQueueAt = new Date().toISOString();
      await writeStore(context.store);
      sendJson(response, 200, serviceResponse());
      return;
    }

    if (isFinish) {
      if (service.status === "paused") {
        sendJson(response, 409, { error: "Marque presença para retomar este serviço antes de finalizar." });
        return;
      }
      if (service.status === "approval_paused") {
        sendJson(response, 409, { error: "Este serviço está pausado aguardando aprovação." });
        return;
      }
      if (context.user.id !== service.mechanicId || service.status !== "running") {
        sendJson(response, 403, { error: "Este serviÃ§o nÃ£o pode ser finalizado por este usuÃ¡rio." });
        return;
      }
      if (service.autonomous) {
        const items = parseAutonomousServiceItems(serviceBody?.serviceItems);
        if (items.error) {
          sendJson(response, 400, { error: items.error });
          return;
        }
        Object.assign(service, items);
      } else {
        const amount = String(serviceBody?.chargedAmount ?? "").trim();
        const cents = parseChargedAmount(amount);
        if (amount && cents === null) {
          sendJson(response, 400, { error: "Informe um valor válido, como 150,00." });
          return;
        }
        service.chargedAmountCents = cents ?? service.quotedAmountCents ?? null;
      }
      service.status = "finished";
      service.finishedAt = new Date().toISOString();
      service.timeLog ||= {};
      service.timeLog.finishedAt = service.finishedAt;
      if (!service.autonomous) {
        moveMechanicToEndOfQueue(context.store, context.user.id);
        service.timeLog.returnedToQueueAt = new Date().toISOString();
      }
      await writeStore(context.store);
      sendJson(response, 200, serviceResponse());
      return;
    }

    if (request.method === "POST" && action === "pause-approval") {
      if (context.user.id !== service.mechanicId || service.status !== "running") {
        sendJson(response, 403, { error: "Este serviço não pode ser pausado para aprovação." });
        return;
      }
      service.status = "approval_paused";
      service.approvalPausedAt = new Date().toISOString();
      moveMechanicToEndOfQueue(context.store, context.user.id);
      service.timeLog ||= {};
      service.timeLog.approvalPausedAt = service.approvalPausedAt;
      service.timeLog.returnedToQueueAt = new Date().toISOString();
      await writeStore(context.store);
      sendJson(response, 200, serviceResponse());
      return;
    }

    if (request.method === "POST" && action === "approve") {
      if (!canOperateYard(context.user) || service.managerId !== context.user.id) {
        sendJson(response, 403, { error: "Apenas quem despachou o serviço pode registrar a aprovação." });
        return;
      }
      if (service.status !== "approval_paused") {
        sendJson(response, 409, { error: "O serviço precisa estar aguardando aprovação." });
        return;
      }
      service.status = "approval_granted";
      service.approvedAt = new Date().toISOString();
      service.timeLog ||= {};
      service.timeLog.approvedAt = service.approvedAt;
      const notification = await saveServiceAndNotification(request, context.store, service.mechanicId, {
        title: "Serviço aprovado pelo cliente",
        body: `${service.title}. Abra o Minha Oficina para retomar.`,
        url: "/",
        serviceId: service.id,
        sound: "approved",
        approvedAt: service.approvedAt,
        alert: true,
      });
      sendJson(response, 200, { ...serviceResponse(), ...notification });
      if (notification.notificationQueued) void drainNotifications();
      return;
    }
  }

  if (request.method === "PUT" && pathname === "/api/tv") {
    if (!canOperateYard(context.user) && context.user.role !== "owner") {
      sendJson(response, 403, { error: "Acesso restrito ao gestor ou recepção." });
      return;
    }
    const settings = cleanTvSettings(await readJsonBody(request), context.store.tv);
    if (canOperateYard(context.user) && context.user.organizationId) {
      const organization = context.store.organizations.find((item) => item.id === context.user.organizationId);
      if (organization) organization.tv = settings;
    } else {
      context.store.tv = settings;
    }
    await writeStore(context.store);
    sendJson(response, 200, { tv: settings });
    return;
  }

  if (request.method === "POST" && pathname === "/api/tv/media") {
    if (!canOperateYard(context.user) && context.user.role !== "owner") {
      sendJson(response, 403, { error: "Acesso restrito ao gestor ou recepção." });
      return;
    }
    const contentType = String(request.headers["content-type"] || "");
    if (!contentType.startsWith("video/")) {
      sendJson(response, 400, { error: "Envie um arquivo de vídeo válido." });
      return;
    }
    const extension = extensionForContentType(contentType);
    if (!extension) {
      sendJson(response, 400, { error: "Use vídeo MP4, WebM ou OGG." });
      return;
    }
    const title = sanitizeText(new URL(request.url, `http://${request.headers.host}`).searchParams.get("title"), 120);
    const id = crypto.randomUUID();
    const fileName = `${id}${extension}`;
    const contents = await readBinaryBody(request);
    if (postgresStorage) await postgresStorage.writeMedia(fileName, contents);
    else fs.writeFileSync(path.join(mediaDir, fileName), contents, { mode: 0o600 });
    const media = {
      id,
      type: "video",
      title: title || "Vídeo enviado",
      url: `/media/${fileName}`,
    };
    sendJson(response, 201, { media });
    return;
  }

  if (request.method === "GET" && pathname === "/api/tools") {
    const mechanicTools = canOperateYard(context.user)
      ? context.store.users
          .filter((user) => user.role === "employee" && user.organizationId === context.user.organizationId)
          .map((user) => ({
            id: user.id,
            name: user.name,
            email: user.email,
            tools: user.tools || [],
          }))
      : [];
    sendJson(response, 200, { tools: context.user.tools || [], mechanicTools });
    return;
  }

  if (request.method === "POST" && pathname === "/api/tools") {
    const tool = cleanTool(await readJsonBody(request));
    if (!tool.name || !tool.category || !tool.date) {
      sendJson(response, 400, { error: "Preencha nome, categoria e data de aquisição." });
      return;
    }
    context.user.tools ||= [];
    context.user.tools.push(tool);
    await writeStore(context.store);
    sendJson(response, 201, { tool });
    return;
  }

  if (pathname.startsWith("/api/tools/")) {
    const id = pathname.split("/").pop();
    const existing = (context.user.tools || []).find((tool) => tool.id === id);
    if (!existing) {
      sendJson(response, 404, { error: "Ferramenta não encontrada." });
      return;
    }
    if (request.method === "PUT") {
      const tool = cleanTool(await readJsonBody(request), existing);
      if (!tool.name || !tool.category || !tool.date) {
        sendJson(response, 400, { error: "Preencha nome, categoria e data de aquisição." });
        return;
      }
      context.user.tools = context.user.tools.map((item) => (item.id === id ? tool : item));
      await writeStore(context.store);
      sendJson(response, 200, { tool });
      return;
    }
    if (request.method === "DELETE") {
      context.user.tools = context.user.tools.filter((tool) => tool.id !== id);
      await writeStore(context.store);
      sendJson(response, 200, { ok: true });
      return;
    }
  }

  if (request.method === "PUT" && pathname === "/api/profile") {
    const body = await readJsonBody(request);
    context.store = await readStore();
    const currentUser = context.store.users.find((user) => user.id === context.user.id);
    if (!currentUser || currentUser.active === false) {
      sendJson(response, 403, { error: "Seu acesso está indisponível." });
      return;
    }
    context.user = currentUser;
    if (Object.hasOwn(body, "organizationLogo")) {
      const organization = findOrganization(context.store, currentUser.organizationId);
      if (currentUser.role !== "manager" || !organization) {
        sendJson(response, 403, { error: "Apenas o gestor da oficina pode alterar o logotipo." });
        return;
      }
      const logo = sanitizeImageDataUrl(body.organizationLogo);
      if (!logo && body.organizationLogo !== null) {
        sendJson(response, 400, { error: "Informe uma imagem válida em JPG, PNG ou WebP." });
        return;
      }
      organization.logo = logo;
    }
    if (!isOperationalRole(context.user.role)) {
      context.user.profile = {
        name: sanitizeText(body.name, 100) || context.user.name,
        specialty: sanitizeText(body.specialty, 100),
        phone: sanitizeText(body.phone, 30),
        shop: sanitizeText(body.shop, 120),
      };
      context.user.name = context.user.profile.name;
    }
    if (isOperationalRole(context.user.role) && context.user.organizationId) {
      const organization = findOrganization(context.store, context.user.organizationId);
      if (organization) {
        const latitude = parseWorkshopCoordinate(body.workshopLatitude);
        const longitude = parseWorkshopCoordinate(body.workshopLongitude);
        const hasCoordinates = String(body.workshopLatitude ?? "").trim() || String(body.workshopLongitude ?? "").trim();
        if (hasCoordinates && (latitude === null || longitude === null || Math.abs(latitude) > 90 || Math.abs(longitude) > 180)) {
          sendJson(response, 400, { error: "Informe latitude entre -90 e 90 e longitude entre -180 e 180." });
          return;
        }
        organization.location ||= { latitude: null, longitude: null, radiusMeters: 150 };
        if (latitude !== null && longitude !== null) {
          organization.location.latitude = latitude;
          organization.location.longitude = longitude;
        }
        organization.location.radiusMeters = 150;
      }
    }
    await writeStore(context.store);
    sendJson(response, 200, { user: publicUser(context.user, context.store) });
    return;
  }

  sendJson(response, 404, { error: "Rota não encontrada." });
}

async function serveStatic(request, response, pathname) {
  if (pathname.startsWith("/cadastro/")) {
    pathname = "/index.html";
  }
  if (pathname.startsWith("/media/")) {
    const fileName = path.basename(pathname);
    const headers = {
      "Content-Type": contentTypes[path.extname(fileName)] || "application/octet-stream",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    };
    const video = headers["Content-Type"].startsWith("video/");
    if (video) headers["Accept-Ranges"] = "bytes";
    const head = request.method === "HEAD";
    const parts = video && !head ? /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || "") : null;
    const requestedRange = parts && (parts[1] || parts[2]);
    const readSizeOnly = postgresStorage && (head || requestedRange);
    let contents = readSizeOnly ? null : postgresStorage
      ? await postgresStorage.readMedia(fileName)
      : await fs.promises.readFile(path.join(mediaDir, fileName)).catch(() => null);
    const size = readSizeOnly ? await postgresStorage.mediaSize(fileName) : contents?.length ?? null;
    if (size === null) {
      sendJson(response, 404, { error: "Mídia não encontrada." });
      return;
    }
    let status = 200;
    if (requestedRange) {
      const [, first, last] = parts;
      const start = first ? Number(first) : Math.max(0, size - Number(last));
      const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
      if (start > end) {
        response.writeHead(416, { ...headers, "Content-Range": `bytes */${size}` });
        response.end();
        return;
      }
      contents = postgresStorage ? await postgresStorage.readMedia(fileName, { start, end }) : contents.subarray(start, end + 1);
      if (!contents) {
        sendJson(response, 404, { error: "Mídia não encontrada." });
        return;
      }
      status = 206;
      headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    }
    headers["Content-Length"] = head ? size : contents.length;
    response.writeHead(status, headers);
    response.end(head ? undefined : contents);
    return;
  }

  const fileName = staticFiles.get(pathname);
  if (!fileName) {
    sendJson(response, 404, { error: "Página não encontrada." });
    return;
  }
  const filePath = path.join(root, fileName);
  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendJson(response, 500, { error: "Não foi possível carregar o app." });
      return;
    }
    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": pathname === "/service-worker.js" ? "no-cache" : "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "same-origin",
    });
    response.end(data);
  });
}

async function handleApiRequest(request, response, pathname) {
  const method = request.method;
  const retrySave = Boolean(postgresStorage) && (
    (method === "POST" && /^\/api\/(?:attendance\/check-(?:in|out)|services(?:\/start|\/[^/]+\/(?:accept|reject|update|resume|pause-approval|approve|finish))?)$/.test(pathname)) ||
    (["PATCH", "DELETE"].includes(method) && /^\/api\/services\/[^/]+\/history$/.test(pathname)) ||
    (method === "DELETE" && /^\/api\/services\/[^/]+\/open$/.test(pathname))
  );
  if (!retrySave) return handleApi(request, response, pathname);
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await handleApi(request, response, pathname);
    } catch (error) {
      if (!(error instanceof StorageConflictError) || attempt >= 3 || response.headersSent) throw error;
      // Reauthorize and apply the same input to the latest revision before trying to save.
      await wait(20 * (attempt + 1) + crypto.randomInt(20));
    }
  }
}

const server = http.createServer(async (request, response) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "same-origin");
  response.setHeader("Permissions-Policy", "geolocation=(self), camera=(), microphone=()");
  if (request.headers["x-forwarded-proto"] === "https") {
    response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-src https://www.youtube.com https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; form-action 'self'",
  );
  const pathname = new URL(request.url, `http://${request.headers.host}`).pathname;
  try {
    if (pathname.startsWith("/api/")) {
      await handleApiRequest(request, response, pathname);
    } else if (request.method === "GET" || (request.method === "HEAD" && pathname.startsWith("/media/"))) {
      await serveStatic(request, response, pathname);
    } else {
      sendJson(response, 405, { error: "Método não permitido." });
    }
  } catch (error) {
    if (error instanceof StorageConflictError) {
      sendJson(response, 409, { error: "Outro pedido salvou alterações ao mesmo tempo. Tente novamente." });
      return;
    }
    if (error instanceof StorageUnavailableError) {
      console.error("PostgreSQL: armazenamento indisponível", error.code || "sem código");
      sendJson(response, 503, { error: "O armazenamento está temporariamente indisponível. Tente novamente." });
      return;
    }
    const status = error.message === "BODY_TOO_LARGE" ? 413 : 400;
    sendJson(response, status, {
      error: status === 413 ? "A imagem ou requisição é muito grande." : "Não foi possível processar a solicitação.",
    });
  }
});

server.on("listening", () => {
  if (!postgresStorage) return;
  void drainNotifications();
  notificationTimer = setInterval(drainNotifications, 5000);
  notificationTimer.unref();
});
server.on("close", () => clearInterval(notificationTimer));

if (require.main === module) {
  const ready = postgresStorage ? readStore({ strict: true }) : Promise.resolve();
  ready.then(() => {
    server.listen(port, host, () => {
      console.log(`Minha Oficina disponível em http://${host}:${port}`);
    });
  }).catch((error) => {
    console.error("Não foi possível iniciar o armazenamento PostgreSQL", error.code || "sem código");
    process.exit(1);
  });
}

module.exports = {
  server,
  createEmptyStore,
  hashPassword,
  passwordMatches,
};
