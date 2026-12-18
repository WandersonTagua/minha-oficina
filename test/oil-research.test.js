const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
delete process.env.SERPAPI_API_KEY;

const gol2009 = { brand: "VW", model: "GOL 1.0", year: "2009", engine: "999 cm³", fuel: "ALCOOL / GASOLINA" };

test("Tracker 2026 reconhece substituição do filtro e não confunde outros volumes ou exclusões", async (context) => {
  process.env.GEMINI_API_KEY = "teste";
  process.env.TAVILY_API_KEY = "teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const vehicle = { brand: "CHEVROLET", model: "TRACKER 12T A PR", year: "2026" };
  let quote, prefix, suffix;
  context.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/search")) {
      const request = JSON.parse(options.body);
      assert.equal(request.search_depth, "basic");
      if (request.include_domains) return Response.json({ results: [] });
      assert.equal(request.max_results, 12);
      const results = Array.from({ length: 6 }, (_, i) => ({ url: "https://example.com/" + i, content: "Outro veículo" }));
      results.push({ url: "https://www.chevrolet.com.br/manual/tracker/2026.pdf", content: prefix + quote + suffix });
      return Response.json({ results });
    }
    if (url.endsWith("/extract")) return Response.json({ results: [] });
    const findings = [{ field: "capacidade", value: "4,00 L", quote, sourceId: 1 }];
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{
      text: JSON.stringify({ status: "parcial", findings }),
    }] } }] });
  });
  const check = async (line, before = "", after = "") => {
    quote = line;
    prefix = before;
    suffix = after;
    return (await researchEngineOil(vehicle, line, async () => {})).body;
  };
  for (const line of [
    "Óleo do motor (incluindo a substituição do filtro) para 1.2 T 4.00 L",
    "Quantidade de óleo no cárter do motor: 3,75 litros (1.0T) e 4,00 litros (1.2T) (incluindo substituição dos filtros)",
    "Óleo do motor com filtro novo: 4,00 L", "Motor 1.2, filtro incluso: 4,00 L",
    "Óleo de motor c/ filtro: 4,00 L", "Óleo do motor inclusive o ﬁltro: 4,00 L",
  ]) assert.equal((await check(line)).text, "Capacidade com troca do filtro: 4,00 L", line);
  const volume = "Óleo do motor 1.2 T 4,00 L";
  assert.match((await check(volume, "", " (incluindo a substituição do filtro)")).text, /^Capacidade com troca/);
  assert.match((await check(volume, "1.0 T com filtro 3,75 L ")).text, /^Quantidade de referência/);
  assert.match((await check(volume + " com filtro de ar")).text, /^Quantidade de referência/);
  for (const negative of ["sem filtro", "sem substituição do filtro", "não inclui a troca do filtro", "filtro não incluso", "s/ filtro", "não incluído o filtro"]) {
    assert.equal((await check(volume + " " + negative)).needsConfirmation, "fontes", negative);
  }
});

test("Google Search usa identificação técnica, exige fontes e preserva a alternativa sem faturamento", async (context) => {
  process.env.GEMINI_API_KEY = "teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const sources = [{ uri: "https://example.com/manual", title: "Manual" }];
  const suggestions = "<div>Pesquisa</div>";
  const usage = [];
  let calls = 0;
  context.mock.method(globalThis, "fetch", async (url, options) => {
    assert.match(url, /gemini-2\.5-flash-lite:generateContent$/);
    assert.deepEqual(JSON.parse(options.body).tools, [{ googleSearch: {} }]);
    assert.doesNotMatch(options.body, /TST1A23|9BWZZZ|pessoa@/);
    if (++calls === 3) return new Response(null, { status: 403 });
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "Resposta" }] },
      groundingMetadata: { searchEntryPoint: { renderedContent: suggestions }, groundingChunks: [{ web: sources[0] }],
        groundingSupports: calls === 1 ? [{ groundingChunkIndices: [0] }] : [] },
    }] });
  });
  const lookup = () => researchEngineOil({ ...gol2009, googleSearch: true, plate: "TST1A23",
    engine: "1.0 9BWZZZ3779T123456 TST1A23", email: "pessoa@example.com" }, "google", (entry) => usage.push(entry));
  assert.deepEqual((await lookup()).body, { text: "Resposta", sources, suggestions });
  for (let i = 0; i < 2; i++) {
    const { body } = await lookup();
    assert.equal(new URL(body.searchUrl).hostname, "www.google.com");
    assert.doesNotMatch(body.searchUrl, /TST1A23|9BWZZZ|pessoa/);
    assert.equal(body.text, undefined);
  }
  assert.deepEqual(usage.map(({ outcome }) => outcome), ["success", "success", "error"]);
});

