// Executar localmente. Não grava chave, placa, dados de conta ou ordens.
const { searchFreeGoogle } = require("../oil-serpapi");

function isTrackerManual(url) {
  if (!URL.canParse(url)) return false;
  const { hostname, pathname } = new URL(url);
  return /(^|\.)chevrolet\.com\.br$/.test(hostname)
    && /tracker/i.test(pathname) && /2026/.test(pathname) && /manual/i.test(pathname);
}

async function checkTracker() {
  const key = process.env.SERPAPI_API_KEY?.trim();
  if (!key) throw new Error("Chave ausente");
  const tracker = { brand: "CHEVROLET", model: "TRACKER 12T A PR", year: "2026" };
  if (!process.env.GEMINI_API_KEY?.trim() || !process.env.TAVILY_API_KEY?.trim()) {
    const { results, notice } = await searchFreeGoogle({
      marca: tracker.brand, modelo: tracker.model, anoModelo: tracker.year, motor: "",
    }, key);
    if (notice) {
      console.log(notice);
      process.exitCode = 1;
      return;
    }
    const manual = results.some(({ url }) => isTrackerManual(url));
    console.log(`Google via SerpApi: ${results.length} resultados HTTPS. Manual Tracker 2026 da Chevrolet: ${manual ? "encontrado" : "não identificado"}.`);
    console.log("Teste somente da busca. A análise do Gemini exige as chaves do Gemini e do Tavily.");
    return;
  }
  // Mostrar no formulário só o resultado, sem mensagens operacionais das APIs.
  console.info = () => {};
  const { researchEngineOil } = require("../oil-research");
  const { body } = await researchEngineOil({ ...tracker, googleSearch: true }, "teste-tracker", () => {});
  console.log(body.text || body.notice || body.error || "Sem resposta.");
  if (!body.serpApi || !body.text) {
    process.exitCode = 1;
    return;
  }
  const cited = body.sources.some(({ uri }) => isTrackerManual(uri));
  console.log(cited ? "Manual da Chevrolet citado." : "Manual da Chevrolet não citado.");
  if (!/^Capacidade com troca do filtro: 4(?:[.,]0+)? L$/m.test(body.text)) {
    console.log("A quantidade com filtro não foi confirmada ou diverge do manual.");
    process.exitCode = 1;
  } else {
    console.log("Quantidade com filtro de acordo com o manual da Tracker 1.2 Turbo 2026.");
  }
  if (!cited || body.partial) {
    if (body.partial) console.log("Resultado parcial. Confira as fontes.");
    process.exitCode = 1;
  }
}

checkTracker().catch(() => {
  console.error("Não foi possível concluir o teste. Confira as chaves locais e a conexão.");
  process.exitCode = 1;
});
