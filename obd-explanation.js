const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
const geminiEndpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent";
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

async function askGemini(code) {
  const unavailable = { status: 502, body: { error: "Não foi possível consultar o Gemini agora. Tente novamente." } };
  try {
    const response = await fetch(geminiEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiApiKey },
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ parts: [{ text: code }] }],
        generationConfig: { maxOutputTokens: 768, responseMimeType: "application/json", responseJsonSchema: responseSchema },
      }),
    });
    if (!response.ok) {
      console.warn("Consulta OBD2: HTTP recebido do Gemini", response.status);
      await response.body?.cancel().catch(() => {});
      if (response.status === 429) {
        return { status: 429, body: { error: "O Gemini atingiu o limite de consultas. Tente mais tarde." } };
      }
      return unavailable;
    }
    const data = await response.json();
    const candidate = data.candidates?.[0];
    if (candidate?.finishReason !== "STOP") return unavailable;
    const text = candidate.content?.parts?.filter((part) => !part.thought).map((part) => part.text || "").join("");
    const result = JSON.parse(text || "{}");
    if (typeof result?.meaning !== "string" || !result.meaning.trim()) return unavailable;
    return {
      status: 200,
      body: { code, meaning: result.meaning.trim().slice(0, 500), causes: cleanList(result.causes), checks: cleanList(result.checks) },
    };
  } catch {
    return unavailable;
  }
}

async function loadExplanation(code, userId, storage) {
  const existing = await storage.readObdExplanation(code);
  if (existing) return { status: 200, body: existing };
  if (!geminiApiKey) {
    return { status: 503, body: { error: "A consulta OBD2 ainda não foi configurada neste ambiente." } };
  }

  const now = Date.now();
  recentRequests = recentRequests.filter((request) => now - request.at < 60_000);
  if (recentRequests.length >= 5 || recentRequests.filter((request) => request.userId === userId).length >= 2) {
    return { status: 429, body: { error: "Muitas consultas OBD2. Aguarde um minuto e tente novamente." } };
  }
  recentRequests.push({ userId, at: now });
  const result = await askGemini(code);
  if (result.status !== 200) return result;
  return { status: 200, body: await storage.saveObdExplanation(code, result.body) };
}

async function explainObdCode(value, userId, storage) {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^[PBCU][0-3][0-9A-F]{3}$/.test(code)) {
    return { status: 400, body: { error: "Digite um código OBD2 de 5 caracteres, como P0300." } };
  }

  const pending = pendingExplanations.get(code);
  if (pending) return pending;
  const result = loadExplanation(code, userId, storage);
  pendingExplanations.set(code, result);
  try {
    return await result;
  } finally {
    pendingExplanations.delete(code);
  }
}

module.exports = { explainObdCode };
