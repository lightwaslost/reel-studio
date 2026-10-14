import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const root = new URL("../..", import.meta.url).pathname;
const probe = (key) => `import("./pipeline/lib/media.mjs").then(m => console.log(JSON.stringify(m.resolveSfx("/tmp", "${key}", "kit-fixture", { offline: true }))))`;
const run = (key) => JSON.parse(execFileSync("node", ["--input-type=module", "-e", probe(key)], { cwd: root, env: { ...process.env, REEL_PACKS_DIR: root + "pipeline/test/fixtures/packs" }, encoding: "utf8" }));

test("a key in the pack kit resolves to the kit file with sync and offset", () => {
  const hit = run("coin");
  assert.match(hit.path, /kit-fixture\/sfx\/kit-fixture-coin\.wav$/);
  assert.equal(hit.sync, 0.01);
  assert.equal(hit.gainOffsetDb, 2);
  assert.equal(hit.provider, "pack kit (mgaudio)");
  assert.equal(hit.kit, "kit-fixture");
});

test("a key not in the kit falls through (offline → null)", () => {
  assert.equal(run("whoosh"), null);
});
