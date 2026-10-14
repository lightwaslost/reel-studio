import assert from "node:assert/strict";
import { test } from "node:test";
import { beatsOf, blockSpeed, carryScore, cv, metronomeRuns, varietyRepeats } from "../verify.mjs";

test("beatsOf adds face gaps between chapters", () => {
  const b = beatsOf([{ id: "a", start: 1, end: 3 }, { id: "b", start: 3, end: 5 }, { id: "c", start: 6, end: 7 }], 8);
  assert.deepEqual(b.map((x) => [x.kind, x.dur]), [["face", 1], ["chapter", 2], ["chapter", 2], ["face", 1], ["chapter", 1], ["face", 1]]);
});

test("cv and metronome runs", () => {
  assert.equal(cv([2, 2, 2]), 0);
  assert.ok(cv([0.4, 3, 1, 6]) > 0.6);
  assert.deepEqual(metronomeRuns([1, 3, 3.1, 2.9, 3, 0.5]), [{ from: 1, to: 4, mean: 3 }]);
  assert.deepEqual(metronomeRuns([1, 2, 3, 4]), []);
});

test("carryScore: declared carry, face anchor, bare", () => {
  const ch = [{ id: "a", start: 0, end: 2 }, { id: "b", start: 2, end: 4, carry: "logo" }, { id: "c", start: 4, end: 6 }, { id: "d", start: 7, end: 9 }, { id: "e", start: 9, end: 20 }];
  const layoutAt = () => "split";
  const s = carryScore(ch, layoutAt, 20);
  assert.deepEqual(s.boundaries.map((b) => b.kind), ["carried", "bare", "anchored", "bare"]);
  assert.equal(s.score, 0.38);
});

test("varietyRepeats flags the same entrance back to back", () => {
  const v = varietyRepeats([{ id: "a", start: 0, rows: [{ enter: "pop", at: 1 }] }, { id: "b", start: 2, rows: [{ enter: "pop", at: 2.5 }] }, { id: "c", start: 4, rows: [{ enter: "flip", at: 4.2 }] }]);
  assert.equal(v.repeats.length, 1);
  assert.equal(v.repeats[0].move, "pop");
});

// Seeded noise texture; b is a shifted by (dx, dy).
function shifted(w, h, dx, dy) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 256);
  const big = new Uint8Array((w + 40) * (h + 40)).map(() => rnd());
  const at = (x, y) => big[(y + 20) * (w + 40) + x + 20];
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { a[y * w + x] = at(x, y); b[y * w + x] = at(x - dx, y - dy); }
  return [a, b];
}

test("blockSpeed measures a known shift and rejects a repeating grid", () => {
  const [a, b] = shifted(96, 96, 6, 3);
  assert.ok(Math.abs(blockSpeed(a, b, 96, 96, { search: 10 }) - Math.hypot(6, 3)) < 0.01);
  // A pure 6 px grid moved by 2 px matches at 2 and at 2 ± 6 → ambiguous → null.
  const g = (o) => Uint8Array.from({ length: 96 * 96 }, (_, i) => ((i % 96) + o) % 6 === 0 || Math.floor(i / 96) % 6 === 0 ? 40 : 230);
  assert.equal(blockSpeed(g(0), g(2), 96, 96, { search: 10 }), null);
});
