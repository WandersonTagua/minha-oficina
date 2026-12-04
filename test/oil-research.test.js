const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

test("pesquisa de óleo exige Premium e só apresenta recomendações com fontes do Google", async (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "minha-oficina-oil-"));
  process.env.DATA_FILE = path.join(directory, "store.json");
  process.env.STORAGE_BACKEND = "file";
  process.env.GEMINI_API_KEY = "chave-de-teste";
  process.env.VEHICLE_API_PROVIDER = "apibrasil-agrupados";
  process.env.VEHICLE_API_KEY = "chave-veicular-de-teste";
  process.env.VEHICLE_API_HOMOLOG = "false";
  const fetch = globalThis.fetch;
  const calls = [];
  const chassisCalls = [];
  const chassis = "9BWZZZ3779T123456";
  const otherChassis = "9BWZZZ3779T654321";
  const answer = "Exemplo de teste com uma ficha de óleo e sua fonte.";
  const sources = [{ uri: "https://example.com/manual", title: "Manual de teste" }];
  const suggestions = '<a href="https://www.google.com/search?q=manual">Manual</a>';
  const groundingMetadata = {
    groundingChunks: sources.map((web) => ({ web })),
    groundingSupports: [{ groundingChunkIndices: [0] }],
    searchEntryPoint: { renderedContent: suggestions },
  };
  context.mock.method(globalThis, "fetch", (url, options) => {
    if (url === "https://gateway.apibrasil.io/api/v2/consulta/veiculos/credits") {
      chassisCalls.push(options);
      const query = JSON.parse(options.body);
      if (query.chassi === otherChassis) return Promise.resolve(new Response(null, { status: 402 }));
      return Promise.resolve(Response.json({
        error: false,
        data: {
          chassi: chassis, placa: "TST1A23", marca: "Volkswagen", modelo: "Gol", versao: "Trend",
          ano_modelo: 2009, motor_descricao: "1.0 EA111", combustivel: "Flex",
          numero_motor: "IDENTIFICADOR DO MOTOR", documento_faturado: "DADO PRIVADO",
        },
      }));
    }
    if (!url.startsWith("https://generativelanguage.googleapis.com/")) return fetch(url, options);
    calls.push(options);
    const text = calls.length === 1 ? "CONFIRMAR: motor" : answer;
    return Promise.resolve(Response.json({
      usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 30, totalTokenCount: 150 },
      candidates: [{
        finishReason: "STOP",
        content: { parts: [{ text }] },
        ...(calls.length === 2 ? { groundingMetadata } : {}),
      }],
    }));
  });

  const { server, createEmptyStore, hashPassword } = require("../server");
  const store = createEmptyStore();
  const password = "senha-local-ficticia";
  const { salt, hash } = hashPassword(password);
  for (const [id, role, autonomousPlan] of [
    ["owner", "owner"], ["free", "autonomous", "free"], ["premium", "autonomous", "premium"],
  ]) {
    const email = id + "@example.com";
    store.users.push({
      id, name: id, role, autonomousPlan, active: true, email, emailVerifiedAddress: email, passwordSalt: salt, passwordHash: hash,
    });
  }
  store.vehicles.push(
    { scope: "premium", plate: "TST1A23", technicalDetails: { chassi: chassis } },
    { scope: "outro-usuario", plate: "TST2B34", technicalDetails: { chassi: otherChassis } },
  );
  fs.writeFileSync(process.env.DATA_FILE, JSON.stringify(store));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  context.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  });

  const origin = "http://127.0.0.1:" + server.address().port;
  const post = (route, body, cookie) => fetch(origin + route, {
    method: "POST", headers: { "Content-Type": "application/json", ...(cookie && { Cookie: cookie }) },
    body: JSON.stringify(body),
  });
  const login = async (id) => {
    const response = await post("/api/auth/login", { email: id + "@example.com", password });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie").split(";")[0];
  };
  const lookup = (body, cookie) => post("/api/vehicles/oil", body, cookie);
  const identify = (body, cookie) => post("/api/vehicles/oil/chassis", body, cookie);
  const details = {
    brand: "Volkswagen", model: "Gol", year: "2009", plate: "ABC1D23", vin: "1HGBH41JXMN109186",
    engine: "1HGBH41JXMN109186 ABC-1234", ownerName: "Pessoa Teste", email: "cliente@example.com",
  };
  const owner = await login("owner");
  const free = await login("free");
  const premium = await login("premium");
  assert.equal((await lookup(details)).status, 401);
  assert.equal((await lookup(details, owner)).status, 403);
  assert.equal((await lookup(details, free)).status, 403);
  assert.equal((await lookup({ ...details, year: "abc" }, premium)).status, 400);
  assert.equal((await identify({ plate: "TST1A23" })).status, 401);
  assert.equal((await identify({ plate: "TST1A23" }, free)).status, 403);
  assert.equal((await identify({ plate: "TST2B34" }, premium)).status, 400);
  assert.equal(calls.length, 0);
  assert.equal(chassisCalls.length, 0);

  const ambiguous = await lookup(details, premium);
  assert.equal(ambiguous.headers.get("cache-control"), "no-store");
  assert.deepEqual(await ambiguous.json(), { needsConfirmation: "motor" });
  assert.doesNotMatch(calls[0].body, /ABC1D23|ABC-1234|1HGBH41JXMN109186|Pessoa Teste|cliente@example.com|chave-de-teste/);
  assert.deepEqual(JSON.parse(calls[0].body).tools, [{ googleSearch: {} }]);
  assert.equal(chassisCalls.length, 0);

  const confirmations = await Promise.all([identify({ plate: "TST1A23" }, premium), identify({ chassis }, premium)]);
  const identification = { brand: "Volkswagen", model: "Gol Trend", year: "2009", engine: "1.0 EA111", fuel: "Flex" };
  for (const confirmation of confirmations) {
    assert.equal(confirmation.status, 200);
    assert.deepEqual(await confirmation.json(), { identification });
  }
  assert.equal(chassisCalls.length, 1);
  assert.equal(chassisCalls[0].headers.Authorization, "Bearer chave-veicular-de-teste");
  assert.deepEqual(JSON.parse(chassisCalls[0].body), { tipo: "agregados-chassi", chassi: chassis, homolog: false });
  assert.equal((await identify({ chassis: otherChassis }, premium)).status, 402);

  const resolved = await lookup(identification, premium);
  assert.deepEqual(await resolved.json(), { text: answer, sources, suggestions });
  assert.match(calls[1].body, /1\.0 EA111/);
  assert.doesNotMatch(calls[1].body, /9BW|TST1A23|IDENTIFICADOR DO MOTOR|DADO PRIVADO/);
  assert.deepEqual(await (await lookup(details, premium)).json(), { needsConfirmation: "fontes" });

  const metrics = await fetch(origin + "/api/admin/api-usage", { headers: { Cookie: owner } });
  const { entries } = await metrics.json();
  assert.equal(entries.find((item) => item.provider === "gemini").totalTokens, 450);
  assert.equal(entries.find((item) => item.model === "agregados-chassi" && item.outcome === "success").count, 1);
  assert.equal(entries.find((item) => item.model === "agregados-chassi" && item.outcome === "cache").count, 1);
});
