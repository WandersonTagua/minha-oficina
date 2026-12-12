const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

test("consulta OBD2 tenta outro modelo após 503, protege a chave e guarda a resposta", async (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "minha-oficina-obd-"));
  process.env.DATA_FILE = path.join(directory, "store.json");
  process.env.STORAGE_BACKEND = "file";
  process.env.GEMINI_API_KEY = "chave-de-teste";
  const fetch = globalThis.fetch;
  const calls = [];
  const explanation = { meaning: "Falhas de ignição em múltiplos cilindros.", causes: ["Problema na ignição"], checks: ["Leia os códigos associados."] };
  context.mock.method(globalThis, "fetch", (url, options) => {
    if (!url.startsWith("https://generativelanguage.googleapis.com/")) return fetch(url, options);
    calls.push({ url, options });
    if (calls.length === 1) return Promise.resolve(new Response("falha temporária do provedor", { status: 503 }));
    if (calls.length > 2) return Promise.resolve(new Response("limite interno do provedor", { status: 429 }));
    return Promise.resolve(Response.json({
      usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 58, thoughtsTokenCount: 10, totalTokenCount: 188 },
      candidates: [{
        finishReason: "STOP",
        content: { parts: [{ text: "Texto interno", thought: true }, { text: JSON.stringify(explanation) }] },
      }],
    }));
  });

  const { createEmptyStore, hashPassword } = require("../server");
  let { server } = require("../server");
  const store = createEmptyStore();
  const password = "senha-local-ficticia";
  const passwordData = hashPassword(password);
  for (const [id, role, autonomousPlan] of [
    ["owner", "owner"], ["free", "autonomous", "free"], ["autonomous", "autonomous", "premium"],
  ]) {
    const email = `${id}@example.com`;
    store.users.push({ id, name: id, role, autonomousPlan, active: true, email, emailVerifiedAddress: email,
      passwordSalt: passwordData.salt, passwordHash: passwordData.hash });
  }
  fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(store));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  context.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const post = (route, body, cookie) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(cookie && { Cookie: cookie }) },
    body: JSON.stringify(body),
  });
  const login = async (role) => {
    const response = await post("/api/auth/login", { email: `${role}@example.com`, password });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie").split(";")[0];
  };
  const lookup = (body, cookie) => post("/api/obd/explain", body, cookie);
  const owner = await login("owner");
  const free = await login("free");
  const autonomous = await login("autonomous");
  const usage = (cookie, month = "") => fetch(`http://127.0.0.1:${server.address().port}/api/admin/api-usage${month}`, {
    headers: cookie ? { Cookie: cookie } : {},
  });
  assert.equal((await usage()).status, 401);
  assert.equal((await usage(autonomous)).status, 403);
  assert.equal((await usage(owner, "?month=2026-13")).status, 400);
  assert.equal((await lookup({ code: "P0300" })).status, 401);
  assert.equal((await lookup({ code: "P0300" }, owner)).status, 403);
  const freeResult = await lookup({ code: "P0300" }, free);
  assert.equal(freeResult.status, 403);
  assert.match((await freeResult.json()).error, /Premium/);
  assert.equal((await lookup({ code: "ABC1D23" }, autonomous)).status, 400);
  assert.equal(calls.length, 0);

  const results = await Promise.all([
    lookup({ code: " p0300 ", plate: "ABC1D23", email: "cliente@example.com" }, autonomous),
    lookup({ code: "P0300" }, autonomous),
  ]);
  for (const response of results) {
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { code: "P0300", ...explanation });
  }
  assert.equal(calls.length, 2);
  const { url, options } = calls[0];
  assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent");
  assert.equal(options.method, "POST");
  assert.equal(options.headers["x-goog-api-key"], "chave-de-teste");
  assert.deepEqual(JSON.parse(options.body).contents, [{ parts: [{ text: "P0300" }] }]);
  assert.doesNotMatch(options.body, /ABC1D23|@example\.com|chave-de-teste/);
  assert.equal(calls[1].url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
  assert.deepEqual(calls[1].options, { ...options, signal: calls[1].options.signal });

  const quota = await lookup({ code: "P0420" }, autonomous);
  assert.equal(quota.status, 429);
  assert.match((await quota.json()).error, /Minha Oficina AI atingiu o limite/);
  const localLimit = await lookup({ code: "P0171" }, autonomous);
  assert.equal(localLimit.status, 429);
  assert.match((await localLimit.json()).error, /Aguarde um minuto/);
  assert.equal((await lookup({ code: "P0300" }, autonomous)).status, 200);
  assert.equal((await lookup({ code: "P0300" }, free)).status, 403);
  assert.equal(calls.length, 3);

  const currentUsage = await usage(owner);
  assert.equal(currentUsage.status, 200);
  const { month, entries } = await currentUsage.json();
  assert.match(month, /^\d{4}-\d{2}$/);
  const primary = entries.find((item) => item.model === "gemini-3.1-flash-lite");
  assert.equal(primary.outcome, "error");
  assert.equal(primary.count, 2);
  assert.equal(primary.reported, 0);
  const fallback = entries.find((item) => item.model === "gemini-3.5-flash-lite");
  assert.deepEqual(fallback, {
    provider: "gemini", model: "gemini-3.5-flash-lite", outcome: "success", count: 1,
    inputTokens: 120, outputTokens: 58, thinkingTokens: 10, totalTokens: 188, reported: 1,
  });
  assert.equal(entries.find((item) => item.outcome === "cache").count, 2);
  assert.equal((await (await usage(owner, "?month=2000-01")).json()).entries.length, 0);
  assert.doesNotMatch(JSON.stringify(entries), /P0300|ABC1D23|chave-de-teste/);

  const persisted = JSON.parse(fs.readFileSync(`${process.env.DATA_FILE}.obd.json`, "utf8"));
  assert.deepEqual(persisted, { P0300: { code: "P0300", ...explanation } });

  await new Promise((resolve) => server.close(resolve));
  delete require.cache[require.resolve("../server")];
  delete require.cache[require.resolve("../obd-explanation")];
  delete process.env.GEMINI_API_KEY;
  ({ server } = require("../server"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  const newSession = await login("autonomous");
  const saved = await lookup({ code: "p0300" }, newSession);
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), { code: "P0300", ...explanation });
  assert.equal((await lookup({ code: "P0420" }, newSession)).status, 503);
  assert.equal(calls.length, 3);
  const persistedUsage = await (await usage(await login("owner"))).json();
  assert.equal(persistedUsage.entries.find((item) => item.outcome === "cache").count, 3);
  assert.equal(persistedUsage.entries.find((item) => item.outcome === "success").totalTokens, 188);
});
