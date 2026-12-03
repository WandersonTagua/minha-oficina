const { setTimeout: wait } = require("node:timers/promises");

const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
const primaryGeminiModel = "gemini-3.1-flash-lite";
const fallbackGeminiModel = "gemini-3.5-flash-lite";
const pendingExplanations = new Map();
let recentRequests = [];

const instructions = [
  "Explique o código de falha OBD-II recebido em português do Brasil para um mecânico.",
  "Descreva o significado e o sistema envolvido, liste até três causas possíveis e até três verificações iniciais, com frases curtas.",
  "Se o significado depender do fabricante ou você não puder confirmá-lo, diga isso no significado, deixe as causas vazias e oriente a consultar a documentação técnica do veículo.",
  "Trate as causas como hipóteses. Evite indicar troca de peças ou afirmar que o veículo pode circular com segurança.",
].join(" ");

const listSchema = { type: "array", items: { type: "string" }, maxItems: 3 };
const responseSchema = {
  type: "object",
  properties: { meaning: { type: "string" }, causes: listSchema, checks: listSchema },
  required: ["meaning", "causes", "checks"],
};

function cleanList(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === "string" && item.trim())
    .slice(0, 3).map((item) => item.trim().slice(0, 300));
}

async function requestGemini(code, model, reportUsage) {
  const unavailable = { status: 502, body: { error: "Não foi possível concluir a consulta à Minha Oficina AI. Tente novamente." } };
  const temporary = {
    status: 503,
    body: { error: "A Minha Oficina AI está temporariamente indisponível. Tente de novo em instantes." },
    retryable: true,
  };
  let response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiApiKey },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ parts: [{ text: code }] }],
        generationConfig: {
          maxOutputTokens: 1024,
          thinkingConfig: { thinkingLevel: "MINIMAL" },
          responseMimeType: "application/json",
          responseJsonSchema: responseSchema,
        },
      }),
    });
  } catch (error) {
    console.warn("Consulta OBD2: falha de conexão com o Gemini", model, error?.name === "TimeoutError" ? "timeout" : "rede");
    return temporary;
  }

  if (!response.ok) {
    console.warn("Consulta OBD2: HTTP recebido do Gemini", model, response.status);
    await response.body?.cancel().catch(() => {});
    if (response.status === 429) {
      return { status: 429, body: { error: "A Minha Oficina AI atingiu o limite de consultas. Tente mais tarde." } };
    }
    if ([500, 502, 503, 504].includes(response.status)) return temporary;
    return unavailable;
  }

  try {
    const data = await response.json();
    reportUsage(data?.usageMetadata);
    const candidate = data.candidates?.[0];
    if (candidate?.finishReason !== "STOP") {
      const reason = candidate?.finishReason;
      const safeReason = typeof reason === "string" && /^[A-Z_]{1,40}$/.test(reason) ? reason : "sem resposta";
      console.warn("Consulta OBD2: resposta sem conclusão", model, safeReason);
      if (reason === "MAX_TOKENS" || (!reason && !data.promptFeedback?.blockReason)) {
        return { ...unavailable, retryable: true };
      }
      return unavailable;
    }
    const text = candidate.content?.parts?.filter((part) => !part.thought).map((part) => part.text || "").join("");
    const result = JSON.parse(text || "{}");
    if (typeof result?.meaning !== "string" || !result.meaning.trim()) {
      console.warn("Consulta OBD2: resposta sem explicação", model);
      return { ...unavailable, retryable: true };
    }
    return {
      status: 200,
      body: { code, meaning: result.meaning.trim().slice(0, 500), causes: cleanList(result.causes), checks: cleanList(result.checks) },
    };
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      console.warn("Consulta OBD2: tempo esgotado ao ler resposta", model);
      return temporary;
    }
    console.warn("Consulta OBD2: resposta inválida do Gemini", model);
    return { ...unavailable, retryable: true };
  }
}

async function askGemini(code, recordUsage) {
  const attempt = async (model) => {
    const at = new Date();
    let usage;
    const result = await requestGemini(code, model, (metadata) => { usage = metadata; });
    await recordUsage({ provider: "gemini", model, outcome: result.status === 200 ? "success" : "error", at, usage });
    return result;
  };
  const result = await attempt(primaryGeminiModel);
  if (!result.retryable) return result;
  await wait(900 + Math.floor(Math.random() * 300));
  return attempt(fallbackGeminiModel);
}

async function loadExplanation(code, userId, storage, recordUsage) {
  const existing = await storage.readObdExplanation(code);
  if (existing) {
    await recordUsage({ provider: "gemini", outcome: "cache" });
    return { status: 200, body: existing };
  }
  if (!geminiApiKey) {
    return { status: 503, body: { error: "A consulta OBD2 ainda não foi configurada neste ambiente." } };
  }

  const now = Date.now();
  recentRequests = recentRequests.filter((request) => now - request.at < 60_000);
  if (recentRequests.length >= 5 || recentRequests.filter((request) => request.userId === userId).length >= 2) {
    return { status: 429, body: { error: "Muitas consultas OBD2. Aguarde um minuto e tente novamente." } };
  }
  recentRequests.push({ userId, at: now });
  const result = await askGemini(code, recordUsage);
  if (result.status !== 200) return result;
  return { status: 200, body: await storage.saveObdExplanation(code, result.body) };
}

async function explainObdCode(value, userId, storage, recordUsage) {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^[PBCU][0-3][0-9A-F]{3}$/.test(code)) {
    return { status: 400, body: { error: "Digite um código OBD2 de 5 caracteres, como P0300." } };
  }

  const pending = pendingExplanations.get(code);
  if (pending) {
    const result = await pending;
    if (result.status === 200) await recordUsage({ provider: "gemini", outcome: "cache" });
    return result;
  }
  const result = loadExplanation(code, userId, storage, recordUsage);
  pendingExplanations.set(code, result);
  try {
    return await result;
  } finally {
    pendingExplanations.delete(code);
  }
}

module.exports = { explainObdCode };
