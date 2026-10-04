import { test } from "node:test";
import assert from "node:assert/strict";
import { applyPatch } from "../lib/patch.mjs";
import { backfill } from "../lib/anchors.mjs";

const words = [
  { i: 0, src: 0, start: 0.1, end: 0.4 }, { i: 1, src: 1, start: 0.5, end: 0.9 },
  { i: 2, src: 2, start: 1.0, end: 1.5 }, { i: 3, src: 3, start: 1.6, end: 2.0 },
];
const files = () => ({
  edits: { remove: [[5, 6, "retake"]], restore: [], fix: {} },
  storyboard: backfill({ title: "T", chapters: [{ start: 0, end: 2, rows: [{ type: "title", text: "Hi", at: 1.05 }] }], emphasis: [] }, words),
  brief: { title: "T" },
});
const audio = { music: { intent: "calm", gainDb: -22, path: "x.wav" }, sfx: [{ at: 1.05, key: "pop", gainDb: -7, path: "p.mp3" }] };
const ctx = { words, audio };

test("cutWords merges into remove ranges and drops restores", () => {
  const f = files(); f.edits.restore = [7];
  const r = applyPatch(f, { op: "cutWords", ids: [7, 8] }, ctx);
  assert.deepEqual(r.files.edits.remove, [[5, 6, "retake"], [7, 8, "user"]]);
  assert.deepEqual(r.files.edits.restore, []);
  assert.equal(r.rebuild, "roughcut");
  assert.deepEqual(r.changed, ["edits"]);
});

test("restoreWords splits a range and records the restore", () => {
  const r = applyPatch(files(), { op: "restoreWords", ids: [6] }, ctx);
  assert.deepEqual(r.files.edits.remove, [[5, 5, "retake"]]);
  assert.deepEqual(r.files.edits.restore, [6]);
});

test("fixWord writes edits.fix", () => {
  const r = applyPatch(files(), { op: "fixWord", id: 3, text: "TSMC" }, ctx);
  assert.equal(r.files.edits.fix["3"], "TSMC");
  assert.equal(r.rebuild, "roughcut");
});

test("moveItem re-anchors", () => {
  const r = applyPatch(files(), { op: "moveItem", id: "ch1-r1", at: 1.7 }, ctx);
  const row = r.files.storyboard.chapters[0].rows[0];
  assert.deepEqual([row.at, row.w, row.off], [1.7, 3, 0.1]);
  assert.equal(r.rebuild, "assets");
});

test("setItemProps cannot overwrite id/anchor fields", () => {
  const r = applyPatch(files(), { op: "setItemProps", id: "ch1-r1", props: { text: "Yo", id: "hack", w: 9 } }, ctx);
  const row = r.files.storyboard.chapters[0].rows[0];
  assert.deepEqual([row.text, row.id, row.w], ["Yo", "ch1-r1", 2]);
});

test("addItem / removeItem on a chapter", () => {
  const a = applyPatch(files(), { op: "addItem", chapterId: "ch1", item: { type: "callout", text: "new", at: 0.5 } }, ctx);
  const added = a.files.storyboard.chapters[0].rows[1];
  assert.ok(added.id && added.w === 1);
  const b = applyPatch(a.files, { op: "removeItem", id: added.id }, ctx);
  assert.equal(b.files.storyboard.chapters[0].rows.length, 1);
});

test("first sound edit materialises audio.json into the storyboard", () => {
  const r = applyPatch(files(), { op: "setVolume", target: "sfx-1", db: -3 }, ctx);
  const a = r.files.storyboard.audio;
  assert.equal(a.autoSfx, false);
  assert.deepEqual(a.music, { intent: "calm", gainDb: -22 });
  assert.equal(a.sfx[0].gainDb, -3);
  assert.equal(a.sfx[0].id, "sfx-1");
  assert.equal(r.rebuild, "assets");
});

test("setMusic null removes music", () => {
  const r = applyPatch(files(), { op: "setMusic", intent: null }, ctx);
  assert.equal(r.files.storyboard.audio.music, null);
});

test("setEmphasis rebuilds only build", () => {
  const r = applyPatch(files(), { op: "setEmphasis", words: ["CHIPS"] }, ctx);
  assert.deepEqual(r.files.storyboard.emphasis, ["CHIPS"]);
  assert.equal(r.rebuild, "build");
});

test("setProject mirrors title/pack into the storyboard", () => {
  const r = applyPatch(files(), { op: "setProject", fields: { title: "New", pack: "product-dark", targetLength: 45 } }, ctx);
  assert.equal(r.files.brief.targetLength, 45);
  assert.equal(r.files.storyboard.pack, "product-dark");
  assert.equal(r.files.storyboard.title, "New");
  assert.deepEqual(r.changed.sort(), ["brief", "storyboard"]);
});

test("unknown op and unknown id throw", () => {
  assert.throws(() => applyPatch(files(), { op: "nope" }, ctx), /unknown op/);
  assert.throws(() => applyPatch(files(), { op: "moveItem", id: "zz", at: 1 }, ctx), /no item zz/);
});

test("input files are not mutated", () => {
  const f = files(); const before = JSON.stringify(f);
  applyPatch(f, { op: "cutWords", ids: [1] }, ctx);
  assert.equal(JSON.stringify(f), before);
});

test("shiftItem moves a row and all its timed sub-items, re-anchored", () => {
  const f = files();
  f.storyboard.chapters[0].rows.push({ type: "map", countries: [{ name: "Japan", at: 0.5 }, { name: "USA", at: 1.0 }] });
  backfill(f.storyboard, words);
  const r = applyPatch(f, { op: "shiftItem", id: "ch1-r2", dt: 0.6 }, ctx);
  const c = r.files.storyboard.chapters[0].rows[1].countries;
  assert.deepEqual(c.map((x) => x.at), [1.1, 1.6]);
  assert.deepEqual(c.map((x) => x.w), [2, 3]);
  assert.equal(r.rebuild, "assets");
});
