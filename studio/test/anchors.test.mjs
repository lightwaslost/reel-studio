import { test } from "node:test";
import assert from "node:assert/strict";
import { backfill, remap, walk } from "../lib/anchors.mjs";

const W = [
  { i: 0, src: 0, text: "One", start: 0.1, end: 0.4 },
  { i: 1, src: 1, text: "Nvidia", start: 0.5, end: 0.9 },
  { i: 2, src: 2, text: "chip", start: 1.0, end: 1.5 },
  { i: 3, src: 3, text: "six", start: 1.6, end: 2.0 },
];
const sb = () => ({
  chapters: [
    { start: 0, end: 1.6, rows: [{ type: "title", at: 1.05, out: 1.5, countries: [{ name: "Japan", at: 0.55 }] }] },
    { start: 1.6, end: 2.1, rows: [{ type: "callout", text: "x" }] },
  ],
  audio: { sfx: [{ at: 1.6, key: "pop" }] },
});

test("backfill assigns build.mjs-style ids and anchors", () => {
  const s = backfill(sb(), W);
  const row = s.chapters[0].rows[0];
  assert.equal(s.chapters[0].id, "ch1");
  assert.equal(row.id, "ch1-r1");
  assert.equal(row.countries[0].id, "ch1-r1-1");
  assert.deepEqual([row.w, row.off], [2, 0.05]);
  assert.deepEqual([row.countries[0].w, row.countries[0].off], [1, 0.05]);
  assert.equal(s.audio.sfx[0].id, "sfx-1");
  assert.equal(s.chapters[1].w, 3);
  assert.equal(s.chapters[1].rows[0].id, "ch2-r1"); // rows without `at` still get ids
});

test("backfill is idempotent", () => {
  const once = backfill(sb(), W);
  assert.deepEqual(backfill(structuredClone(once), W), once);
});

test("remap follows the words after a cut", () => {
  const s = backfill(sb(), W);
  // word 1 ("Nvidia") cut: everything after it shifts 0.5s earlier
  const W2 = [
    { i: 0, src: 0, text: "One", start: 0.1, end: 0.4 },
    { i: 1, src: 2, text: "chip", start: 0.5, end: 1.0 },
    { i: 2, src: 3, text: "six", start: 1.1, end: 1.5 },
  ];
  remap(s, W2, 1.6);
  const row = s.chapters[0].rows[0];
  assert.equal(row.at, 0.55);
  assert.equal(row.out, 1.0); // moved by the same delta
  assert.equal(row.countries[0].at, 0.55); // anchored to the cut word → next kept word (src 2)
  assert.equal(s.chapters[0].start, 0);
  assert.equal(s.chapters[1].start, 1.1);
  assert.equal(s.chapters[0].end, 1.1);
  assert.equal(s.chapters[1].end, 1.6);
  assert.equal(s.audio.sfx[0].at, 1.1);
});

test("walk yields every addressable object with its container", () => {
  const s = backfill(sb(), W);
  const ids = [...walk(s)].map(([o]) => o.id);
  assert.deepEqual(ids, ["ch1-r1", "ch1-r1-1", "ch2-r1", "sfx-1"]);
});