test("Gol 2009 mantém a norma do manual e avisa das quantidades divergentes quando a busca não encontra o grupo 17", async (context) => {
  process.env.GEMINI_API_KEY = "teste";
  process.env.TAVILY_API_KEY = "teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const searches = [];
  let officialCapacity = "";
  context.mock.method(globalThis, "fetch", async (url, options) => {
    const request = JSON.parse(options.body);
    if (url.endsWith("/search")) {
      searches.push(request.query);
      return Response.json({ results: !officialCapacity ? [] : [{
        url: "https://www.vw.com.br/manual-gol-2009.pdf", title: "Manual Gol 2009", content: officialCapacity,
      }] });
    }
    if (url.endsWith("/extract")) return Response.json({ results: [] });
    const { searchResults } = JSON.parse(request.contents[0].parts[0].text);
    const findings = officialCapacity
      ? [{ field: "capacidade", value: "3,21 L", quote: officialCapacity, sourceId: 1 }]
      : [{ field: "norma", value: "VW 502 00", quote: searchResults[0].excerpt, sourceId: 1 }];
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{
      text: JSON.stringify({ status: "parcial", findings }),
    }] } }] });
  });
  const lookup = () => researchEngineOil(gol2009, "gol-2009", async () => {});
  const { body } = await lookup();
  assert.match(searches[1], /capacidade de óleo do motor em litros/);
  assert.equal(body.partial, true);
  assert.match(body.text, /Norma: VW 502 00/);
  assert.match(body.text, /Se for o Gol G5 1\.0/);
  assert.match(body.text, /3,3 L com filtro/);
  assert.match(body.text, /3,5 L.*sem indicação sobre o filtro/);
  assert.match(body.text, /fontes divergem/);
  assert.doesNotMatch(body.text, /Capacidade com troca do filtro:/);
  assert.equal(body.sources.length, 3);

  officialCapacity = "Quantidade de óleo do motor com troca do filtro: 3,21 L.";
  const preferred = await lookup();
  assert.equal(preferred.body.text, "Capacidade com troca do filtro: 3,21 L");
  assert.equal(preferred.body.sources.length, 1);
});

test("referências do Gol G5 2009 exigem motor compatível e não dependem de consultas externas", async (context) => {
  process.env.TAVILY_API_KEY = "";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const requests = context.mock.method(globalThis, "fetch", () => assert.fail("consulta externa"));
  const lookup = (changes) => researchEngineOil({ ...gol2009, ...changes }, "teste", async () => {});
  const { body } = await lookup({ model: "VW/Gol G5", engine: "1.0 CCNA" });
  assert.match(body.text, /Quantidades de referência para o Gol G5/);
  assert.equal(body.partial, true);
  assert.equal(body.verifiedManual, undefined);
  for (const changes of [
    { model: "Gol G4 1.0" }, { engine: "1.6" }, { model: "Gol", engine: "" },
    { year: "2010" }, { model: "Golf 1.0" }, { fuel: "Diesel" },
  ]) assert.equal((await lookup(changes)).status, 503);
  assert.equal(requests.mock.callCount(), 0);
});

