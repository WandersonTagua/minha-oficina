const CACHE_NAME = "minha-oficina-shell-v65";
const APP_SHELL = [
  "/",
  "/index.html",
  "/styles.css?v=65",
  "/styles.css?v=46",
  "/app.js?v=64",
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

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || event.request.url.includes("/api/")) return;
  if (new URL(event.request.url).pathname.startsWith("/media/")) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("/"))),
  );
});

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
  event.waitUntil(self.registration.showNotification(title, options));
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
