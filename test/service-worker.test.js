const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("tocar na notificação atualiza a janela do app sem recarregar formulários", async () => {
  const listeners = new Map();
  const calls = [];
  const self = {
    location: { origin: "https://oficina.example" },
    addEventListener(type, listener) { listeners.set(type, listener); },
    clients: {
      async matchAll() {
        return [
          { url: "https://oficina.example/tv?org=teste" },
          {
            url: "https://oficina.example/index.html",
            postMessage(message) { calls.push(message.type); },
            async focus() { calls.push("focus"); },
            navigate() { assert.fail("O app aberto não deve ser recarregado."); },
          },
        ];
      },
      openWindow() { assert.fail("Já existe uma janela do app."); },
    },
  };
  const source = fs.readFileSync(path.join(__dirname, "../service-worker.js"), "utf8");
  vm.runInNewContext(source, { self, URL });
  let completed;
  listeners.get("notificationclick")({
    notification: { data: { url: "/" }, close() {} },
    waitUntil(promise) { completed = promise; },
  });
  await completed;
  assert.deepEqual(calls, ["refresh-services", "focus"]);
});

test("o service worker preserva o app salvo quando o servidor está indisponível", async () => {
  const origin = "https://oficina.example";
  const listeners = new Map();
  const writes = [];
  let network = new Response("Servidor iniciando", { status: 503 });
  const savedPage = new Response("Tela do aplicativo");
  const savedScript = new Response("const app = true;", { headers: { "Content-Type": "text/javascript" } });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../service-worker.js"), "utf8"), {
    self: { location: { origin }, addEventListener(type, listener) { listeners.set(type, listener); } },
    URL, Response,
    fetch: async () => network,
    caches: {
      async match(fallback) {
        return fallback === "/" ? savedPage : fallback.url?.endsWith("/app.js?v=88") ? savedScript : undefined;
      },
      async open() {
        return { async put(request) { writes.push(request.url); } };
      },
    },
  });
  const shellFetch = (pathname, destination, mode = "same-origin") => {
    let result;
    listeners.get("fetch")({
      request: { url: origin + pathname, method: "GET", destination, mode },
      respondWith(response) { result = response; },
    });
    return result;
  };
  assert.equal(await shellFetch("/?voltar=1", "document", "navigate"), savedPage);
  assert.deepEqual(writes, []);

  network = new Response("<html>Erro temporário</html>", { headers: { "Content-Type": "text/html" } });
  assert.equal(await shellFetch("/app.js?v=88", "script"), savedScript);
  assert.equal((await shellFetch("/styles.css?v=88", "style")).type, "error");
  assert.deepEqual(writes, []);

  network = new Response("const app = false;", { headers: { "Content-Type": "text/javascript" } });
  assert.equal(await shellFetch("/app.js?v=88", "script"), network);
  assert.deepEqual(writes, [origin + "/app.js?v=88"]);
  assert.equal(shellFetch("/api/auth/me", ""), undefined);
  assert.equal(shellFetch("/media/foto.png", "image"), undefined);
});