test("busca ampliada seleciona ficha técnica com modelo, motor e intervalo de anos compatíveis", async (context) => {
  process.env.GEMINI_API_KEY = "teste";
  process.env.TAVILY_API_KEY = "teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const rows = ["Gol 1.0 2008–2012", "Golf 1.0 2008–2012", "Gol 1.6 2008–2012", "Gol 1.0 2011–2014"];
  const quote = "Quantidade de óleo no cárter: 3,21 L.";
  let titles;
  context.mock.method(globalThis, "fetch", async (url, options) => {
    const request = JSON.parse(options.body);
    if (url.endsWith("/search")) return Response.json({ results: request.include_domains ? [] :
      rows.map((row, i) => ({
        title: "Ficha técnica " + row, url: "https://example.com/ficha/" + i, content: quote,
      })) });
    if (url.endsWith("/extract")) return Response.json({ results: [] });
    const { searchResults } = JSON.parse(request.contents[0].parts[0].text);
    titles = searchResults.map(({ title }) => title);
    const findings = [{ field: "capacidade", value: "3,21 L", quote, sourceId: 1 }];
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{
      text: JSON.stringify({ status: "parcial", findings }),
    }] } }] });
  });
  const { body } = await researchEngineOil({ ...gol2009, year: "2010" }, "teste-ficha", async () => {});
  assert.deepEqual(titles, ["Ficha técnica Gol 1.0 2008–2012"]);
  assert.match(body.text, /Quantidade de referência: 3,21 L/);
  assert.doesNotMatch(body.text, /Capacidade com troca do filtro/);
});

test("indica quantidade como referência quando a fonte não esclarece a troca do filtro", async (context) => {
  process.env.GEMINI_API_KEY = "chave-teste";
  process.env.TAVILY_API_KEY = "chave-teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const quote = "Gol 1.0 MPI EA111 2014 3,3 L 5W-40 VW 508 88.";
  context.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/search")) return Response.json({ results: [{
      url: "https://www.vw.com.br/lubrificantes/tabela.pdf", title: "Tabela de lubrificantes", content: quote,
    }] });
    if (url.endsWith("/extract")) return Response.json({ results: [] });
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({
      status: "confirmado", findings: [
        { field: "capacidade", value: "3,3 L", quote, sourceId: 1 },
        { field: "norma", value: "VW 508 88", quote, sourceId: 1 },
      ],
    }) }] } }] });
  });
  const result = await researchEngineOil({ brand: "VW", model: "Gol", year: "2014", engine: "1.0" }, "teste-sem-filtro", async () => {});
  assert.equal(result.body.partial, true);
  assert.match(result.body.text, /VW 508 88/);
  assert.match(result.body.text, /Quantidade de referência: 3,3 L \(a fonte não confirma se inclui a troca do filtro\)/);
  assert.doesNotMatch(result.body.text, /Capacidade com troca do filtro/);
});

test("aproveita resultados parciais quando Gemini pede mais fontes e encontra tabela oficial de vários modelos", async (context) => {
  process.env.GEMINI_API_KEY = "chave-teste";
  process.env.TAVILY_API_KEY = "chave-teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const table = "Tabela de lubrificantes Volkswagen Gol 2014. Quantidade de óleo do motor com troca do filtro: 1.0 TOTALFLEX 3,3 litros.";
  let supplied = false;
  context.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.endsWith("/search")) return Response.json({ results: [{
      url: "https://www.vw.com.br/lubrificantes/tabela.pdf", title: "Tabela de lubrificantes Volkswagen", content: table,
    }] });
    if (url.endsWith("/extract")) return Response.json({ results: [] });
    const request = JSON.parse(options.body);
    const { searchResults } = JSON.parse(request.contents[0].parts[0].text);
    supplied = searchResults.some((source) => source.excerpt.includes(table));
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({
      status: "fontes", findings: [{ field: "capacidade", value: "3,3 litros", quote: "Quantidade de óleo do motor com troca do filtro: 1.0 TOTALFLEX 3,3 litros.", sourceId: 1 }],
    }) }] } }] });
  });
  const result = await researchEngineOil({ brand: "VW", model: "Gol 1.0 City", year: "2014", engine: "1.0" }, "teste-fonte-parcial", async () => {});
  assert.equal(supplied, true);
  assert.equal(result.body.partial, true);
  assert.match(result.body.text, /Capacidade com troca do filtro: 3,3 L/);
  assert.equal(result.body.sources[0].uri, "https://www.vw.com.br/lubrificantes/tabela.pdf");
});

