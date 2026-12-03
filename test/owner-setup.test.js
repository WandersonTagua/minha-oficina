const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test("uma instalação limpa cria apenas um dono com o seed desligado", async (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "minha-oficina-owner-"));
  const dataFile = path.join(directory, "store.json");
  const key = crypto.randomBytes(32).toString("hex");
  process.env.DATA_FILE = dataFile;
  process.env.MEDIA_DIR = path.join(directory, "media");
  process.env.NODE_ENV = "production";
  process.env.DEV_SEED_ENABLED = "false";
  process.env.OWNER_SETUP_KEY = key;

  let { server } = require("../server");
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  context.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  });

  let base = `http://127.0.0.1:${server.address().port}`;
  const setupPath = "/api/auth/owner-setup";
  const owner = { name: "Dono de Teste", email: "dono@example.com", password: "senha-local-de-teste" };
  const post = (pathname, body) => fetch(base + pathname, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-Proto": "https" },
    body: JSON.stringify(body),
  });
  const initial = await fetch(base + setupPath);
  assert.deepEqual(await initial.json(), { enabled: true });
  assert.equal(initial.headers.get("cache-control"), "no-store");
  assert.equal((await post("/api/dev/seed", { key })).status, 404);
  assert.equal((await post("/api/auth/register", owner)).status, 403);
  assert.equal((await post("/api/mechanical-tom/applications", { ...owner, termsAccepted: true })).status, 409);
  assert.equal((await post(setupPath, { ...owner, key: "incorreto" })).status, 403);
  assert.equal((await post(setupPath, { ...owner, password: key, key })).status, 400);

  const cleanStore = fs.readFileSync(dataFile, "utf8");
  fs.writeFileSync(dataFile, "{");
  assert.equal((await post(setupPath, { ...owner, key })).status, 400);
  assert.equal(fs.readFileSync(dataFile, "utf8"), "{");
  fs.writeFileSync(dataFile, cleanStore);

  const creation = await Promise.all([
    post(setupPath, { ...owner, key }),
    post(setupPath, { ...owner, key }),
  ]);
  assert.deepEqual(creation.map((response) => response.status).sort(), [201, 409]);
  const created = creation.find((response) => response.status === 201);
  assert.equal((await created.json()).user.role, "owner");
  assert.match(created.headers.get("set-cookie"), /HttpOnly.*Secure/);

  const stored = fs.readFileSync(dataFile, "utf8");
  assert.equal(JSON.parse(stored).users.length, 1);
  assert.ok(!stored.includes(key));
  assert.ok(!stored.includes(owner.password));
  const session = created.headers.get("set-cookie").split(";")[0];
  const token = session.slice("session=".length);
  const digest = crypto.createHash("sha256").update(token).digest("hex");
  assert.ok(!stored.includes(token));
  assert.ok(JSON.parse(stored).authSessions[digest]);
  assert.deepEqual(await (await fetch(base + setupPath)).json(), { enabled: false });
  assert.equal((await post("/api/auth/login", owner)).status, 200);

  await new Promise((resolve) => server.close(resolve));
  delete require.cache[require.resolve("../server")];
  ({ server } = require("../server"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const headers = { Cookie: session };
  assert.equal((await fetch(base + "/api/auth/me", { headers })).status, 200);
  assert.equal((await fetch(base + "/api/auth/me", { headers: { Cookie: `session=${digest}` } })).status, 401);
  const backup = await fetch(base + "/api/backup/export", { headers });
  assert.equal(backup.status, 200);
  assert.ok(!(await backup.text()).includes(digest));
  const logout = await fetch(base + "/api/auth/logout", { headers, method: "POST" });
  assert.equal(logout.status, 200);
  assert.equal((await fetch(base + "/api/auth/me", { headers })).status, 401);
  assert.equal(JSON.parse(fs.readFileSync(dataFile, "utf8")).authSessions[digest], undefined);
});
