const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "minha-oficina-test-"));
process.env.DATA_FILE = path.join(testDirectory, "store.json");
process.env.MEDIA_DIR = path.join(testDirectory, "media");
process.env.DEV_SEED_KEY = "test-seed-key";
process.env.DEV_SEED_ENABLED = "true";
process.env.NODE_ENV = "test";

const { server } = require("../server");

function startServer() {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server.address().port));
  });
}

function stopServer() {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function request(baseUrl, pathname, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.cookie) headers.Cookie = options.cookie;
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: options.method || "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : await response.text();
  return { response, body, cookie: response.headers.get("set-cookie")?.split(";")[0] || "" };
}

async function login(baseUrl, email, password) {
  const result = await request(baseUrl, "/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(result.response.status, 200, JSON.stringify(result.body));
  assert.ok(result.cookie.startsWith("session="));
  return result;
}

test("fluxos críticos da oficina", async (context) => {
  const port = await startServer();
  const baseUrl = `http://127.0.0.1:${port}`;

  context.after(async () => {
    await stopServer();
    fs.rmSync(testDirectory, { recursive: true, force: true });
  });

  await context.test("documentos públicos e cabeçalhos de segurança estão disponíveis", async () => {
    const home = await request(baseUrl, "/");
    const terms = await request(baseUrl, "/termos");
    const privacy = await request(baseUrl, "/privacidade");
    assert.equal(home.response.status, 200);
    assert.equal(terms.response.status, 200);
    assert.equal(privacy.response.status, 200);
    assert.match(home.body, /Teste grátis por 7 dias/);
    assert.match(home.body, /armazenados por 60 dias/);
    assert.match(home.body, /data-organization-logo/);
    assert.match(terms.body, /Termos de Uso/);
    assert.match(privacy.body, /Política de Privacidade/);
    assert.match(terms.body, /Wanderson da Silva Moreira/);
    assert.match(terms.body, /063\.805\.741-82/);
    assert.match(privacy.body, /Bahia, CEP 47850-043/);
    assert.equal(terms.response.headers.get("x-frame-options"), "DENY");
    assert.match(terms.response.headers.get("permissions-policy") || "", /geolocation=\(self\)/);
  });

  await context.test("a rota de teste exige a chave correta", async () => {
    const denied = await request(baseUrl, "/api/dev/seed?key=incorreta");
    assert.equal(denied.response.status, 403);

    const seeded = await request(baseUrl, "/api/dev/seed", {
      method: "POST",
      headers: { "x-seed-key": "test-seed-key" },
      body: { reset: true },
    });
    assert.equal(seeded.response.status, 200);
    assert.equal(seeded.body.ok, true);
    assert.equal(seeded.body.credentials.mechanics.length, 3);
  });

  const managerLogin = await login(baseUrl, "gestor@minhaoficina.teste", "12345678");
  let managerCookie = managerLogin.cookie;
  let ownerCookie = "";
  let organizationId = "";
  let mechanicId = "";

  await context.test("painel da TV recebe a identidade pública da oficina", async () => {
    const panelPath = "/api/tv?org=oficina-teste";
    const panel = await request(baseUrl, panelPath);
    assert.equal(panel.response.status, 200);
    assert.equal(panel.body.organization.name, "Oficina Teste");
    assert.equal(panel.body.organization.logo, "");

    const saved = fs.readFileSync(process.env.DATA_FILE, "utf8");
    const store = JSON.parse(saved);
    const organization = store.organizations.find((item) => item.slug === "oficina-teste");
    const updatePanel = async (image, mechanic) => {
      organization.logo = image;
      organization.tv = { mechanic };
      fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(store));
      return (await request(baseUrl, panelPath)).body;
    };
    try {
      const first = await updatePanel("data:image/png;base64,AA==", "Primeiro");
      const logoUrl = first.organization.logo;
      assert.match(logoUrl, /^\/api\/tv\/logo\?org=oficina-teste&v=[a-f0-9]{64}$/);
      const image = await fetch(baseUrl + logoUrl);
      assert.equal(image.status, 200);
      assert.equal(image.headers.get("content-type"), "image/png");
      assert.match(image.headers.get("cache-control"), /public.*immutable/);
      assert.deepEqual(Buffer.from(await image.arrayBuffer()), Buffer.from([0]));
      const cached = await fetch(baseUrl + logoUrl, { headers: { "If-None-Match": image.headers.get("etag") } });
      assert.equal(cached.status, 304);

      const unchangedLogo = await updatePanel("data:image/png;base64,AA==", "Segundo");
      assert.equal(unchangedLogo.organization.logo, logoUrl);
      assert.equal(unchangedLogo.tv.mechanic, "Segundo");

      const changed = await updatePanel("data:image/png;base64,AQ==", "Segundo");
      assert.notEqual(changed.organization.logo, logoUrl);
      assert.equal((await fetch(baseUrl + logoUrl)).status, 404);
      const newImage = await fetch(baseUrl + changed.organization.logo);
      assert.equal(newImage.status, 200);
      assert.deepEqual(Buffer.from(await newImage.arrayBuffer()), Buffer.from([1]));

      const removed = await updatePanel("", "Segundo");
      assert.equal(removed.organization.logo, "");
      assert.equal((await fetch(baseUrl + changed.organization.logo)).status, 404);
    } finally {
      fs.writeFileSync(process.env.DATA_FILE, saved);
    }
  });

  await context.test("dono visualiza clientes e exporta a plataforma completa", async () => {
    const beforeOwnerLogin = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    beforeOwnerLogin.accessLog.push({
      id: "old-access-log",
      userId: "old-user",
      organizationId: "",
      ipAddress: "127.0.0.1",
      accessedAt: "2020-01-01T00:00:00.000Z",
    });
    beforeOwnerLogin.registrationInvites.push({
      id: "old-invite",
      token: "old-token",
      status: "open",
      createdAt: "2020-01-01T00:00:00.000Z",
      submission: null,
    });
    beforeOwnerLogin.registrationInvites.push({
      id: "approved-invite",
      token: "used-token",
      status: "approved",
      createdAt: "2020-01-01T00:00:00.000Z",
      submission: { passwordData: { salt: "secret", hash: "secret" } },
    });
    fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(beforeOwnerLogin, null, 2));
    const ownerLogin = await login(baseUrl, "dono@minhaoficina.teste", "12345678");
    ownerCookie = ownerLogin.cookie;
    const team = await request(baseUrl, "/api/team", { cookie: ownerLogin.cookie });
    assert.equal(team.response.status, 200);
    const manager = team.body.users.find((user) => user.email === "gestor@minhaoficina.teste");
    assert.ok(manager);
    organizationId = manager.organizationId;

    const backup = await request(baseUrl, "/api/backup/export", { cookie: ownerLogin.cookie });
    assert.equal(backup.response.status, 200);
    assert.equal(backup.body.metadata.scope, "platform");
    assert.equal(backup.body.metadata.excludesAuthenticationSecrets, true);
    assert.doesNotMatch(JSON.stringify(backup.body), /passwordHash|passwordSalt|privateKey|p256dh/);
    assert.equal(backup.body.data.accessLog, undefined);
    assert.ok(backup.body.data.auditLog.some((entry) => entry.action === "data.exported"));
    const storedData = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    assert.ok(storedData.accessLog.some((entry) => entry.userId && entry.ipAddress && entry.accessedAt));
    assert.ok(!storedData.accessLog.some((entry) => entry.id === "old-access-log"));
    assert.equal(storedData.registrationInvites.find((invite) => invite.id === "old-invite").status, "expired");
    assert.equal(storedData.registrationInvites.find((invite) => invite.id === "approved-invite").submission, null);

    const organizationExport = await request(baseUrl, `/api/organizations/${organizationId}/export`, {
      cookie: ownerLogin.cookie,
    });
    assert.equal(organizationExport.response.status, 200);
    assert.equal(organizationExport.body.metadata.scope, "organization");
    assert.equal(organizationExport.body.data.organizations.length, 1);
    assert.doesNotMatch(JSON.stringify(organizationExport.body), /passwordHash|passwordSalt|privateKey|p256dh/);
  });

  await context.test("teste vencido bloqueia acesso e pode ser convertido para plano anual", async () => {
    const store = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    const organization = store.organizations.find((item) => item.id === organizationId);
    organization.subscription = {
      plan: "trial",
      status: "active",
      expiresAt: new Date(Date.now() - 60000).toISOString(),
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(store, null, 2));

    const openSessionDenied = await request(baseUrl, "/api/auth/me", { cookie: managerCookie });
    assert.equal(openSessionDenied.response.status, 403);
    assert.equal(openSessionDenied.body.code, "expired");

    const denied = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "gestor@minhaoficina.teste", password: "12345678" },
    });
    assert.equal(denied.response.status, 403);
    assert.equal(denied.body.code, "expired");
    assert.match(denied.body.error, /período de teste terminou/i);

    const team = await request(baseUrl, "/api/team", { cookie: ownerCookie });
    const expiredManager = team.body.users.find((user) => user.organizationId === organizationId);
    assert.equal(expiredManager.organizationSubscription.status, "expired");
    assert.ok(expiredManager.organizationSubscription.retentionUntil);

    const earlyDelete = await request(baseUrl, `/api/organizations/${organizationId}`, {
      method: "DELETE",
      cookie: ownerCookie,
      body: { confirmation: organization.name },
    });
    assert.equal(earlyDelete.response.status, 409);

    const activated = await request(baseUrl, `/api/organizations/${organizationId}/subscription`, {
      method: "POST",
      cookie: ownerCookie,
      body: { action: "activate", plan: "annual" },
    });
    assert.equal(activated.response.status, 200);
    const activeManager = activated.body.users.find((user) => user.organizationId === organizationId);
    assert.equal(activeManager.organizationSubscription.status, "active");
    assert.equal(activeManager.organizationSubscription.plan, "annual");
    assert.equal(activeManager.organizationSubscription.retentionUntil, undefined);

    managerCookie = (await login(baseUrl, "gestor@minhaoficina.teste", "12345678")).cookie;
  });

  await context.test("gestor enxerga apenas sua equipe e configura a oficina", async () => {
    const team = await request(baseUrl, "/api/team", { cookie: managerCookie });
    assert.equal(team.response.status, 200);
    assert.equal(team.body.users.length, 3);
    mechanicId = team.body.users.find((user) => user.email === "wanderson@mecanico.teste").id;
    const originalManager = (await request(baseUrl, "/api/auth/me", { cookie: managerCookie })).body.user;

    const profile = await request(baseUrl, "/api/profile", {
      method: "PUT",
      cookie: managerCookie,
      body: {
        name: "Gestor Oficina Teste",
        shop: "Oficina Teste",
        specialty: "Gestão",
        phone: "75999999999",
        workshopLatitude: "-12,2664",
        workshopLongitude: "-38.9663",
        organizationLogo: "data:image/png;base64,AA==",
      },
    });
    assert.equal(profile.response.status, 200);
    assert.equal(profile.body.user.name, originalManager.name);
    assert.equal(profile.body.user.organizationName, originalManager.organizationName);
    assert.deepEqual(profile.body.user.profile, originalManager.profile);
    assert.equal(profile.body.user.organizationLocation.radiusMeters, 150);
    assert.equal(profile.body.user.organizationLocation.latitude, -12.2664);
    assert.equal(profile.body.user.organizationLocation.longitude, -38.9663);
    assert.equal(profile.body.user.organizationLogo, "data:image/png;base64,AA==");
    assert.match((await request(baseUrl, "/api/tv?org=oficina-teste")).body.organization.logo, /^\/api\/tv\/logo\?/);

    const profileFields = { name: "Gestor Oficina Teste", shop: "Oficina Teste", specialty: "Gestão", phone: "75999999999" };
    const saveProfile = (body) => request(baseUrl, "/api/profile", { method: "PUT", cookie: managerCookie, body });
    assert.equal((await saveProfile({ ...profileFields, organizationLogo: "" })).response.status, 400);
    assert.equal((await saveProfile(profileFields)).body.user.organizationLogo, profile.body.user.organizationLogo);
    const removed = await saveProfile({ ...profileFields, organizationLogo: null });
    assert.equal(removed.response.status, 200);
    assert.equal(removed.body.user.organizationLogo, "");
    assert.deepEqual(removed.body.user.organizationLocation, profile.body.user.organizationLocation);
    assert.equal((await request(baseUrl, "/api/tv?org=oficina-teste")).body.organization.logo, "");

    for (const location of [
      { workshopLatitude: "91", workshopLongitude: "0" },
      { workshopLatitude: "0", workshopLongitude: "181" },
      { workshopLatitude: "0", workshopLongitude: "" },
    ]) {
      const invalid = await request(baseUrl, "/api/profile", {
        method: "PUT",
        cookie: managerCookie,
        body: location,
      });
      assert.equal(invalid.response.status, 400);
    }
  });

  const mechanicLogin = await login(baseUrl, "wanderson@mecanico.teste", "12345678");
  const mechanicCookie = mechanicLogin.cookie;

  let cashierCookie = "";
  let counterCookie = "";
  let customerId = "";
  await context.test("balcão cadastra e consulta clientes com isolamento por oficina", async () => {
    const createdUser = await request(baseUrl, "/api/team", { method: "POST", cookie: managerCookie, body: { name: "Pessoa Balcão", email: "balcao@oficina.teste", password: "senha1234", role: "counter" } });
    assert.equal(createdUser.response.status, 201);
    const counter = await login(baseUrl, "balcao@oficina.teste", "senha1234");
    assert.equal(counter.body.user.role, "counter");
    counterCookie = counter.cookie;
    const warehouseCreated = await request(baseUrl, "/api/team", { method: "POST", cookie: managerCookie, body: { name: "Almoxarifado Teste", email: "estoque@oficina.teste", password: "senha1234", role: "warehouse" } });
    assert.equal(warehouseCreated.response.status, 201);
    const warehouse = await login(baseUrl, "estoque@oficina.teste", "senha1234");
    assert.equal(warehouse.body.user.role, "warehouse");
    assert.equal((await request(baseUrl, "/api/cashier", { cookie: warehouse.cookie })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/team", { cookie: warehouse.cookie })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/customers/lookup", { method: "POST", cookie: warehouse.cookie, body: { cpf: "52998224725" } })).response.status, 403);
    const cashierCreated = await request(baseUrl, "/api/team", { method: "POST", cookie: managerCookie, body: { name: "Pessoa Caixa", email: "caixa@oficina.teste", password: "senha1234", role: "cashier" } });
    assert.equal(cashierCreated.response.status, 201);
    const cashier = await login(baseUrl, "caixa@oficina.teste", "senha1234");
    assert.equal(cashier.body.user.role, "cashier"); cashierCookie = cashier.cookie;
    const customer = { name: "Cliente Teste", cpf: "529.982.247-25", phone: "75999999999" };
    const create = (body, cookie = counter.cookie) => request(baseUrl, "/api/customers", { method: "POST", cookie, body });
    const lookup = (cpf, cookie = counter.cookie) => request(baseUrl, "/api/customers/lookup", { method: "POST", cookie, body: { cpf } });
    assert.equal((await create({ ...customer, cpf: "11111111111" })).response.status, 400);
    assert.equal((await create(customer, mechanicCookie)).response.status, 403);
    const saved = await create(customer);
    assert.equal(saved.response.status, 201);
    customerId = saved.body.customer.id;
    assert.equal((await create(customer)).response.status, 409);
    assert.equal((await lookup("52998224725")).body.customer.id, saved.body.customer.id);
    assert.equal((await lookup(customer.cpf, mechanicCookie)).response.status, 403);
    assert.equal((await lookup("11111111111")).response.status, 400);
    assert.equal((await request(baseUrl, "/api/team", { cookie: counter.cookie })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/profile", { method: "PUT", cookie: counter.cookie, body: { workshopLatitude: "0", workshopLongitude: "0" } })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/tv", { method: "PUT", cookie: counter.cookie, body: {} })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/tools", { method: "POST", cookie: counter.cookie, body: {} })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/services", { cookie: counter.cookie })).response.status, 200);
    const store = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    store.customers.push({ id: "outro-cliente", organizationId: "outra-oficina", cpf: "11144477735", name: "Outra Pessoa", phone: "75999999999" });
    fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(store));
    assert.equal((await lookup("11144477735")).body.customer, null);
    const backup = await request(baseUrl, "/api/backup/export", { cookie: managerCookie });
    assert.ok(backup.body.data.customers.some((item) => item.id === saved.body.customer.id));
    assert.ok(!backup.body.data.customers.some((item) => item.id === "outro-cliente"));
  });

  await context.test("mecânico não acessa gestão e entra na fila pela localização", async () => {
    const forbidden = await request(baseUrl, "/api/team", { cookie: mechanicCookie });
    assert.equal(forbidden.response.status, 403);
    const logoUpdate = await request(baseUrl, "/api/profile", {
      method: "PUT",
      cookie: mechanicCookie,
      body: { organizationLogo: null },
    });
    assert.equal(logoUpdate.response.status, 403);

    const attendance = await request(baseUrl, "/api/attendance/check-in", {
      method: "POST",
      cookie: mechanicCookie,
      body: { latitude: -12.2664, longitude: -38.9663 },
    });
    assert.equal(attendance.response.status, 200);
    assert.equal(attendance.body.mine.userId, mechanicId);
  });

  await context.test("mecânico rejeita com apenas o motivo e volta à fila", async () => {
    const dispatched = await request(baseUrl, "/api/services", {
      method: "POST",
      cookie: managerCookie,
      body: { mechanicId, title: "Serviço para rejeitar" },
    });
    assert.equal(dispatched.response.status, 201);
    const id = dispatched.body.active.find((service) => service.mechanicId === mechanicId).id;
    const missingReason = await request(baseUrl, `/api/services/${id}/reject`, {
      method: "POST",
      cookie: mechanicCookie,
      body: {},
    });
    assert.equal(missingReason.response.status, 400);
    const rejectionReason = "Serviço fora da minha especialidade.";
    const rejected = await request(baseUrl, `/api/services/${id}/reject`, {
      method: "POST",
      cookie: mechanicCookie,
      body: { rejectionReason },
    });
    assert.equal(rejected.response.status, 200);
    const service = rejected.body.history.find((item) => item.id === id);
    assert.equal(service.status, "rejected");
    assert.equal(service.rejectionReason, rejectionReason);
  });

  await context.test("balcão vincula cliente e despacha pela fila", async () => {
    const dispatch = (id) => request(baseUrl, "/api/services", { method: "POST", cookie: counterCookie, body: { mechanicId, title: "Verificar freios", customerId: id } });
    assert.equal((await dispatch("outro-cliente")).response.status, 400);
    const result = await dispatch(customerId);
    assert.equal(result.response.status, 201);
    const service = result.body.active.find((item) => item.title === "Verificar freios");
    assert.equal(service.customerName, "Cliente Teste");
    const rejected = await request(baseUrl, `/api/services/${service.id}/reject`, { method: "POST", cookie: mechanicCookie, body: { rejectionReason: "Outro atendimento" } });
    assert.equal(rejected.response.status, 200);
  });

  let serviceId = "";
  await context.test("gestor despacha e mecânico aceita o serviço", async () => {
    const invalidPlate = await request(baseUrl, "/api/services", {
      method: "POST", cookie: managerCookie,
      body: { mechanicId, title: "Diagnóstico eletrônico", plate: "ABC" },
    });
    assert.equal(invalidPlate.response.status, 400);
    const dispatched = await request(baseUrl, "/api/services", {
      method: "POST",
      cookie: managerCookie,
      body: { mechanicId, customerId, quotedAmount: "120,50", paymentSuggestion: "pix", title: "Diagnóstico eletrônico", notes: "Verificar luz da injeção", plate: "abc-1234" },
    });
    assert.equal(dispatched.response.status, 201, JSON.stringify(dispatched.body));
    serviceId = dispatched.body.active[0].id;
    assert.equal(dispatched.body.active[0].plate, "ABC1234");
    const mechanicView = await request(baseUrl, "/api/services", { cookie: mechanicCookie });
    assert.equal(mechanicView.body.mine.find((item) => item.id === serviceId).plate, "ABC1234");

    const incomplete = await request(baseUrl, `/api/services/${serviceId}/accept`, {
      method: "POST",
      cookie: mechanicCookie,
      body: { dashboardPhoto: "data:image/png;base64,AA==" },
    });
    assert.equal(incomplete.response.status, 400);

    const accepted = await request(baseUrl, `/api/services/${serviceId}/accept`, {
      method: "POST",
      cookie: mechanicCookie,
      body: {
        plate: "ABC1D23",
        mileage: "125000",
        vehicleOwnerName: "  Maria de Teste  ",
        dashboardPhoto: "data:image/png;base64,AA==",
        vehicle: { brand: "Fiat", model: "Uno", year: "2020", color: "Prata" },
      },
    });
    assert.equal(accepted.response.status, 200, JSON.stringify(accepted.body));
    assert.equal(accepted.body.mine[0].status, "running");
    assert.equal(accepted.body.mine[0].acceptance.plate, "ABC1D23");
    assert.equal(accepted.body.mine[0].acceptance.vehicleOwnerName, "Maria de Teste");
    assert.equal(accepted.body.mine[0].vehicle.vehicleOwnerName, undefined);
  });

  await context.test("responsável pelo despacho aprova e notifica o mecânico", async (approvalTest) => {
    const push = approvalTest.mock.method(require("web-push"), "sendNotification", async () => {});
    const endpoint = "https://push.example.com/mechanic";
    const subscribed = await request(baseUrl, "/api/push/subscribe", {
      method: "POST",
      cookie: mechanicCookie,
      body: { endpoint, keys: { p256dh: "public-key", auth: "test-auth" } },
    });
    assert.equal(subscribed.response.status, 200);

    const serviceAction = (action, cookie) => request(baseUrl, `/api/services/${serviceId}/${action}`, {
      method: "POST",
      cookie,
    });
    const paused = await serviceAction("pause-approval", mechanicCookie);
    assert.equal(paused.response.status, 200);
    assert.equal(paused.body.mine[0].status, "approval_paused");
    assert.equal((await serviceAction("resume", mechanicCookie)).response.status, 403);
    assert.equal((await serviceAction("approve", mechanicCookie)).response.status, 403);

    const approved = await serviceAction("approve", managerCookie);
    assert.equal(approved.response.status, 200);
    assert.equal(approved.body.notificationSent, true);
    const service = approved.body.active.find((item) => item.id === serviceId);
    assert.equal(service.status, "approval_granted");
    assert.equal(service.timeLog.approvedAt, service.approvedAt);
    assert.ok(service.approvedAt);
    assert.equal(push.mock.calls.length, 1);
    const [subscription, message] = push.mock.calls[0].arguments;
    assert.equal(subscription.endpoint, endpoint);
    assert.deepEqual(JSON.parse(message), {
      title: "Serviço aprovado pelo cliente",
      body: "Diagnóstico eletrônico. Abra o Minha Oficina para retomar.",
      url: "/",
      serviceId,
      sound: "approved",
      approvedAt: service.approvedAt,
      alert: true,
      recipientId: mechanicId,
    });
    assert.equal((await serviceAction("approve", managerCookie)).response.status, 409);
    assert.equal(push.mock.calls.length, 1);
    const resumed = await serviceAction("resume", mechanicCookie);
    assert.equal(resumed.response.status, 200);
    assert.equal(resumed.body.mine[0].status, "running");
  });

  await context.test("o aviso Android fica vinculado à sessão do mecânico", async (pushTest) => {
    const androidPush = require("../android-push");
    const previousConfiguration = androidPush.enabled;
    androidPush.enabled = true;
    pushTest.after(() => { androidPush.enabled = previousConfiguration; });
    const delivery = pushTest.mock.method(androidPush, "send", async () => "sent");
    pushTest.mock.method(require("web-push"), "sendNotification", async () => { throw new Error("indisponível"); });
    const androidCookie = (await login(baseUrl, "wanderson@mecanico.teste", "12345678")).cookie;
    const subscribe = (cookie, token) => request(baseUrl, "/api/push/android/subscribe", {
      method: "POST",
      cookie,
      body: { token },
    });
    const registrationToken = "firebase_registration_token_for_test";
    assert.equal((await subscribe(managerCookie, registrationToken)).response.status, 403);
    assert.equal((await subscribe(androidCookie, "invalido")).response.status, 400);
    assert.equal((await subscribe(androidCookie, registrationToken)).response.status, 200);
    const backup = await request(baseUrl, "/api/backup/export", { cookie: ownerCookie });
    assert.ok(!JSON.stringify(backup.body).includes(registrationToken));

    const serviceAction = (action, cookie) => request(baseUrl, `/api/services/${serviceId}/${action}`, { method: "POST", cookie });
    assert.equal((await serviceAction("pause-approval", mechanicCookie)).response.status, 200);
    const approved = await serviceAction("approve", managerCookie);
    assert.equal(approved.response.status, 200);
    assert.equal(approved.body.notificationSent, true);
    assert.equal(delivery.mock.calls.length, 1);
    const [target, payload] = delivery.mock.calls[0].arguments;
    assert.equal(target, registrationToken);
    assert.equal(payload.sound, "approved");
    assert.equal(payload.serviceId, serviceId);

    assert.equal((await request(baseUrl, "/api/push/android/unsubscribe", { method: "POST", cookie: managerCookie })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/push/android/unsubscribe", { method: "POST", cookie: androidCookie })).response.status, 200);
    assert.equal((await serviceAction("resume", mechanicCookie)).response.status, 200);
    assert.equal((await serviceAction("pause-approval", mechanicCookie)).response.status, 200);
    assert.equal((await serviceAction("approve", managerCookie)).body.notificationSent, false);
    assert.equal(delivery.mock.calls.length, 1);
    assert.equal((await subscribe(androidCookie, registrationToken)).response.status, 200);

    assert.equal((await request(baseUrl, "/api/auth/logout", { method: "POST", cookie: androidCookie })).response.status, 200);
    assert.equal((await serviceAction("resume", mechanicCookie)).response.status, 200);
    assert.equal((await serviceAction("pause-approval", mechanicCookie)).response.status, 200);
    assert.equal((await serviceAction("approve", managerCookie)).body.notificationSent, false);
    assert.equal(delivery.mock.calls.length, 1);
    assert.equal((await serviceAction("resume", mechanicCookie)).response.status, 200);
  });

  await context.test("usuário troca a própria senha", async () => {
    const wrong = await request(baseUrl, "/api/auth/change-password", {
      method: "POST",
      cookie: mechanicCookie,
      body: { currentPassword: "errada", newPassword: "nova-senha-123" },
    });
    assert.equal(wrong.response.status, 401);

    const changed = await request(baseUrl, "/api/auth/change-password", {
      method: "POST",
      cookie: mechanicCookie,
      body: { currentPassword: "12345678", newPassword: "nova-senha-123" },
    });
    assert.equal(changed.response.status, 200);

    const oldLogin = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "wanderson@mecanico.teste", password: "12345678" },
    });
    assert.equal(oldLogin.response.status, 401);
    await login(baseUrl, "wanderson@mecanico.teste", "nova-senha-123");
  });

  await context.test("gestor exporta uma cópia limitada à própria oficina", async () => {
    const backup = await request(baseUrl, "/api/backup/export", { cookie: managerCookie });
    assert.equal(backup.response.status, 200);
    assert.match(backup.response.headers.get("content-disposition") || "", /attachment/);
    assert.equal(backup.body.metadata.scope, "organization");
    assert.equal(backup.body.metadata.excludesAuthenticationSecrets, true);
    assert.equal(backup.body.data.organizations.length, 1);
    assert.ok(backup.body.data.services.some((service) => service.id === serviceId));
    assert.doesNotMatch(JSON.stringify(backup.body), /passwordHash|passwordSalt|privateKey|p256dh/);
  });

  await context.test("mecânico da oficina registra o valor e consulta os próprios serviços vendidos", async () => {
    const finish = (chargedAmount) => request(baseUrl, `/api/services/${serviceId}/finish`, {
      method: "POST", cookie: mechanicCookie, body: { chargedAmount },
    });
    assert.deepEqual((await request(baseUrl, "/api/cashier", { cookie: cashierCookie })).body.pending, []);
    assert.equal((await finish("-1,00")).response.status, 400);
    const finished = await finish("120,50");
    assert.equal(finished.response.status, 200);
    const order = finished.body.history.find((service) => service.id === serviceId);
    assert.equal(order.chargedAmountCents, 12050);
    const cashQueue = await request(baseUrl, "/api/cashier", { cookie: cashierCookie });
    assert.equal(cashQueue.response.status, 200);
    assert.equal(cashQueue.body.pending.length, 1);
    assert.equal(cashQueue.body.pending[0].customerName, "Cliente Teste");
    assert.equal(cashQueue.body.pending[0].paymentSuggestion, "pix");
    assert.equal(cashQueue.body.pending[0].chargedAmountCents, 12050);
    assert.equal((await request(baseUrl, "/api/cashier", { cookie: counterCookie })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/services", { cookie: cashierCookie })).response.status, 403);
    const pdf = await fetch(`${baseUrl}/api/services/${serviceId}/pdf?view=1`, { headers: { Cookie: cashierCookie } });
    assert.equal(pdf.status, 200); assert.match(pdf.headers.get("content-type"), /application\/pdf/); assert.match(pdf.headers.get("content-disposition"), /^inline/);
    const pay = (cookie, method) => request(baseUrl, `/api/services/${serviceId}/checkout`, { method: "POST", cookie, body: { method } });
    assert.equal((await pay(counterCookie, "pix")).response.status, 403);
    assert.equal((await pay(cashierCookie, "a_combinar")).response.status, 400);
    const attempts = await Promise.all([pay(cashierCookie, "debito"), pay(cashierCookie, "debito")]);
    assert.deepEqual(attempts.map((result) => result.response.status).sort(), [200, 409]);
    const paid = attempts.find((result) => result.response.status === 200);
    assert.equal(paid.body.payment.method, "debito");
    assert.equal(paid.body.payment.amountCents, 12050);
    assert.equal((await pay(cashierCookie, "pix")).response.status, 409);
    const afterPayment = await request(baseUrl, "/api/cashier", { cookie: cashierCookie });
    assert.equal(afterPayment.body.pending.length, 0);
    assert.equal(afterPayment.body.recent[0].id, serviceId);

    const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date(order.finishedAt));
    const route = `/api/services/sales?from=${date}&to=${date}`;
    const report = await request(baseUrl, route, { cookie: mechanicCookie });
    assert.equal(report.body.totalCents, 12050);
    assert.deepEqual(report.body.services.map((service) => service.id), [serviceId]);
    assert.equal((await request(baseUrl, route, { cookie: managerCookie })).response.status, 403);
    const colleague = await login(baseUrl, "henrique@mecanico.teste", "12345678");
    assert.equal((await request(baseUrl, route, { cookie: colleague.cookie })).body.totalCents, 0);
    const searchTerm = encodeURIComponent(order.plate);
    const history = await request(baseUrl, `/api/services/records?q=${searchTerm}`, { cookie: mechanicCookie });
    assert.deepEqual(history.body.services.map((service) => service.id), [serviceId]);
    const colleagueHistory = await request(baseUrl, `/api/services/records?q=${searchTerm}`, { cookie: colleague.cookie });
    assert.deepEqual(colleagueHistory.body.services, []);
    const managementPath = `/api/management/services?from=${date}&to=${date}`;
    const management = await request(baseUrl, managementPath, { cookie: managerCookie });
    assert.equal(management.response.status, 200);
    assert.equal(management.body.count, 1);
    assert.equal(management.body.totalCents, 12050);
    assert.equal(management.body.mechanics[0].count, 1);
    assert.equal(management.body.services[0].id, serviceId);
    assert.equal((await request(baseUrl, managementPath, { cookie: counterCookie })).response.status, 403);
    assert.equal((await request(baseUrl, managementPath, { cookie: mechanicCookie })).response.status, 403);
    assert.equal((await request(baseUrl, "/api/management/services?from=2026-02-30&to=2026-03-01", { cookie: managerCookie })).response.status, 400);
    const shopServices = await request(baseUrl, "/api/services", { cookie: managerCookie });
    assert.equal(shopServices.body.all.find((service) => service.id === serviceId).chargedAmountCents, undefined);
  });

  await context.test("mecânicos autônomos entram no plano grátis e têm ordens isoladas", async (autonomousTest) => {
    const route = "/api/mechanical-tom/applications";
    const password = "senha-autonomo-teste";
    const signup = (email, termsAccepted = true) => request(baseUrl, route, {
      method: "POST",
      body: { name: "Mecânico Autônomo", email, password, termsAccepted, autonomousPlan: "premium" },
    });
    const emails = ["autonomo1@example.com", "autonomo2@example.com"];
    assert.equal((await signup(emails[0], false)).response.status, 400);
    const first = await signup(emails[0]);
    const second = await signup(emails[1]);
    for (const signupResult of [first, second]) {
      assert.equal(signupResult.response.status, 201);
      assert.equal(signupResult.body.user.autonomousPlan, "free");
      assert.match(signupResult.cookie, /^session=/);
    }
    assert.equal((await signup(emails[0])).response.status, 409);
    assert.equal((await request(baseUrl, route, { cookie: managerCookie })).response.status, 403);
    const list = await request(baseUrl, route, { cookie: ownerCookie });
    assert.deepEqual(list.body.applications, []);
    const legacyStore = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    const legacyEmail = "autonomo-pendente@example.com";
    legacyStore.autonomousApplications.push({
      id: "solicitacao-antiga", name: "Mecânico Pendente", email: legacyEmail,
      passwordData: require("../server").hashPassword(password),
      submittedAt: "2026-09-01T12:00:00Z", termsVersion: "2026-09-16.1",
    });
    fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(legacyStore));
    assert.equal((await request(baseUrl, "/api/auth/login", {
      method: "POST", body: { email: legacyEmail, password: "senha-errada" },
    })).response.status, 401);
    const legacy = await login(baseUrl, legacyEmail, password);
    assert.equal(legacy.body.user.autonomousPlan, "free");
    assert.deepEqual((await request(baseUrl, route, { cookie: ownerCookie })).body.applications, []);
    const adminRoute = "/api/mechanical-tom/users";
    const readAccounts = (cookie) => request(baseUrl, adminRoute, { cookie });
    const editAccount = (id, changes, cookie = ownerCookie) => request(baseUrl, `${adminRoute}/${id}`, {
      method: "PATCH", cookie, body: changes,
    });
    assert.equal((await readAccounts(managerCookie)).response.status, 403);
    assert.equal((await readAccounts(first.cookie)).response.status, 403);
    assert.deepEqual((await readAccounts(ownerCookie)).body.users.map(({ email }) => email), [...emails, legacyEmail]);
    assert.equal((await editAccount(legacy.body.user.id, { plan: "premium" }, managerCookie)).response.status, 403);
    assert.equal((await editAccount(legacy.body.user.id, { plan: "invalid" })).response.status, 400);
    assert.equal((await editAccount(legacy.body.user.id, { active: false })).body.users.at(-1).active, false);
    assert.equal((await request(baseUrl, "/api/auth/me", { cookie: legacy.cookie })).response.status, 401);
    assert.equal((await request(baseUrl, "/api/auth/login", { method: "POST", body: { email: legacyEmail, password } })).response.status, 403);
    assert.equal((await editAccount(legacy.body.user.id, { active: true })).body.users.at(-1).active, true);
    await login(baseUrl, legacyEmail, password);
    assert.equal(first.body.user.role, "autonomous");
    assert.equal(first.body.user.organizationId, "");
    const sponsorRoute = "/api/mechanical-tom/sponsor";
    const readSponsor = (cookie) => request(baseUrl, sponsorRoute, { cookie });
    const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6X8lz8AAAAASUVORK5CYII=", "base64");
    const uploadSponsor = (cookie) => fetch(`${baseUrl}${sponsorRoute}?name=Parceiro+Teste`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "image/png" },
      body: image,
    });
    assert.equal((await readSponsor(first.cookie)).body.sponsor, null);
    assert.equal((await readSponsor(managerCookie)).response.status, 403);
    assert.equal((await uploadSponsor(first.cookie)).status, 403);
    const uploadedSponsor = await uploadSponsor(ownerCookie);
    assert.equal(uploadedSponsor.status, 200);
    const { sponsor } = await uploadedSponsor.json();
    assert.equal(sponsor.name, "Parceiro Teste");
    const servedMedia = await fetch(`${baseUrl}${sponsor.url}`);
    assert.equal(servedMedia.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await servedMedia.arrayBuffer()), image);
    assert.deepEqual((await readSponsor(first.cookie)).body.sponsor, sponsor);
    const promoted = await editAccount(first.body.user.id, { plan: "premium" });
    assert.equal(promoted.body.users.find((user) => user.id === first.body.user.id).plan, "premium");
    assert.equal((await readSponsor(first.cookie)).body.sponsor, null);
    assert.equal((await request(baseUrl, "/api/auth/me", { cookie: first.cookie })).body.user.autonomousPlan, "premium");
    assert.equal((await editAccount(first.body.user.id, { plan: "free" })).response.status, 200);
    assert.deepEqual((await readSponsor(first.cookie)).body.sponsor, sponsor);
    const setSponsorVisibility = (visible) => request(baseUrl, sponsorRoute, {
      method: "PATCH", cookie: ownerCookie, body: { visible },
    });
    assert.equal((await setSponsorVisibility(false)).body.sponsor.visible, false);
    assert.equal((await readSponsor(first.cookie)).body.sponsor, null);
    assert.equal((await setSponsorVisibility(true)).body.sponsor.visible, true);
    assert.deepEqual((await readSponsor(first.cookie)).body.sponsor, sponsor);
    const videoBytes = Buffer.from("0123456789");
    const uploadedVideo = await fetch(`${baseUrl}${sponsorRoute}?name=Parceiro+Teste`, {
      method: "POST",
      headers: { Cookie: ownerCookie, "Content-Type": "video/mp4" },
      body: videoBytes,
    });
    assert.equal(uploadedVideo.status, 200);
    const { sponsor: videoSponsor } = await uploadedVideo.json();
    const videoUrl = `${baseUrl}${videoSponsor.url}`;
    const initialBytes = await fetch(videoUrl, { headers: { Range: "bytes=0-1" } });
    assert.equal(initialBytes.status, 206);
    assert.equal(initialBytes.headers.get("content-range"), "bytes 0-1/10");
    assert.equal(initialBytes.headers.get("accept-ranges"), "bytes");
    assert.equal(initialBytes.headers.get("content-type"), "video/mp4");
    assert.equal(await initialBytes.text(), "01");
    const metadata = await fetch(videoUrl, { method: "HEAD" });
    assert.equal(metadata.headers.get("content-length"), "10");
    assert.equal((await fetch(videoUrl, { headers: { Range: "bytes=10-" } })).status, 416);

    const start = (body) => request(baseUrl, "/api/services/start", { method: "POST", cookie: first.cookie, body });
    assert.equal((await start({ title: "Troca de óleo" })).response.status, 400);
    const requiredPhotos = { platePhoto: "data:image/jpeg;base64,AA==", dashboardPhoto: "data:image/png;base64,AA==" };
    assert.equal((await start({ plate: "ABC1D23", dashboardPhoto: requiredPhotos.dashboardPhoto })).response.status, 400);
    assert.equal((await start({ plate: "ABC1D23", platePhoto: requiredPhotos.platePhoto })).response.status, 400);
    assert.equal((await start({ plate: "ABC1D23", mileage: "-5", ...requiredPhotos })).response.status, 400);
    const oldPlate = await request(baseUrl, "/api/services/start", {
      method: "POST", cookie: second.cookie,
      body: { plate: "abc-1234", ...requiredPhotos },
    });
    assert.equal(oldPlate.response.status, 201);
    assert.equal(oldPlate.body.mine[0].plate, "ABC1234");
    assert.equal(oldPlate.body.mine[0].vehicle.plate, "ABC1234");
    assert.equal(oldPlate.body.mine[0].mileage, "");
    const order = {
      plate: "ABC1D23", mileage: "12345", requestId: "ordem-teste",
      dashboardPhoto: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6X8lz8AAAAASUVORK5CYII=",
      vehicleOwnerName: "Cliente Fictício",
      platePhoto: "data:image/jpeg;base64,AA==",
      vehicle: { brand: "Veículo Autônomo" },
    };
    const started = await start(order);
    assert.equal(started.response.status, 201);
    const service = started.body.mine[0];
    assert.equal(service.status, "running");
    assert.equal(service.title, "Atendimento");
    assert.equal(service.acceptance.vehicleOwnerName, "Cliente Fictício");
    assert.equal(service.platePhoto, order.platePhoto);
    assert.equal((await start(order)).body.mine.length, 1);
    const canceled = await start({ ...order, requestId: "ordem-desistencia", plate: "DEF2G34" });
    const canceledId = canceled.body.mine.find((item) => item.plate === "DEF2G34").id;
    const deleteOpen = (id, cookie) => request(baseUrl, `/api/services/${id}/open`, { method: "DELETE", cookie, body: {} });
    assert.equal((await deleteOpen(canceledId, second.cookie)).response.status, 404);
    assert.equal((await deleteOpen(canceledId, first.cookie)).response.status, 200);
    assert.equal((await deleteOpen(canceledId, first.cookie)).response.status, 404);
    assert.equal((await request(baseUrl, "/api/services", { cookie: first.cookie })).body.mine.some((item) => item.id === service.id), true);
    const pdfPath = `/api/services/${service.id}/pdf`;
    const getPdf = (cookie) => fetch(`${baseUrl}${pdfPath}`, {
      headers: cookie ? { Cookie: cookie } : {},
      signal: AbortSignal.timeout(5000),
    });
    assert.equal((await getPdf(first.cookie)).status, 409);
    assert.equal((await getPdf()).status, 401);
    assert.equal((await getPdf(second.cookie)).status, 404);
    const serviceAction = (action, cookie, body) => request(baseUrl, `/api/services/${service.id}/${action}`, {
      method: "POST", cookie, body,
    });
    assert.equal((await serviceAction("finish", second.cookie)).response.status, 404);
    assert.equal((await serviceAction("pause-approval", first.cookie)).response.status, 403);
    assert.equal((await serviceAction("update", first.cookie, { observation: "Óleo trocado", photo: order.dashboardPhoto })).response.status, 200);
    assert.equal((await serviceAction("finish", first.cookie, { serviceItems: [] })).response.status, 400);
    assert.equal((await serviceAction("finish", first.cookie, { serviceItems: [{ description: "Troca", amount: "-15,00" }] })).response.status, 400);
    assert.equal((await serviceAction("finish", first.cookie, { serviceItems: [{ description: "", amount: "25,00" }] })).response.status, 400);
    assert.equal((await serviceAction("finish", first.cookie, { serviceItems: [{ description: "Troca" }] })).response.status, 400);
    const finished = await serviceAction("finish", first.cookie, { serviceItems: [
      { description: "Troca de amortecedores traseiros", amount: "100,50" },
      { description: "Troca de pastilhas de freio", amount: "50,40" },
    ] });
    assert.equal(finished.body.history[0].status, "finished");
    assert.equal((await deleteOpen(service.id, first.cookie)).response.status, 409);
    assert.equal(finished.body.history[0].platePhoto, order.platePhoto);
    await autonomousTest.test("o histórico pagina antes de baixar as fotos e preserva o acesso da conta", async () => {
      const overview = await request(baseUrl, "/api/services", {
        cookie: first.cookie, headers: { "x-oficina-services-view": "compact" },
      });
      assert.equal(overview.body.history, undefined);
      assert.match(overview.body.recordsVersion, /^[a-f0-9]+$/);
      const original = fs.readFileSync(process.env.DATA_FILE, "utf8");
      const store = JSON.parse(original);
      const saved = store.services.find((entry) => entry.id === service.id);
      store.services.push(...Array.from({ length: 20 }, (_, index) => ({
        ...saved,
        id: `older-order-${index}`,
        plate: `XYZ${1000 + index}`,
        finishedAt: new Date(Date.UTC(2025, 0, 20 - index)).toISOString(),
      })));
      fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(store));
      try {
        const records = (suffix, cookie = first.cookie) => request(baseUrl, `/api/services/records${suffix}`, { cookie });
        const firstPage = (await records("?page=1")).body;
        const secondPage = (await records("?page=2")).body;
        assert.equal(firstPage.pageCount, 2);
        assert.equal(firstPage.services.length, 20);
        assert.deepEqual(secondPage.services.map((entry) => entry.id), ["older-order-19"]);
        assert.deepEqual((await records("?q=XYZ1019")).body.services.map((entry) => entry.id), ["older-order-19"]);
        assert.deepEqual((await records("", second.cookie)).body.services, []);
        const [firstOrder] = firstPage.services;
        assert.equal(firstOrder.id, service.id);
        assert.ok(!JSON.stringify(firstPage).includes("base64"));
        for (const photoUrl of [firstOrder.platePhoto, firstOrder.dashboardPhoto, firstOrder.mechanicUpdates[0].photo]) {
          assert.match(photoUrl, /^\/api\/services\//);
          const photo = await fetch(baseUrl + photoUrl, { headers: { Cookie: first.cookie } });
          assert.equal(photo.status, 200);
          assert.equal(photo.headers.get("cache-control"), "private, no-store");
          assert.ok((await photo.arrayBuffer()).byteLength);
          assert.equal((await fetch(baseUrl + photoUrl, { headers: { Cookie: second.cookie } })).status, 404);
          assert.equal((await fetch(baseUrl + photoUrl)).status, 401);
        }
        const suggestions = await request(baseUrl, "/api/services/suggestions?q=amortecedores", { cookie: first.cookie });
        assert.deepEqual(suggestions.body.items, [{ description: "Troca de amortecedores traseiros", amountCents: 10050 }]);
      } finally {
        fs.writeFileSync(process.env.DATA_FILE, original);
      }
    });
    assert.equal(finished.body.history[0].chargedAmountCents, 15090);
    assert.equal(finished.body.history[0].title, "Troca de amortecedores traseiros");
    assert.deepEqual(finished.body.history[0].serviceItems.map((item) => item.amountCents), [10050, 5040]);
    assert.equal(finished.body.history[0].mechanicUpdates[0].observation, "Óleo trocado");
    assert.equal(finished.body.history[0].timeLog.returnedToQueueAt, undefined);
    assert.deepEqual((await request(baseUrl, "/api/services", { cookie: second.cookie })).body.history, []);
    const vehiclePath = "/api/vehicles/lookup?plate=ABC1D23";
    const startVehiclePath = vehiclePath + "&purpose=start-service";
    assert.equal((await request(baseUrl, vehiclePath, { cookie: first.cookie })).response.status, 403);
    assert.equal((await request(baseUrl, startVehiclePath, { cookie: first.cookie })).body.vehicle.brand, "Veículo Autônomo");
    assert.equal((await request(baseUrl, vehiclePath, { cookie: managerCookie })).body.vehicle.brand, "Fiat");

    const store = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    const saved = store.services.find((item) => item.id === service.id);
    saved.finishedAt = "2026-09-11T02:59:59.000Z";
    store.services.push(
      { ...saved, id: "zero", finishedAt: "2026-09-10T03:00:00.000Z", chargedAmountCents: 0 },
      { ...saved, id: "sem-valor", finishedAt: "2026-09-10T04:00:00.000Z", chargedAmountCents: undefined },
      { ...saved, id: "fora-do-dia", finishedAt: "2026-09-11T03:00:00.000Z", chargedAmountCents: 2050 },
    );
    fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(store));
    const sales = "/api/services/sales";
    const report = (from, to, cookie = first.cookie) => request(baseUrl, `${sales}?from=${from}&to=${to}`, { cookie });
    const daily = await report("2026-09-10", "2026-09-10");
    assert.equal(daily.response.status, 200);
    assert.equal(daily.body.totalCents, 15090);
    assert.equal(daily.body.withoutAmount, 1);
    assert.deepEqual(daily.body.services.map((item) => item.chargedAmountCents), [15090, null, 0]);
    assert.deepEqual(daily.body.services[0].serviceItems.map((item) => item.amountCents), [10050, 5040]);
    assert.equal((await report("2026-09-10", "2026-09-11")).body.totalCents, 17140);
    assert.deepEqual((await report("2026-09-10", "2026-09-11", second.cookie)).body.services, []);
    assert.equal((await report("2026-09-10", "2026-09-11", managerCookie)).response.status, 403);
    assert.equal((await report("2026-09-31", "2026-10-01")).response.status, 400);
    assert.equal((await report("2026-09-11", "2026-09-10")).response.status, 400);

    const revise = (id, cookie, changes) => request(baseUrl, `/api/services/${id}/history`, {
      method: "PATCH", cookie, body: changes,
    });
    const changes = {
      historyEditVersion: 0,
      serviceItems: [{ description: "Troca de pastilhas revisada", amount: "180,00" }],
      mileage: "12600", vehicleOwnerName: "Nome corrigido", notes: "Observação corrigida",
    };
    assert.equal((await revise(service.id, second.cookie, changes)).response.status, 404);
    assert.equal((await revise(service.id, managerCookie, changes)).response.status, 404);
    assert.equal((await revise(oldPlate.body.mine[0].id, second.cookie, changes)).response.status, 403);
    assert.equal((await revise(service.id, first.cookie, { ...changes, serviceItems: [] })).response.status, 400);
    assert.equal((await revise(service.id, first.cookie, { ...changes, mileage: "-5" })).response.status, 400);
    const revised = await revise(service.id, first.cookie, changes);
    assert.equal(revised.response.status, 200);
    const updated = revised.body.history.find((item) => item.id === service.id);
    assert.equal(updated.title, changes.serviceItems[0].description);
    assert.equal(updated.chargedAmountCents, 18000);
    assert.equal(updated.mileage, changes.mileage);
    assert.equal(updated.acceptance.mileage, changes.mileage);
    assert.equal(updated.acceptance.vehicleOwnerName, changes.vehicleOwnerName);
    assert.equal(updated.notes, changes.notes);
    assert.equal(updated.platePhoto, order.platePhoto);
    assert.equal(updated.finishedAt, saved.finishedAt);
    assert.equal(updated.status, "finished");
    assert.equal(updated.historyEditVersion, 1);
    assert.equal((await revise(service.id, first.cookie, changes)).response.status, 409);
    assert.equal((await report("2026-09-10", "2026-09-10")).body.totalCents, 18000);
    const pdf = await getPdf(first.cookie);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.equal(pdf.headers.get("cache-control"), "private, no-store");
    assert.match(pdf.headers.get("content-disposition"), /^attachment; filename="ordem-ABC1D23-[a-f0-9]{8}\.pdf"$/);
    assert.match(Buffer.from(await pdf.arrayBuffer()).subarray(0, 8).toString(), /^%PDF-1\./);

    const removeOrder = (id, cookie, historyEditVersion = 0) => request(baseUrl, `/api/services/${id}/history`, {
      method: "DELETE", cookie, body: { historyEditVersion },
    });
    assert.equal((await removeOrder(service.id, second.cookie, 1)).response.status, 404);
    assert.equal((await removeOrder(service.id, managerCookie, 1)).response.status, 404);
    assert.equal((await removeOrder(oldPlate.body.mine[0].id, second.cookie)).response.status, 403);
    assert.equal((await removeOrder(service.id, first.cookie)).response.status, 409);
    assert.equal((await removeOrder(service.id, first.cookie, 1)).response.status, 200);
    assert.equal((await removeOrder(service.id, first.cookie, 1)).response.status, 404);
    assert.equal((await getPdf(first.cookie)).status, 404);
    const afterOrderRemoval = await request(baseUrl, "/api/services", { cookie: first.cookie });
    assert.deepEqual(afterOrderRemoval.body.history.map(({ id }) => id).sort(), ["fora-do-dia", "sem-valor", "zero"]);
    assert.equal((await report("2026-09-10", "2026-09-10")).body.totalCents, 0);
    assert.equal((await request(baseUrl, startVehiclePath, { cookie: first.cookie })).body.vehicle.brand, "Veículo Autônomo");

    const removeAccount = (id, confirmation, cookie = ownerCookie) => request(baseUrl, `${adminRoute}/${id}`, {
      method: "DELETE", cookie, body: { confirmation },
    });
    const firstId = first.body.user.id;
    assert.equal((await removeAccount(firstId, emails[0], managerCookie)).response.status, 403);
    assert.equal((await removeAccount(firstId, emails[0], first.cookie)).response.status, 403);
    assert.equal((await removeAccount(firstId, emails[1])).response.status, 400);
    assert.equal((await removeAccount(firstId, emails[0])).response.status, 200);
    assert.equal((await request(baseUrl, "/api/auth/me", { cookie: first.cookie })).response.status, 401);
    assert.equal((await readAccounts(ownerCookie)).body.users.some(({ id }) => id === firstId), false);
    assert.equal((await request(baseUrl, "/api/services", { cookie: second.cookie })).body.mine[0].id, oldPlate.body.mine[0].id);
    const afterDeletion = JSON.parse(fs.readFileSync(process.env.DATA_FILE, "utf8"));
    assert.equal(afterDeletion.services.some((item) => item.mechanicId === firstId), false);
    assert.equal(afterDeletion.vehicles.some((vehicle) => vehicle.scope === firstId), false);
    assert.ok(afterDeletion.auditLog.some((entry) => entry.action === "autonomous.deleted" && entry.targetId === firstId));
    assert.equal((await request(baseUrl, vehiclePath, { cookie: managerCookie })).body.vehicle.brand, "Fiat");
    const reRegistered = await signup(emails[0]);
    assert.equal(reRegistered.response.status, 201);
    assert.notEqual(reRegistered.body.user.id, firstId);
    assert.deepEqual((await request(baseUrl, "/api/services", { cookie: reRegistered.cookie })).body.history, []);
  });
});
