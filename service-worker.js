const CACHE_PREFIX = "minha-oficina-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v134`;
const APP_SHELL = [
  "/",
  "/index.html",
  "/styles.css?v=122",
  "/styles.css?v=46",
  "/sales-tickets.js?v=2",
  "/app.js?v=125",
  "/tv",
  "/tv.html",
  "/tv.css?v=46",
  "/tv.js?v=46",
  "/manifest.webmanifest?v=46",
  "/favicon.png?v=46",
  "/apple-touch-icon.png?v=46",
  "/icon-192.png?v=46",
  "/icon-512.png?v=46",
  "/icon-maskable.png?v=46",
  "/termos",
  "/privacidade",
];
const shellPaths = new Set(APP_SHELL.map((entry) => entry.split("?")[0]));

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

async function fetchShell(request, url, fallback) {
  const response = await fetch(request).catch(() => null);
  const contentType = response?.headers.get("Content-Type") || "";
  const expectedContent = request.destination === "script" ? /javascript/i.test(contentType)
    : request.destination === "style" ? /text\/css/i.test(contentType) : true;
  if (response?.ok && expectedContent) {
    if (APP_SHELL.includes(url.pathname + url.search)) {
      await caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone())).catch(() => {});
    }
    return response;
  }
  if (response && response.status >= 400 && response.status < 500) return response;
  const cached = await caches.match(fallback).catch(() => null);
  return cached || (expectedContent && response) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const invite = request.mode === "navigate" && url.pathname.startsWith("/cadastro/");
  if (!invite && !shellPaths.has(url.pathname)) return;
  const fallback = invite ? "/" : request.mode === "navigate" ? url.pathname : request;
  event.respondWith(fetchShell(request, url, fallback));
});

async function playAlertInForeground(data) {
  if (!["dispatched", "approved"].includes(data.sound) || !data.recipientId || !data.serviceId) return false;
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const openApp = windows.find((client) => {
    const url = new URL(client.url);
    return client.focused && client.visibilityState === "visible" && url.origin === self.location.origin
      && ["/", "/index.html"].includes(url.pathname);
  });
  if (!openApp) return false;
  const channel = new MessageChannel();
  let timeout;
  const played = new Promise((resolve) => {
    timeout = setTimeout(() => resolve(false), 350);
    channel.port1.onmessage = (event) => resolve(event.data === true);
  });
  try {
    openApp.postMessage({
      type: "play-service-alert",
      recipientId: data.recipientId,
      serviceId: data.serviceId,
      sound: data.sound,
      approvedAt: data.approvedAt,
    }, [channel.port2]);
    return await played;
  } finally {
    clearTimeout(timeout);
    channel.port1.close();
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "Minha Oficina";
  const options = {
    body: data.body || "Você recebeu uma atualização da oficina.",
    icon: "/icon-192.png?v=46",
    badge: "/icon-192.png?v=46",
    data: {
      url: data.url || "/",
      serviceId: data.serviceId || "",
    },
  };
  if (data.alert === true) options.silent = false;
  event.waitUntil(playAlertInForeground(data).catch(() => false).then((played) => {
    if (played) options.silent = true;
    return self.registration.showNotification(title, options);
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const target = new URL(url, self.location.origin);
      const existing = clients.find((client) => {
        const page = new URL(client.url);
        return page.origin === target.origin && (page.pathname === target.pathname
          || (target.pathname === "/" && page.pathname === "/index.html"));
      });
      if (existing) {
        existing.postMessage({ type: "refresh-services" });
        return existing.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
