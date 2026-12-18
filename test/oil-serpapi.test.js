const assert = require("node:assert/strict");
const test = require("node:test");

process.env.SERPAPI_API_KEY = "serp-teste-privado";
process.env.GEMINI_API_KEY = "gemini-teste";
process.env.TAVILY_API_KEY = "tavily-teste";
const { researchEngineOil } = require("../oil-research");
const tracker = { brand: "CHEVROLET", model: "TRACKER 12T A PR", year: "2026" };
const free = { plan_id: "free", plan_monthly_price: 0, plan_searches_left: 250 };
const url = "https://www.chevrolet.com.br/manual/tracker/2026.pdf";
const row = "Óleo do motor (incluindo a substituição do filtro) para 1.2 T 4.00 L";
const grade = "Óleo recomendado para o motor: SAE 0W20, dexos 1.";
const manual = { url, title: "Manual Tracker 2026", content: row + " " + grade };
const answer = (findings, status) => Response.json({ candidates: [{ finishReason: "STOP",
  content: { parts: [{ text: JSON.stringify({ status, findings }) }] } }] });
const standard = { field: "norma", value: "dexos 1", quote: grade, sourceId: 1 };
const complete = () => answer([
  { field: "capacidade", value: "4,00 L", quote: row, sourceId: 1 },
  { field: "viscosidade", value: "SAE 0W20", quote: grade, sourceId: 1 }, standard,
], "confirmado");

test("Tracker: ampliação manual e automática usam uma busca Google BR e conferem o manual", async (context) => {
  const calls = [];
  context.mock.method(globalThis, "fetch", async (address, options) => {
    const target = new URL(address);
    calls.push(target.hostname + target.pathname);
    assert.doesNotMatch(decodeURIComponent(address) + options.body, /TST1A23|9BWZZZ|pessoa@/);
    if (target.hostname === "serpapi.com") {
      assert.equal(target.searchParams.get("api_key"), process.env.SERPAPI_API_KEY);
      assert.equal(options.redirect, "error");
      if (target.pathname === "/account.json") return Response.json(free);
      assert.equal(target.searchParams.get("engine"), "google");
      assert.equal(target.searchParams.get("gl"), "br");
      assert.match(target.searchParams.get("q"), /TRACKER 1\.2 turbo 2026.*com filtro/);
      return Response.json({ search_metadata: { status: "Success" }, organic_results: [
        { link: "https://example.org", title: "Anúncio", snippet: "Motor genérico" },
        { link: url, title: manual.title, snippet: "Tabela de capacidades" },
      ] });
    }
    assert.doesNotMatch(JSON.stringify(options), /serp-teste-privado/);
    if (target.pathname === "/search") return Response.json({ results: [] });
    if (target.pathname === "/extract") {
      assert.deepEqual(JSON.parse(options.body).urls, [url]);
      return Response.json({ results: [{ url, raw_content: manual.content }] });
    }
    assert.match(address, /gemini-3\.1-flash-lite:generateContent$/);
    assert.match(options.body, /TRACKER 12T A PR/);
    assert.doesNotMatch(options.body, /googleSearch/);
    return complete();
  });
  for (const googleSearch of [true, false]) {
    calls.length = 0;
    const result = await researchEngineOil({ ...tracker, googleSearch, plate: "TST1A23", chassis: "9BWZZZ3779T123456",
      email: "pessoa@example.com" }, "tracker", () => {});
    assert.equal(result.body.serpApi, true);
    assert.equal(result.body.partial, false);
    assert.match(result.body.text, /Capacidade com troca do filtro: 4,00 L/);
    assert.deepEqual(result.body.sources, [{ uri: url, title: manual.title }]);
    assert.doesNotMatch(JSON.stringify(result), /serp-teste-privado/);
    assert.deepEqual(calls.filter((name) => name.startsWith("serpapi.")), ["serpapi.com/account.json", "serpapi.com/search.json"]);
    assert.equal(calls.filter((name) => name.endsWith("/search")).length, googleSearch ? 0 : 2);
  }
});

test("poupa a cota se a fonte já confirma o volume ou falta identificar o motor", async (context) => {
  let ambiguous = false;
  const requests = [];
  context.mock.method(globalThis, "fetch", async (address) => {
    requests.push(new URL(address).hostname);
    if (address.endsWith("/search")) return Response.json({ results: [manual] });
    return ambiguous ? answer([], "motor") : complete();
  });
  assert.equal((await researchEngineOil(tracker, "manual", () => {})).body.partial, false);
  ambiguous = true;
  assert.equal((await researchEngineOil(tracker, "manual", () => {})).body.needsConfirmation, "motor");
  assert.equal(requests.includes("serpapi.com"), false);
});

test("bloqueia plano pago, saldo vazio, conta desconhecida e erro de autenticação antes da busca", async (context) => {
  const requests = [];
  let account;
  context.mock.method(globalThis, "fetch", async (address) => {
    requests.push(new URL(address).pathname);
    return account ? Response.json(account) : new Response(null, { status: 401 });
  });
  for (account of [{ ...free, plan_id: "paid" }, { ...free, plan_monthly_price: 25 },
    { ...free, plan_searches_left: 0 }, {}, null]) {
    const result = await researchEngineOil({ ...tracker, googleSearch: true }, "conta", () => {});
    assert.match(result.body.notice, /gratuito/);
    assert.doesNotMatch(JSON.stringify(result), /serp-teste-privado/);
  }
  assert.deepEqual(requests, Array(5).fill("/account.json"));
});

test("falha do SerpApi preserva a resposta parcial do Tavily", async (context) => {
  let searched = false;
  context.mock.method(globalThis, "fetch", async (address) => {
    if (address.endsWith("/search")) return Response.json({ results: [{ ...manual, content: grade }] });
    if (address.endsWith("/extract")) return Response.json({ results: [] });
    if (address.includes("/account.json")) return Response.json(free);
    if (address.includes("/search.json")) {
      searched = true;
      throw new Error(address);
    }
    return answer([standard], "parcial");
  });
  const result = await researchEngineOil(tracker, "falha", () => {});
  assert.ok(searched);
  assert.equal(result.body.text, "Norma: dexos 1");
  assert.equal(result.body.partial, true);
  assert.doesNotMatch(JSON.stringify(result), /serp-teste-privado/);
});
