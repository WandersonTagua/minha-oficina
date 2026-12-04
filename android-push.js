const fs = require("node:fs");
const { GoogleAuth } = require("google-auth-library");

const keyFile = process.env.FIREBASE_SERVICE_ACCOUNT_FILE || "/etc/secrets/firebase-service-account.json";
let credentials;
try {
  credentials = JSON.parse(fs.readFileSync(keyFile, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") console.warn("Notificação Android: arquivo de credencial indisponível ou inválido");
}
const enabled = credentials?.type === "service_account" && Boolean(
  credentials.project_id && credentials.client_email && credentials.private_key,
);
const auth = enabled ? new GoogleAuth({
  credentials,
  scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
}) : null;

async function send(token, { sound, serviceId }) {
  if (!auth) return "failed";
  try {
    const client = await auth.getClient();
    await client.request({
      method: "POST",
      url: `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(credentials.project_id)}/messages:send`,
      data: { message: { token, data: { sound, serviceId }, android: { priority: "HIGH", ttl: "300s" } } },
      timeout: 5000,
      retry: false,
    });
    return "sent";
  } catch (error) {
    const details = error.response?.data?.error?.details;
    if (Array.isArray(details) && details.some((detail) => detail.errorCode === "UNREGISTERED")) return "unregistered";
    console.warn("Notificação Android: falha no envio", error.response?.status || error.code || "indisponível");
    return "failed";
  }
}

module.exports = { enabled, send };
