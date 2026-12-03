const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test("confirma e-mail antes de liberar a conta e recupera senha com link de uso único", async (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "minha-oficina-email-"));
  process.env.DATA_FILE = path.join(directory, "store.json");
  process.env.OWNER_SETUP_KEY = "setup-de-teste";
  process.env.RESEND_API_KEY = "chave-de-teste";
  process.env.ACCOUNT_EMAIL_FROM = "Minha Oficina <no-reply@example.com>";
  process.env.ACCOUNT_EMAIL_ORIGIN = "https://dev.example.com";
  process.env.NODE_ENV = "test";
  const messages = [];
  const fetch = globalThis.fetch;
  context.mock.method(globalThis, "fetch", (url, options) => {
    if (url !== "https://api.resend.com/emails") return fetch(url, options);
    messages.push(JSON.parse(options.body));
    return Promise.resolve(new Response(null, { status: 200 }));
  });
  const { server, createEmptyStore, hashPassword } = require("../server");
  const store = createEmptyStore();
  const ownerPassword = hashPassword("senha-do-dono");
  store.users.push({
    id: "owner", role: "owner", active: true, name: "Dono Teste", email: "dono@example.com",
    emailVerifiedAddress: "dono@example.com", passwordSalt: ownerPassword.salt, passwordHash: ownerPassword.hash,
    profile: { name: "Dono Teste" },
  });
  const legacyPassword = hashPassword("senha-legada");
  store.users.push({
    id: "legacy", role: "autonomous", active: true, name: "Conta legada", email: "legacy@example.com",
    passwordSalt: legacyPassword.salt, passwordHash: legacyPassword.hash,
  });
  fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(store));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  context.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (route, body, cookie = "", address = "") => fetch(base + route, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie, ...(address && { "X-Forwarded-For": address }) },
    body: JSON.stringify(body),
  });
  const requestLink = (body, cookie) => post("/api/auth/account-email/request", body, cookie);
  const complete = (body) => post("/api/auth/account-email/complete", body);
  const tokenFrom = (message, kind) => {
    const url = new URL(message.text.match(/https:\/\/\S+/)[0]);
    assert.equal(url.origin, process.env.ACCOUNT_EMAIL_ORIGIN);
    const params = new URLSearchParams(url.hash.slice(1));
    assert.equal(params.get("account"), kind);
    return params.get("token");
  };

  const email = "autonomo@example.com";
  const password = "senha-antiga";
  const newPassword = "senha-nova-123";
  const login = (email, password) => post("/api/auth/login", { email, password });
  const signup = await post("/api/mechanical-tom/applications", { name: "Mecânico Teste", email, password, termsAccepted: true });
  assert.equal(signup.status, 201);
  assert.deepEqual(await signup.json(), { verificationRequired: true });
  assert.equal(signup.headers.get("set-cookie"), null);
  assert.equal((await login(email, password)).status, 403);
  assert.equal((await requestLink({ kind: "reset", email })).status, 200);
  assert.equal(messages.length, 1);
  const verificationToken = tokenFrom(messages[0], "verify");
  assert.equal(fs.readFileSync(process.env.DATA_FILE, "utf8").includes(verificationToken), false);
  assert.equal((await complete({ kind: "verify", token: verificationToken, password: "senha-errada" })).status, 400);
  assert.equal((await complete({ kind: "verify", token: verificationToken, password })).status, 200);
  assert.equal((await complete({ kind: "verify", token: verificationToken, password })).status, 400);

  const signedIn = await login(email, password);
  assert.equal((await signedIn.json()).user.emailVerified, true);
  const cookie = signedIn.headers.get("set-cookie").split(";")[0];
  assert.deepEqual(await (await requestLink({ kind: "reset", email: "nao-existe@example.com" })).json(), { ok: true });
  assert.deepEqual(await (await requestLink({ kind: "reset", email })).json(), { ok: true });
  assert.equal(messages.length, 2);
  const resetToken = tokenFrom(messages[1], "reset");
  assert.equal((await complete({ kind: "reset", token: resetToken, password: newPassword })).status, 200);
  assert.equal((await complete({ kind: "reset", token: resetToken, password: newPassword })).status, 400);
  assert.equal((await fetch(base + "/api/auth/me", { headers: { Cookie: cookie } })).status, 401);
  assert.equal((await login(email, password)).status, 401);
  assert.equal((await login(email, newPassword)).status, 200);

  const legacy = await login("legacy@example.com", "senha-legada");
  assert.equal((await legacy.json()).user.emailVerified, false);
  assert.equal((await requestLink({ kind: "verify" }, legacy.headers.get("set-cookie").split(";")[0])).status, 200);
  assert.equal(messages[2].to[0], "legacy@example.com");

  await context.test("troca o e-mail do dono na mesma conta após confirmar o novo endereço", async () => {
    const oldEmail = "dono@example.com";
    const newEmail = "connect-car@example.com";
    const ownerLogin = await login(oldEmail, "senha-do-dono");
    assert.equal(ownerLogin.status, 200);
    const ownerCookie = ownerLogin.headers.get("set-cookie").split(";")[0];
    const legacyCookie = legacy.headers.get("set-cookie").split(";")[0];
    const change = (cookie, email = newEmail, password = "senha-do-dono") =>
      post("/api/auth/account-email/request", { kind: "change", email, password }, cookie, "203.0.113.10");
    const confirm = (token, password = "senha-do-dono") =>
      post("/api/auth/account-email/complete", { kind: "change", token, password }, "", "203.0.113.11");
    assert.equal((await change("")).status, 403);
    assert.equal((await change(legacyCookie)).status, 403);
    assert.equal((await change(ownerCookie, newEmail, "senha-incorreta")).status, 401);
    assert.equal((await change(ownerCookie, oldEmail)).status, 400);
    assert.equal((await change(ownerCookie, "legacy@example.com")).status, 409);
    assert.equal((await change(ownerCookie, newEmail.toUpperCase())).status, 200);
    assert.equal((await change(ownerCookie)).status, 429);
    assert.deepEqual(messages[3].to, [newEmail]);
    assert.equal(messages.length, 4);
    const token = tokenFrom(messages[3], "change");
    assert.equal(fs.readFileSync(process.env.DATA_FILE, "utf8").includes(token), false);
    assert.equal((await login(oldEmail, "senha-do-dono")).status, 200);
    assert.equal((await login(newEmail, "senha-do-dono")).status, 401);
    assert.equal((await confirm(token, "senha-incorreta")).status, 400);
    const changed = await confirm(token);
    assert.equal(changed.status, 200);
    assert.deepEqual(await changed.json(), { ok: true, email: newEmail, previousEmail: oldEmail });
    assert.equal((await confirm(token)).status, 400);
    assert.equal((await fetch(base + "/api/auth/me", { headers: { Cookie: ownerCookie } })).status, 401);
    assert.equal((await login(oldEmail, "senha-do-dono")).status, 401);
    const signedInAgain = await login(newEmail, "senha-do-dono");
    assert.equal(signedInAgain.status, 200);
    const { user } = await signedInAgain.json();
    assert.equal(user.id, "owner");
    assert.equal(user.name, "Dono Teste");
    assert.equal(user.role, "owner");
    assert.equal(user.emailVerified, true);
    assert.equal(user.profile.name, "Dono Teste");
  });

  await context.test("corrige o e-mail de um perfil autônomo de teste e preserva ordens e fotos", async () => {
    const oldEmail = "legacy@example.com";
    const newEmail = "acesso-real@example.com";
    const mechanicPassword = "senha-legada";
    const mechanic = await login(oldEmail, mechanicPassword);
    const mechanicCookie = mechanic.headers.get("set-cookie").split(";")[0];
    const owner = await login("connect-car@example.com", "senha-do-dono");
    const ownerCookie = owner.headers.get("set-cookie").split(";")[0];
    const started = [];
    const platePhoto = "data:image/jpeg;base64,AA==";
    const dashboardPhoto = "data:image/png;base64,AA==";
    for (const plate of ["ABC1D23", "ABC1234"]) {
      const start = await post("/api/services/start", { plate, platePhoto, dashboardPhoto }, mechanicCookie);
      assert.equal(start.status, 201);
      const service = (await start.json()).mine[0];
      started.push(service.id);
      const finish = await post(`/api/services/${service.id}/finish`, {
        serviceItems: [{ description: "Serviço de teste", amount: "125,00" }],
      }, mechanicCookie);
      assert.equal(finish.status, 200);
    }
    const history = async (cookie) => {
      const response = await fetch(base + "/api/services", { headers: { Cookie: cookie } });
      assert.equal(response.status, 200);
      return (await response.json()).history;
    };
    const before = await history(mechanicCookie);
    assert.deepEqual(before.map(({ id }) => id).sort(), started.sort());
    assert.ok(before.every((service) => service.dashboardPhoto === dashboardPhoto && service.platePhoto === platePhoto));

    const accounts = await fetch(base + "/api/mechanical-tom/users", { headers: { Cookie: ownerCookie } });
    const verifiedAccount = (await accounts.json()).users.find((account) => account.email === email);
    const change = (cookie, accountId) => post("/api/auth/account-email/request", {
      kind: "change", email: newEmail, password: "senha-do-dono", accountId,
    }, cookie, "203.0.113.12");
    assert.equal((await change(mechanicCookie, "legacy")).status, 403);
    assert.equal((await change(ownerCookie, verifiedAccount.id)).status, 409);
    assert.equal((await change(ownerCookie, "legacy")).status, 200);
    assert.deepEqual(messages.at(-1).to, [newEmail]);
    assert.deepEqual(await history(mechanicCookie), before);
    const token = tokenFrom(messages.at(-1), "change");
    const confirm = (password) => post("/api/auth/account-email/complete", {
      kind: "change", token, password,
    }, "", "203.0.113.13");
    assert.equal((await confirm("senha-do-dono")).status, 400);
    assert.equal((await confirm(mechanicPassword)).status, 200);
    assert.equal((await confirm(mechanicPassword)).status, 400);
    assert.equal((await fetch(base + "/api/auth/me", { headers: { Cookie: mechanicCookie } })).status, 401);
    assert.equal((await fetch(base + "/api/auth/me", { headers: { Cookie: ownerCookie } })).status, 200);
    assert.equal((await login(oldEmail, mechanicPassword)).status, 401);
    const updated = await login(newEmail, mechanicPassword);
    assert.equal(updated.status, 200);
    const { user } = await updated.json();
    assert.equal(user.id, "legacy");
    assert.equal(user.emailVerified, true);
    assert.deepEqual(await history(updated.headers.get("set-cookie").split(";")[0]), before);
  });
});