test("preserva capacidade com unidade no cabeçalho quando uma busca posterior retorna menos dados", async (context) => {
  process.env.GEMINI_API_KEY = "chave-de-teste";
  process.env.TAVILY_API_KEY = "chave-de-teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  let analysis = 0;
  let searches = 0;
  context.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/search")) return Response.json({ results: [{
      url: `https://www.fiat.com.br/manual-argo-2024-${++searches}.pdf`, title: "Manual Argo 2024",
      content: "Abastecimentos em litros. Motor 1.3. Cárter do motor e filtro 3,36. Norma Fiat 9.55535.",
    }] });
    if (url.endsWith("/extract")) return Response.json({ results: [] });
    analysis += 1;
    const findings = analysis === 1
      ? [{ field: "capacidade", value: "3.36 L", quote: "Cárter do motor e filtro 3,36", sourceId: 1 }]
      : [{ field: "norma", value: "Fiat 9.55535", quote: "Norma Fiat 9.55535.", sourceId: 1 }];
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ status: "parcial", findings }) }] } }] });
  });
  const result = await researchEngineOil({ brand: "Fiat", model: "Argo", year: "2024", engine: "1.3" }, "teste-capacidade", async () => {});
  assert.match(result.body.text, /Capacidade com troca do filtro: 3\.36 L/);
  assert.equal(result.body.partial, true);
});

test("pesquisa de óleo lê tabelas com ligaturas e aplica a unidade do cabeçalho", async (context) => {
  process.env.GEMINI_API_KEY = "chave-de-teste";
  process.env.TAVILY_API_KEY = "chave-tavily-de-teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const manual = {
    url: "https://www.fiat.com.br/manual-strada-2027-teste.pdf",
    title: "Manual da Strada 2027 de teste",
  };
  const capacity = "Cárter do motor e ﬁltro 3,5 3,4";
  const lubricant = "Motor 1.3 Flex: SAE 0W-20. Norma Fiat 9.55535 - classe GSX.";
  const findings = [
    { field: "viscosidade", value: "SAE 0W-20", quote: lubricant, sourceId: 1 },
    { field: "norma", value: "Fiat 9.55535 - classe GSX", quote: lubricant, sourceId: 1 },
    { field: "capacidade", value: "3,4", quote: capacity, sourceId: 1 },
  ];
  const calls = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(url);
    if (url === "https://api.tavily.com/search") {
      return Response.json({ results: [{
        ...manual,
        content: "Manual do proprietário da Strada.",
        raw_content: [
          "Abastecimentos em litros. MOTOR 1.0 | MOTOR 1.3", capacity,
          "Outras instruções do manual. ".repeat(60), lubricant,
        ].join("\n"),
      }] });
    }
    assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
    const { contents } = JSON.parse(options.body);
    const { searchResults } = JSON.parse(contents[0].parts[0].text);
    const excerpt = searchResults[0].excerpt.normalize("NFKC");
    const visibleFindings = findings.filter(({ quote }) => excerpt.includes(quote.normalize("NFKC")));
    const answer = { status: visibleFindings.length === 3 ? "confirmado" : "parcial", findings: visibleFindings };
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(answer) }] } }] });
  });
  const result = await researchEngineOil({
    brand: "Fiat", model: "FIAT/STRADA ENDURAN CS13", year: "2027", engine: "1.3 Firefly",
  }, "strada-test", async () => {});
  assert.equal(result.status, 200);
  assert.equal(result.body.partial, false);
  assert.match(result.body.text, /SAE 0W-20.*Fiat 9\.55535 - classe GSX.*3,4 L/s);
  assert.deepEqual(result.body.sources, [{ uri: manual.url, title: manual.title }]);
  assert.equal(calls.length, 2);
});

