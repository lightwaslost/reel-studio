import { test } from "node:test";
import assert from "node:assert/strict";
import { placeCue, segmentsFrom, musicCues } from "../lib/sound.mjs";

test("placeCue lands the sync point on the visual time and applies the kit offset", () => {
  assert.deepEqual(placeCue({ at: 5, gainDb: -10 }, { sync: 0.4, gainOffsetDb: 3 }), { at: 4.6, visualAt: 5, gainDb: -7, clamped: false });
});

test("placeCue clamps cues that would start before 0", () => {
  const c = placeCue({ at: 0.1 }, { sync: 0.5 });
  assert.equal(c.at, 0);
  assert.equal(c.clamped, true);
  assert.equal(c.gainDb, -12);
});

test("segmentsFrom turns layout switches into closed segments", () => {
  assert.deepEqual(segmentsFrom([{ at: 0, layout: "face" }, { at: 3, layout: "split" }, { at: 8, layout: "full" }], 10), [
    { start: 0, end: 3, layout: "face" },
    { start: 3, end: 8, layout: "split" },
    { start: 8, end: 10, layout: "full" },
  ]);
});

test("musicCues uses only hero + chapter starts as tempo hits (sorted, de-duplicated)", () => {
  const out = musicCues({ D: 10, hero: 6, chapterStarts: [0, 4, 6], segments: [{ start: 0, end: 10, layout: "split" }], generate: { recipe: "chiptune" } });
  assert.deepEqual(out, { duration: 10, hero: 6, hits: [0, 4, 6], segments: [{ start: 0, end: 10, layout: "split" }], generate: { recipe: "chiptune" } });
});
