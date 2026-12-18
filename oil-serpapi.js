// A chave só vai para o servidor do SerpApi. As URLs e os dados da conta
// contêm credenciais e não devem sair desta função, nem nos erros do fetch.
async function requestSerpApi(path, apiKey, params = {}) {
  const url = new URL(path, "https://serpapi.com");
  url.search = new URLSearchParams({ ...params, api_key: apiKey });
  const response = await fetch(url.href, {
    redirect: "error",
    signal: AbortSignal.timeout(path === "/account.json" ? 5000 : 12000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    console.warn("Pesquisa de óleo: SerpApi HTTP", response.status);
    return null;
  }
  const data = await response.json();
  return data?.error ? null : data;
}

async function searchFreeGoogle(vehicle, apiKey) {
  try {
    const account = await requestSerpApi("/account.json", apiKey);
    const free = [account?.plan_id, account?.plan_name].some((name) => /^free(?:[ _-]plan)?$/i.test(name));
    if (!free || !/^0(?:\.0+)?$/.test(String(account?.plan_monthly_price))) {
      return { notice: "Não foi possível confirmar o plano gratuito do SerpApi." };
    }
    if (!(Number(account.plan_searches_left) > 0)) {
      return { notice: "Sem saldo gratuito disponível no SerpApi." };
    }
    // Na busca, simplificar abreviações de versão usadas no cadastro. O Gemini
    // ainda recebe o modelo original completo para conferir a aplicação.
    const model = vehicle.motor ? vehicle.modelo : vehicle.modelo.replace(/\b(1)([02])T\b(?:\s+A\s+PR)?/i, "$1.$2 turbo");
    const query = [vehicle.marca, model, vehicle.anoModelo, vehicle.motor,
      "manual do proprietário óleo do motor capacidade com filtro litros"].filter(Boolean).join(" ");
    const data = await requestSerpApi("/search.json", apiKey, {
      engine: "google", q: query, google_domain: "google.com.br", gl: "br", hl: "pt-br",
    });
    if (data?.search_metadata?.status !== "Success" || !Array.isArray(data.organic_results)) {
      return { notice: "O SerpApi não retornou resultados para esta pesquisa." };
    }
    const results = data.organic_results.slice(0, 10)
      .filter((entry) => typeof entry?.link === "string" && entry.link.startsWith("https://"))
      .map(({ title, link, snippet }) => ({
        url: link, title, content: typeof snippet === "string" && snippet.trim() ? snippet : title,
      })).filter((entry) => !JSON.stringify(entry).includes(apiKey));
    return { results };
  } catch {
    return { notice: "Não foi possível acessar o SerpApi agora." };
  }
}

module.exports = { searchFreeGoogle };
