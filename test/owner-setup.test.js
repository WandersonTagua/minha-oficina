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

  const { server } = require("../server");
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  context.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  });

  const base = `http://127.0.0.1:${server.address().port}`;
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
  assert.deepEqual(await (await fetch(base + setupPath)).json(), { enabled: false });
  assert.equal((await post("/api/auth/login", owner)).status, 200);
});
