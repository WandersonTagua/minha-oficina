const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("painel da TV interrompe consultas em segundo plano e atualiza ao voltar", async () => {
  let poll;
  let visibilityChange;
  let requests = 0;
  let resolveFetch;
  const element = { addEventListener() {}, replaceChildren() {}, append() {}, classList: { toggle() {} }, style: {} };
  const document = {
    hidden: false,
    querySelector: () => element,
    querySelectorAll: () => [],
    createElement: () => ({ ...element, style: {} }),
    addEventListener: (name, callback) => { if (name === "visibilitychange") visibilityChange = callback; },
  };
  const context = vm.createContext({
    document, window: { location: { search: "" } }, URL,
    fetch: () => { requests += 1; return new Promise((resolve) => { resolveFetch = resolve; }); },
    setInterval: (callback) => { poll = callback; }, setTimeout, clearTimeout,
  });
  vm.runInContext(fs.readFileSync(require.resolve("../tv.js"), "utf8"), context);
  assert.equal(requests, 1);
  void poll();
  assert.equal(requests, 1);
  resolveFetch({ ok: true, json: async () => ({ tv: { playlist: [], queue: [] }, organization: {} }) });
  await new Promise((resolve) => setImmediate(resolve));
  document.hidden = true;
  await poll();
  assert.equal(requests, 1);
  document.hidden = false;
  visibilityChange();
  assert.equal(requests, 2);
  resolveFetch({ ok: true, json: async () => ({ tv: { playlist: [], queue: [] }, organization: {} }) });
});
