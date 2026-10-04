import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "studio-"));
const { ensureUser, projectsDir } = await import("../lib/users.mjs");
const { openProject } = await import("../lib/store.mjs");

const words = [
  { i: 0, src: 0, text: "One", start: 0.1, end: 0.4 }, { i: 1, src: 1, text: "chip", start: 0.5, end: 0.9 },
  { i: 2, src: 2, text: "six", start: 1.0, end: 1.5 },
];
function makeProject(user, slug) {
  ensureUser(user);
  const dir = path.join(projectsDir(user), slug);
  const w = (f, d) => (fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }), fs.writeFileSync(path.join(dir, f), typeof d === "string" ? d : JSON.stringify(d)));
  w("state.json", { slug, creator: "me", pack: "infographic-build", stages: { roughcut: { done: true }, assets: { done: true }, build: { done: true }, preview: { done: true } } });
  w("transcript/words_cut.json", words);
  w("cuts.json", { cutDuration: 1.6 });
  w("edits.json", { remove: [], restore: [], fix: {} });
  w("storyboard.json", { chapters: [{ start: 0, end: 1.6, rows: [{ type: "title", at: 0.55 }] }] });
  w("media/cut.mp4", "binary");
  return dir;
}
const git = (dir, ...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8" });

test("open backfills ids and commits inputs only", async () => {
  const dir = makeProject("u1", "p1");
  const p = await openProject("u1", "p1");
  assert.equal(p.read("storyboard").chapters[0].rows[0].id, "ch1-r1");
  assert.deepEqual(git(dir, "ls-files").trim().split("\n").sort(), [".gitignore", "edits.json", "storyboard.json"]);
});

test("patch writes, commits, clears downstream stages, emits", async () => {
  const dir = makeProject("u1", "p2");
  const p = await openProject("u1", "p2");
  const seen = [];
  const off = p.onChange((e) => seen.push(e));
  const r = await p.patch({ op: "moveItem", id: "ch1-r1", at: 1.1 }, "user");
  off();
  assert.equal(r.rebuild, "assets");
  assert.equal(p.read("storyboard").chapters[0].rows[0].at, 1.1);
  assert.match(git(dir, "log", "-1", "--format=%s"), /^user: moveItem ch1-r1/);
  const stages = p.read("state").stages;
  assert.ok(stages.roughcut && !stages.assets && !stages.build && !stages.preview);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].author, "user");
});

test("undo skips system commits; redo restores; new patch clears redo", async () => {
  makeProject("u1", "p3");
  const p = await openProject("u1", "p3");
  await p.patch({ op: "cutWords", ids: [1] }, "agent");
  await p.writeInput("storyboard", { ...p.read("storyboard"), title: "remapped" }, "system");
  const u = await p.undo();
  assert.equal(u.rebuild, "roughcut");
  assert.deepEqual(p.read("edits").remove, []);
  assert.equal(p.read("storyboard").title, undefined);
  await p.redo();
  assert.deepEqual(p.read("edits").remove, [[1, 1, "user"]]);
  assert.equal(p.read("storyboard").title, "remapped");
  await p.undo();
  await p.patch({ op: "fixWord", id: 0, text: "1" }, "user");
  assert.equal(await p.redo(), null);
});

test("undo never removes the initial commit", async () => {
  makeProject("u1", "p4");
  const p = await openProject("u1", "p4");
  assert.equal(await p.undo(), null);
});

test("remap after a cut moves rows and commits as system", async () => {
  const dir = makeProject("u1", "p5");
  const p = await openProject("u1", "p5");
  fs.writeFileSync(path.join(dir, "transcript/words_cut.json"), JSON.stringify([words[0], { ...words[2], i: 1, start: 0.5, end: 1.0 }]));
  fs.writeFileSync(path.join(dir, "cuts.json"), JSON.stringify({ cutDuration: 1.1 }));
  await p.remap();
  // row was anchored to src 1 ("chip"), which is cut → next kept word src 2 at 0.5
  assert.equal(p.read("storyboard").chapters[0].rows[0].at, 0.55);
  assert.match(git(dir, "log", "-1", "--format=%s"), /^system: remap/);
});

test("isolation: bad slugs and other users' projects throw", async () => {
  makeProject("u1", "mine");
  ensureUser("u2");
  await assert.rejects(() => openProject("u2", "mine"), /no project/);
  await assert.rejects(() => openProject("u1", "../u2"), /bad id/);
});

test("concurrent patches are serialised", async () => {
  makeProject("u1", "p6");
  const p = await openProject("u1", "p6");
  await Promise.all([1, 2, 3].map((k) => p.patch({ op: "fixWord", id: k, text: `w${k}` }, "user")));
  assert.deepEqual(Object.keys(p.read("edits").fix).sort(), ["1", "2", "3"]);
});
