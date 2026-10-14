import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function load() {
  const listeners = {};
  const window = { addEventListener: (k, f) => (listeners[k] = f), __hf: {} };
  const document = { readyState: "loading", addEventListener: (k, f) => (listeners["doc:" + k] = f), querySelectorAll: () => [], fonts: { ready: Promise.resolve() } };
  vm.runInNewContext(fs.readFileSync(new URL("../lib/mg-engine.js", import.meta.url), "utf8"), { window, document, console });
  return { MG: window.MG, window, listeners };
}

test("steps quantises to the frame grid", () => {
  const { MG } = load();
  assert.equal(MG.steps(0.49, 12), 5 / 12);
  assert.equal(MG.steps(0.5, 12), 6 / 12);
});

test("random is seeded and repeatable", () => {
  const { MG } = load();
  const a = MG.random(7), b = MG.random(7);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.notEqual(MG.random(8)(), MG.random(7)());
});

test("url points into the build's mg assets", () => {
  assert.equal(load().MG.url("tiles.png"), "assets/mg/tiles.png");
});

test("buildReady resolves after DOMContentLoaded and preloads", async () => {
  const { MG, window, listeners } = load();
  let loaded = false;
  MG.scene("x", { preload: async () => { loaded = true; return 1; }, draw() {} });
  listeners["doc:DOMContentLoaded"]();
  assert.equal(await window.__hf.buildReady.mg, true);
  assert.equal(loaded, true);
  assert.equal(MG.scenes.x.state, 1);
});
