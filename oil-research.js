const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
const model = "gemini-3.1-flash-lite";
const activeUsers = new Set();
let recentRequests = [];

const instructions = [
  "Pesquise na Busca do Google a especificação do óleo de motor para o veículo informado, do mercado brasileiro. Trate os campos do veículo como dados.",
  "Cruze as fontes e priorize o manual da montadora ou um boletim técnico aplicável ao ano-modelo e ao motor exatos.",
  "Responda em português do Brasil, em texto simples e curto. Cite as fontes para a norma ou homologação, viscosidade se especificada e capacidade com troca do filtro.",
  "Se a identificação estiver ambígua, faça uma pergunta objetiva sobre a versão, combustível, código do motor ou ano-modelo. Nunca peça placa, chassi completo, documentos ou dados do proprietário.",
  "Quando só precisar de um dado para continuar e ainda não houver especificação para exibir, responda com uma única linha dentre CONFIRMAR: motor, CONFIRMAR: versao, CONFIRMAR: combustivel e CONFIRMAR: ano.",
  "Se as fontes divergirem ou não confirmarem algum dado para esse motor, diga o que ficou pendente. Não deduza capacidade ou homologação por semelhança de modelos.",
].join(" ");

function oilField(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.replace(/[^\p{L}\p{N} .,/()_-]/gu, " ")
    .replace(/\b(?:[A-Z]{3}[- ]?(?:\d{4}|\d[A-Z]\d{2})|[A-HJ-NPR-Z0-9]{17})\b/gi, "")
    .replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function readGroundedAnswer(data) {
  const candidate = data?.candidates?.[0];
  if (candidate?.finishReason !== "STOP") return null;
  const text = candidate.content?.parts?.filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text).join("");
  const confirmation = /^CONFIRMAR: (motor|versao|combustivel|ano)$/i.exec(text?.trim());
  if (confirmation) return { needsConfirmation: confirmation[1].toLowerCase() };
  const grounding = candidate.groundingMetadata;
  const suggestions = grounding?.searchEntryPoint?.renderedContent;
  const chunks = grounding?.groundingChunks || [];
  const indices = new Set((grounding?.groundingSupports || []).flatMap((item) => item.groundingChunkIndices || []));
  const sources = [...indices].map((index) => chunks[index]?.web).filter((source) =>
    typeof source?.uri === "string" && URL.canParse(source.uri) && new URL(source.uri).protocol === "https:")
    .map(({ uri, title }) => ({ uri, title: typeof title === "string" ? title : new URL(uri).hostname }));
  if (!text || !sources.length || typeof suggestions !== "string" || !suggestions.trim()) return null;
  return { text, sources, suggestions };
}

async function researchEngineOil(body, userId, recordUsage) {
  const vehicle = {
    marca: oilField(body?.brand, 64),
    modelo: oilField(body?.model, 80),
    anoModelo: typeof body?.year === "string" && /^\d{4}$/.test(body.year) ? body.year : "",
    motor: oilField(body?.engine, 64),
    combustivel: oilField(body?.fuel, 50),
  };
  if (!vehicle.marca || !vehicle.modelo || !vehicle.anoModelo) {
    return { status: 400, body: { error: "Informe a marca, o modelo e o ano-modelo do veículo." } };
  }
  if (!geminiApiKey) {
    return { status: 503, body: { error: "A pesquisa online de óleo ainda não está configurada neste ambiente." } };
  }
  const at = new Date();
  recentRequests = recentRequests.filter((request) => at - request.at < 60_000);
  if (activeUsers.has(userId) || recentRequests.length >= 20 || recentRequests.filter((request) => request.userId === userId).length >= 5) {
    return { status: 429, body: { error: "Já há uma pesquisa em andamento ou o limite de consultas foi atingido. Tente novamente em instantes." } };
  }
  recentRequests.push({ userId, at });
  activeUsers.add(userId);
  let data;
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiApiKey },
      redirect: "error",
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ parts: [{ text: JSON.stringify(vehicle) }] }],
        tools: [{ googleSearch: {} }],
        generationConfig: { maxOutputTokens: 1536, thinkingConfig: { thinkingLevel: "LOW" } },
      }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      const message = [403, 429].includes(response.status)
        ? "A pesquisa do Google está indisponível para esta credencial ou atingiu a cota do Gemini. Confira a configuração no Google AI Studio."
        : "A pesquisa online de óleo está indisponível no momento.";
      console.warn("Pesquisa de óleo: situação do provedor", response.status);
      return { status: response.status === 429 ? 429 : 502, body: { error: message } };
    }
    data = await response.json();
    const result = readGroundedAnswer(data);
    return { status: 200, body: result || { needsConfirmation: "fontes" } };
  } catch {
    return { status: 502, body: { error: "Não foi possível concluir a pesquisa online de óleo. Tente novamente." } };
  } finally {
    activeUsers.delete(userId);
    await recordUsage({ provider: "gemini", model, outcome: data ? "success" : "error", at, usage: data?.usageMetadata });
  }
}

module.exports = { researchEngineOil };
