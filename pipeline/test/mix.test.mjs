import assert from "node:assert/strict";
import { test } from "node:test";
import { cueSpace, mixSpec } from "../lib/mix.mjs";
import { pickVariant, thinCues, velocityDb } from "../lib/sound.mjs";

test("thinCues: a pair plays once; a long run keeps first, every other, and last (middle quieter)", () => {
  assert.deepEqual(thinCues([{ at: 0, key: "pop" }, { at: 0.6, key: "pop" }]).map((c) => c.at), [0]);
  const run = [0, 0.5, 1.0, 1.5, 2.0, 2.5].map((at) => ({ at, key: "pop", gainDb: -12 }));
  const out = thinCues(run);
  assert.deepEqual(out.map((c) => c.at), [0, 1.0, 2.0, 2.5]);
  assert.equal(out[1].gainDb, -15);
  assert.equal(out[0].gainDb, -12);
});

test("thinCues: a different key or a long gap breaks the run; 40 ms collisions keep the louder", () => {
  const out = thinCues([{ at: 0, key: "pop" }, { at: 0.5, key: "slap" }, { at: 0.52, key: "pop", gainDb: -20 }, { at: 3, key: "pop" }]);
  assert.deepEqual(out.map((c) => `${c.key}@${c.at}`), ["pop@0", "slap@0.5", "pop@3"]);
});

test("velocityDb is deterministic and bounded", () => {
  assert.equal(velocityDb("pop", 3), velocityDb("pop", 3));
  for (let i = 0; i < 50; i++) assert.ok(Math.abs(velocityDb("tap", i)) <= 1.5);
});

test("pickVariant cycles through file + variants", () => {
  const e = { file: "a.wav", variants: ["b.wav", "c.wav"] };
  assert.deepEqual([0, 1, 2, 3].map((n) => pickVariant(e, n)), ["a.wav", "b.wav", "c.wav", "a.wav"]);
});

test("cueSpace: explicit > pack material > default send by key; pan clamped", () => {
  assert.equal(cueSpace({ key: "swish" }).send, 0.45);
  assert.equal(cueSpace({ key: "swish" }, { swish: { send: 0.3 } }).send, 0.3);
  assert.equal(cueSpace({ key: "pop-2", send: 0.05 }).send, 0.05);
  assert.equal(cueSpace({ key: "pop", pan: 3 }).pan, 1);
});

test("mixSpec drops cues past the end and resolves paths", () => {
  const s = mixSpec({ dir: "/p", audio: { sfx: [{ at: 1, key: "pop", path: "a.wav", gainDb: -12, duration: 0.1 }, { at: 9.99, key: "pop", path: "a.wav", gainDb: -12 }], music: null }, D: 10, voice: "/p/v.mp4", out: "/p/o.wav" });
  assert.equal(s.sfx.length, 1);
  assert.equal(s.sfx[0].path, "/p/a.wav");
  assert.equal(s.music, null);
});
