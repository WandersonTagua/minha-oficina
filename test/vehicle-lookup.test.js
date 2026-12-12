const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

test("consultas de placa separam ficha simples e completa, reutilizam fichas reais e não gravam homologação", async (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "minha-oficina-vehicle-"));
  const dataFile = path.join(directory, "store.json");
  const calls = [];
  const technicalDetails = {
    marcaDetalhes: { nome: "Marca Exemplo" },
    modeloDetalhes: { sintetico: true },
    modelo: "Modelo Exemplo",
    ano_modelo: 2026,
    cor: "Prata",
    cilindradas: 1600,
    observacoes: ["Dado complementar"],
  };
  const provider = http.createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const query = JSON.parse(body);
    calls.push({ body: query, method: request.method, auth: request.headers.authorization });
    response.setHeader("Content-Type", "application/json");
    if (query.tipo === "agregados-simples") {
      if (query.placa === "SIM3A45") {
        response.statusCode = 403;
        response.end(JSON.stringify({ error: true }));
        return;
      }
      response.end(JSON.stringify({
        error: false, homolog: query.placa === "SIM2A34", user: { email: "provedor@example.com" },
        data: {
          placa: query.placa, marca: { fabricante: "Marca Simples", modelo: "Modelo Simples" },
          ano: { fabricacao: "2007", modelo: "2008" }, cor: "Prata",
          chassi: "9BWKB05Z47410137", estado: { municipio: "São Paulo", uf: "SP" },
        },
      }));
      return;
    }
    if (query.placa === "ABC3D45") {
      response.statusCode = 403;
      response.end(JSON.stringify({ error: "Dados privados do provedor" }));
      return;
    }
    if (query.placa === "ABC4D56") {
      response.end(JSON.stringify({ data: { dados: technicalDetails } }));
      return;
    }
    const modelsByPlate = {
      ABC6D78: { modeloDetalhes: { sintetico: false }, modelo: "true", modelo_bruto: {} },
      ABC7D89: { modeloDetalhes: { sintetico: true }, modelo: {}, modelo_bruto: "Modelo Bruto" },
    };
    const details = query.placa === "ABC5D67" ? null : modelsByPlate[query.placa] || technicalDetails;
    response.end(JSON.stringify({
      homolog: query.placa === "ABC2D34",
      "veicular-agrupados": { "agregados-propria": { data: { dados: details } } },
    }));
  });
  const start = async (server) => {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    context.after(() => new Promise((resolve) => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}`;
  };
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  process.env.DATA_FILE = dataFile;
  process.env.MEDIA_DIR = path.join(directory, "media");
  process.env.VEHICLE_API_PROVIDER = "apibrasil-agrupados";
  process.env.VEHICLE_API_URL = await start(provider);
  process.env.VEHICLE_API_SIMPLE_URL = process.env.VEHICLE_API_URL;
  process.env.VEHICLE_API_KEY = "credencial-ficticia";
  process.env.VEHICLE_API_HOMOLOG = "false";
  process.env.DEV_SEED_ENABLED = "false";
  process.env.OWNER_SETUP_KEY = "chave-ficticia-com-mais-de-32-caracteres";
  const base = await start(require("../server").server);
  const setup = await fetch(base + "/api/auth/owner-setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Dono Teste", email: "dono@example.com", password: "senha-ficticia-de-teste",
      key: process.env.OWNER_SETUP_KEY,
    }),
  });
  assert.equal(setup.status, 201);
  const cookie = setup.headers.get("set-cookie").split(";")[0];
  const lookup = async (plate, session = cookie, purpose, status = 200) => {
    const params = new URLSearchParams({ plate });
    if (purpose) params.set("purpose", purpose);
    const response = await fetch(`${base}/api/vehicles/lookup?${params}`, { headers: { Cookie: session } });
    assert.equal(response.status, status);
    return response.json();
  };
  const result = await lookup("ABC1D23");
  assert.equal(result.vehicle.brand, "Marca Exemplo");
  assert.equal(result.vehicle.model, "Modelo Exemplo");
  assert.equal(result.vehicle.year, "2026");
  assert.equal(result.vehicle.color, "Prata");
  assert.deepEqual(result.vehicle.technicalDetails, technicalDetails);
  assert.deepEqual(calls[0], {
    method: "POST",
    auth: "Bearer credencial-ficticia",
    body: {
      tipo: "veicular-agrupados", placa: "ABC1D23", homolog: false,
      agrupados: { "agregados-propria": true, fipe: false, "proprietario-atual": false },
    },
  });
  assert.equal((await lookup("ABC1D23")).source, "local");
  assert.equal(calls.length, 1);
  assert.equal((await lookup("ABC2D34")).homolog, true);
  assert.deepEqual(await lookup("ABC3D45"), {
    found: false, source: "api", vehicle: { plate: "ABC3D45" }, lookupStatus: "provider_error", upstreamStatus: 403,
  });
  assert.equal((await lookup("ABC4D56")).lookupStatus, "unexpected_response");
  assert.equal((await lookup("ABC5D67")).lookupStatus, "not_found");
  assert.equal((await lookup("ABC")).lookupStatus, "invalid_plate");
  assert.equal((await lookup("abc-1234")).vehicle.plate, "ABC1234");
  assert.equal(calls.at(-1).body.placa, "ABC1234");
  const store = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  assert.deepEqual(store.vehicles.map((vehicle) => vehicle.plate), ["ABC1D23", "ABC1234"]);

  const post = async (route, body, session, expected = 201) => {
    const response = await fetch(base + route, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(session && { Cookie: session }) },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, expected, await response.text());
    return response.headers.get("set-cookie")?.split(";")[0];
  };
  const manager = { name: "Gestor Teste", email: "gestor@example.com", password: "senha-gestor-teste" };
  await post("/api/team", {
    ...manager, organizationName: "Oficina Teste", organizationLegalName: "Oficina Teste Ltda",
    organizationCnpj: "12345678000191", organizationPhone: "11999999999",
    organizationAddress: "Rua Teste, 10", organizationCity: "São Paulo", organizationState: "SP",
  }, cookie);
  const managerCookie = await post("/api/auth/login", manager, null, 200);
  const employee = { name: "Mecânico Teste", email: "mecanico@example.com", password: "senha-mecanico-teste" };
  await post("/api/team", { ...employee, role: "employee" }, managerCookie);
  const employeeCookie = await post("/api/auth/login", employee, null, 200);
  const autonomousCookie = await post("/api/mechanical-tom/applications", {
    name: "Autônomo Teste", email: "autonomo@example.com", password: "senha-autonomo-teste", termsAccepted: true,
  });
  const callCount = (plate) => calls.filter((call) => call.body.placa === plate).length;
  const blocked = await lookup("ABC1234", autonomousCookie, null, 403);
  assert.match(blocked.error, /Premium/);
  assert.equal(blocked.vehicle, undefined);
  await lookup("FRD1E23", autonomousCookie, "oil", 403);
  assert.equal(callCount("FRD1E23"), 0);
  const freeStart = await lookup("ABC1234", autonomousCookie, "start-service");
  assert.equal(freeStart.source, "local");
  assert.equal(freeStart.vehicle.brand, "Marca Exemplo");
  assert.equal(freeStart.vehicle.technicalDetails, undefined);
  assert.equal(callCount("ABC1234"), 1);
  const me = await fetch(base + "/api/auth/me", { headers: { Cookie: autonomousCookie } });
  const { user } = await me.json();
  const upgrade = await fetch(base + "/api/mechanical-tom/users/" + user.id, {
    method: "PATCH", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ plan: "premium" }),
  });
  assert.equal(upgrade.status, 200);
  assert.equal((await lookup("abc-1234", autonomousCookie)).source, "local");
  assert.equal(callCount("ABC1234"), 1);

  const [autonomous, employeeResult] = await Promise.all([
    lookup("TST1A23", autonomousCookie),
    lookup("tst1a23", employeeCookie),
  ]);
  assert.equal(callCount("TST1A23"), 1);
  assert.deepEqual(autonomous.vehicle.technicalDetails, employeeResult.vehicle.technicalDetails);
  assert.equal((await lookup("TST1A23", employeeCookie)).source, "local");
  assert.equal((await lookup("TST1A23", autonomousCookie)).source, "local");
  assert.equal(callCount("TST1A23"), 1);

  const legacy = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  legacy.vehicles.find((vehicle) => vehicle.plate === "ABC1D23").model = "true";
  legacy.vehicleLookupCache.ABC1D23.model = "true";
  legacy.vehicles.push({ plate: "TST2A34", scope: "outra-conta", brand: "Informado manualmente", technicalDetails });
  legacy.vehicles.find((vehicle) => vehicle.plate === "TST1A23" && vehicle.scope).model = "Modelo conferido";
  fs.writeFileSync(dataFile, JSON.stringify(legacy));
  assert.equal((await lookup("ABC1D23")).vehicle.model, "Modelo Exemplo");
  assert.equal((await lookup("ABC1D23", autonomousCookie)).vehicle.model, "Modelo Exemplo");
  assert.equal(callCount("ABC1D23"), 1);
  assert.equal((await lookup("TST1A23", autonomousCookie)).vehicle.model, "Modelo conferido");
  assert.equal((await lookup("TST2A34", employeeCookie)).vehicle.brand, "Marca Exemplo");
  assert.equal(callCount("TST2A34"), 0);
  assert.equal((await lookup("ABC6D78")).vehicle.model, "");
  assert.equal((await lookup("ABC7D89")).vehicle.model, "Modelo Bruto");
  assert.equal((await lookup("ABC2D34", employeeCookie)).homolog, true);
  assert.equal(callCount("ABC2D34"), 2);

  const startService = (plate, session = autonomousCookie) => lookup(plate, session, "start-service");
  const basic = await startService("sim1a23");
  assert.deepEqual(basic.vehicle, {
    plate: "SIM1A23", brand: "Marca Simples", model: "Modelo Simples", year: "2008", color: "Prata",
    source: "apibrasil-simples",
  });
  assert.deepEqual(calls.at(-1), {
    method: "POST", auth: "Bearer credencial-ficticia",
    body: { tipo: "agregados-simples", placa: "SIM1A23", homolog: false },
  });
  assert.equal((await startService("SIM1A23", employeeCookie)).source, "local");
  assert.equal(callCount("SIM1A23"), 1);
  const complete = await lookup("SIM1A23", autonomousCookie);
  assert.deepEqual(complete.vehicle.technicalDetails, technicalDetails);
  assert.equal(calls.at(-1).body.tipo, "veicular-agrupados");
  assert.equal(callCount("SIM1A23"), 2);
  const reused = await startService("TST1A23", employeeCookie);
  assert.equal(reused.source, "local");
  assert.equal(reused.vehicle.model, "Modelo Exemplo");
  assert.equal(reused.vehicle.technicalDetails, undefined);
  assert.equal(callCount("TST1A23"), 1);
  assert.equal((await startService("SIM2A34")).homolog, true);
  assert.equal((await startService("SIM2A34")).homolog, true);
  assert.equal(callCount("SIM2A34"), 2);
  assert.equal((await startService("SIM3A45")).upstreamStatus, 403);
  assert.equal(callCount("SIM3A45"), 1);
  assert.equal(calls.at(-1).body.tipo, "agregados-simples");

  const report = await fetch(base + "/api/admin/api-usage", { headers: { Cookie: cookie } });
  assert.equal(report.status, 200);
  const { entries } = await report.json();
  const apiBrasil = entries.filter((entry) => entry.provider === "apibrasil");
  const count = (outcome, model = "") => apiBrasil.find((entry) => entry.outcome === outcome && entry.model === model).count;
  assert.equal(apiBrasil.filter((entry) => entry.outcome !== "cache").reduce((sum, entry) => sum + entry.count, 0), calls.length);
  assert.equal(count("error"), 2);
  assert.equal(count("no_data"), 1);
  assert.equal(count("homologation"), 2);
  assert.equal(count("homologation", "agregados-simples"), 2);
  assert.equal(count("success", "agregados-simples"), 1);
  assert.ok(count("cache") > 0);
  assert.doesNotMatch(JSON.stringify(apiBrasil), /ABC1D23|credencial-ficticia/);
});