test("abre o manual que a busca encontrou quando o trecho inicial não contém a tabela", async (context) => {
  process.env.GEMINI_API_KEY = "chave-de-teste";
  process.env.TAVILY_API_KEY = "chave-tavily-de-teste";
  const modulePath = require.resolve("../oil-research");
  delete require.cache[modulePath];
  context.after(() => delete require.cache[modulePath]);
  const { researchEngineOil } = require(modulePath);
  const uri = "https://www.fiat.com.br/manual-argo-2024-teste.pdf";
  const capacity = "Cárter do motor e filtro 2,54 3,36 3,36";
  const lubricant = "Motor 1.3 Flex: SAE 0W-20, norma Fiat 9.55535 - classe GSX.";
  const calls = [];
  context.mock.method(globalThis, "fetch", async (url, { body }) => {
    const request = JSON.parse(body);
    calls.push(url);
    if (url.endsWith("/search")) {
      assert.deepEqual(request.include_domains, ["fiat.com.br"]);
      return Response.json({ results: [{ url: uri, title: "Manual Argo 2024", content: "Introdução e índice." }] });
    }
    if (url.endsWith("/extract")) {
      assert.deepEqual(request.urls, [uri]);
      assert.match(request.query, /1\.3/);
      return Response.json({ results: [{ url: uri, raw_content: `Abastecimentos em litros. ${capacity}\n${lubricant}` }] });
    }
    const { searchResults } = JSON.parse(request.contents[0].parts[0].text);
    assert.equal(searchResults.length, 1);
    assert.ok(searchResults[0].excerpt.includes(capacity));
    assert.match(request.systemInstruction.parts[0].text, /linha completa/);
    const findings = [
      { field: "viscosidade", value: "SAE 0W-20", quote: lubricant, sourceId: 1 },
      { field: "norma", value: "Fiat 9.55535 - classe GSX", quote: lubricant, sourceId: 1 },
      { field: "capacidade", value: "3,36", quote: capacity, sourceId: 1 },
    ];
    const text = JSON.stringify({ status: "confirmado", findings });
    return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] });
  });
  const result = await researchEngineOil({
    brand: "Fiat", model: "FIAT/ARGO TREKKING 1.3", year: "2024", engine: "1.3",
  }, "argo-test", async () => {});
  assert.equal(result.status, 200);
  assert.equal(result.body.partial, false);
  assert.match(result.body.text, /SAE 0W-20.*Fiat 9\.55535 - classe GSX.*3,36 L/s);
  assert.deepEqual(calls.slice(0, 2), ["https://api.tavily.com/search", "https://api.tavily.com/extract"]);
  assert.equal(calls.length, 3);
});

