import { test } from "node:test";
import assert from "node:assert/strict";
import { stageCommand, parseWarnings } from "../lib/stages.mjs";

test("maps stages to pipeline scripts", () => {
  assert.match(stageCommand("roughcut", "s").join(" "), /pipeline\/roughcut\.mjs s$/);
  assert.match(stageCommand("render-preview", "s").join(" "), /pipeline\/render\.mjs s --preview$/);
  assert.match(stageCommand("render-final", "s").join(" "), /pipeline\/render\.mjs s$/);
  assert.match(stageCommand("ingest", "s", { video: "/v.mp4", pack: "product-dark" }).join(" "), /ingest\.mjs \/v\.mp4 --slug s --creator me --pack product-dark$/);
  assert.throws(() => stageCommand("rm", "s"), /unknown stage/);
});

test("extracts ⚠ warnings", () => {
  assert.deepEqual(parseWarnings("built\n⚠ no logo for X — monogram used\nok\n⚠ y"), ["no logo for X — monogram used", "y"]);
});
