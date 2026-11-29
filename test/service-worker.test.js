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