test("pesquisa de óleo exige Premium e usa as fontes do Tavily para a análise do Gemini", async (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "minha-oficina-oil-"));
  process.env.DATA_FILE = path.join(directory, "store.json");
  process.env.STORAGE_BACKEND = "file";
  process.env.GEMINI_API_KEY = "chave-de-teste";
  process.env.TAVILY_API_KEY = "chave-tavily-de-teste";
  process.env.VEHICLE_API_PROVIDER = "apibrasil-agrupados";
  process.env.VEHICLE_API_KEY = "chave-veicular-de-teste";
  process.env.VEHICLE_API_HOMOLOG = "false";
  const fetch = globalThis.fetch;
  const calls = [];
  const searches = [];
  const unavailableCalls = [];
  const chassisCalls = [];
  const chassis = "9BWZZZ3779T123456";
  const otherChassis = "9BWZZZ3779T654321";
  const evidence = "Cárter do motor e filtro: 2,50 L. Viscosidade SAE 5W-40, norma VW 502 00.";
  const answer = "Viscosidade: 5W-40\nNorma: VW 502 00\nCapacidade com troca do filtro: 2,50 L";
  const sources = [{ uri: "https://www.vw.com.br/manual-gol-2010-teste", title: "Manual do Gol 2010 de teste" }];
  context.mock.method(globalThis, "fetch", (url, options) => {
    if (url === "https://api.tavily.com/extract") return Promise.resolve(Response.json({ results: [] }));
    if (url === "https://api.tavily.com/search") {
      searches.push(options);
      const request = JSON.parse(options.body);
      if (request.exact_match && !/"[^"]+"/.test(request.query)) {
        return Promise.resolve(new Response(null, { status: 400 }));
      }
      if (searches.length === 5) return Promise.resolve(new Response(null, { status: 432 }));
      if (searches.length === 4) return Promise.resolve(Response.json({ results: [] }));
      return Promise.resolve(Response.json({ results: [
        { url: sources[0].uri, title: sources[0].title, content: "Trecho técnico do manual de teste.", raw_content: evidence },
        { url: "javascript:alert(1)", content: "Endereço inválido." },
        { url: "https://www.vw.com.br/manual-gol-2022", title: "Manual do Gol 2022", content: "Outra edição." },
        { url: sources[0].uri + "#duplicado", content: "Resultado duplicado." },
      ] }));
    }
    if (url === "https://gateway.apibrasil.io/api/v2/consulta/veiculos/credits") {
      chassisCalls.push(options);
      const query = JSON.parse(options.body);
      if (query.chassi === otherChassis) return Promise.resolve(new Response(null, { status: 402 }));
      return Promise.resolve(Response.json({
        error: false,
        data: {
          chassi: chassis, placa: "TST1A23", marca: "Volkswagen", modelo: "Gol", versao: "Trend",
          ano_modelo: 2010, motor_descricao: "1.0 EA111", combustivel: "Flex",
          numero_motor: "IDENTIFICADOR DO MOTOR", documento_faturado: "DADO PRIVADO",
        },
      }));
    }
    if (!url.startsWith("https://generativelanguage.googleapis.com/")) return fetch(url, options);
    if (searches.length === 2 && url.includes("/gemini-3.1-flash-lite:")) {
      unavailableCalls.push(options);
      return Promise.resolve(new Response(null, { status: 503 }));
    }
    calls.push(options);
    const text = JSON.stringify({
      status: calls.length === 1 ? "motor" : "confirmado",
      findings: calls.length === 2 ? [
        { field: "viscosidade", value: "5W-40", quote: evidence, sourceId: 1 },
        { field: "norma", value: "VW 502 00", quote: evidence, sourceId: 1 },
        { field: "capacidade", value: "2,50 L", quote: evidence, sourceId: 1 },
      ] : [{ field: "capacidade", value: "3,50 L", quote: "Cárter do motor e filtro: 3,50 L.", sourceId: 1 }],
    });
    return Promise.resolve(Response.json({
      usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 30, totalTokenCount: 150 },
      candidates: [{
        finishReason: "STOP",
        content: { parts: [{ text }] },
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
    brand: "Volkswagen", model: "Gol", year: "2010", plate: "ABC1D23", vin: "1HGBH41JXMN109186",
    engine: "1HGBH41JXMN109186 ABC-1234", ownerName: "Pessoa Teste", email: "cliente@example.com",
  };
  const owner = await login("owner");
  const free = await login("free");
  const premium = await login("premium");
  assert.equal((await lookup(details)).status, 401);
  assert.equal((await lookup(details, owner)).status, 403);
  assert.equal((await lookup(details, free)).status, 403);
  assert.equal((await lookup({ ...details, googleSearch: true }, free)).status, 403);
  assert.equal((await lookup({ ...details, year: "abc" }, premium)).status, 400);
  assert.equal((await identify({ plate: "TST1A23" })).status, 401);
  assert.equal((await identify({ plate: "TST1A23" }, free)).status, 403);
  assert.equal((await identify({ plate: "TST2B34" }, premium)).status, 400);
  const onix = await lookup({ brand: "Chevrolet", model: "Onix", year: "2024", engine: "1.0 turbo" }, premium);
  assert.equal(onix.status, 200);
  const onixAnswer = await onix.json();
  assert.equal(onixAnswer.verifiedManual, true);
  assert.equal(onixAnswer.partial, false);
  assert.match(onixAnswer.text, /SAE 5W-30.*dexos1.*3,75 L/s);
  assert.match(onixAnswer.sources[0].uri, /^https:\/\/meu\.chevrolet\.com\.br\/.*#page=282$/);
  const onixFromPlate = await lookup({
    brand: "GM", model: "CHEV/ONIX PLUS 10TAT", year: "2024", engine: "999 cm³", fuel: "Flex",
  }, premium);
  assert.deepEqual(await onixFromPlate.json(), onixAnswer);
  const fiestaFromPlate = { brand: "Ford", model: "FORD/FIESTA SEDAN1.6FLEX", year: "2013", engine: "1598 cm³" };
  const fiestaQuestion = await (await lookup(fiestaFromPlate, premium)).json();
  assert.equal(fiestaQuestion.needsConfirmation, "motor");
  assert.match(fiestaQuestion.confirmationPrompt, /Zetec Rocam 1\.6 8V ou Sigma 1\.6 16V/);
  assert.equal(fiestaQuestion.text, undefined);
  const fiestaAnswer = await (await lookup({ ...fiestaFromPlate, engine: "Zetec Rocam 1.6 8V" }, premium)).json();
  assert.equal(fiestaAnswer.verifiedManual, true);
  assert.match(fiestaAnswer.text, /SAE 5W-30.*WSS-M2C913-B.*4,1 L/s);
  assert.equal(fiestaAnswer.sources.length, 2);
  assert.equal(calls.length, 0);
  assert.equal(searches.length, 0);
  assert.equal(chassisCalls.length, 0);

  const ambiguous = await lookup(details, premium);
  assert.equal(ambiguous.headers.get("cache-control"), "no-store");
  assert.deepEqual(await ambiguous.json(), { needsConfirmation: "motor" });
  assert.doesNotMatch(calls[0].body, /ABC1D23|ABC-1234|1HGBH41JXMN109186|Pessoa Teste|cliente@example.com|chave-de-teste/);
  assert.doesNotMatch(searches[0].body, /ABC1D23|ABC-1234|1HGBH41JXMN109186|Pessoa Teste|cliente@example.com/);
  assert.equal(searches[0].headers.Authorization, "Bearer chave-tavily-de-teste");
  assert.equal(JSON.parse(searches[0].body).search_depth, "basic");
  assert.deepEqual(JSON.parse(searches[0].body).include_domains, ["vw.com.br"]);
  assert.equal(JSON.parse(calls[0].body).tools, undefined);
  assert.equal(chassisCalls.length, 0);

  const confirmations = await Promise.all([identify({ plate: "TST1A23" }, premium), identify({ chassis }, premium)]);
  const identification = { brand: "Volkswagen", model: "Gol Trend", year: "2010", engine: "1.0 EA111", fuel: "Flex" };
  for (const confirmation of confirmations) {
    assert.equal(confirmation.status, 200);
    assert.deepEqual(await confirmation.json(), { identification });
  }
  assert.equal(chassisCalls.length, 1);
  assert.equal(chassisCalls[0].headers.Authorization, "Bearer chave-veicular-de-teste");
  assert.deepEqual(JSON.parse(chassisCalls[0].body), { tipo: "agregados-chassi", chassi: chassis, homolog: false });
  assert.equal((await identify({ chassis: otherChassis }, premium)).status, 402);

  const resolved = await lookup(identification, premium);
  assert.deepEqual(await resolved.json(), { text: answer, sources, partial: false, suggestions: "" });
  assert.equal(searches.length, 2);
  assert.equal(unavailableCalls.length, 1);
  assert.equal(unavailableCalls[0].body, calls[1].body);
  assert.match(calls[1].body, /1\.0 EA111/);
  assert.doesNotMatch(calls[1].body, /9BW|TST1A23|IDENTIFICADOR DO MOTOR|DADO PRIVADO/);
  assert.doesNotMatch(searches[1].body, /9BW|TST1A23|IDENTIFICADOR DO MOTOR|DADO PRIVADO/);
  assert.deepEqual(JSON.parse(JSON.parse(calls[1].body).contents[0].parts[0].text).searchResults, [
    { id: 1, ...sources[0], official: true, excerpt: "Trecho técnico do manual de teste.\n[…]\n" + evidence },
  ]);
  assert.deepEqual(await (await lookup(details, premium)).json(), { needsConfirmation: "fontes" });
  assert.deepEqual(JSON.parse(searches[2].body).include_domains, ["vw.com.br"]);
  assert.equal(JSON.parse(searches[3].body).include_domains, undefined);
  assert.equal((await lookup(details, premium)).status, 429);
  assert.equal(calls.length, 3);

  const metrics = await fetch(origin + "/api/admin/api-usage", { headers: { Cookie: owner } });
  const { entries } = await metrics.json();
  assert.equal(entries.filter((item) => item.provider === "gemini").reduce((sum, item) => sum + item.totalTokens, 0), 450);
  assert.equal(entries.find((item) => item.model === "gemini-3.5-flash-lite").outcome, "success");
  assert.equal(entries.find((item) => item.model === "agregados-chassi" && item.outcome === "success").count, 1);
  assert.equal(entries.find((item) => item.model === "agregados-chassi" && item.outcome === "cache").count, 1);
});
