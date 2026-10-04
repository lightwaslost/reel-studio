import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "studio-"));
const { ensureUser, userDir } = await import("../lib/users.mjs");

test("ensureUser seeds profile, reel log, projects and creators/me from creators/default", () => {
  const dir = ensureUser("u1");
  assert.equal(dir, userDir("u1"));
  for (const f of ["profile.md", "reels.md", "projects", "creators/me/brand.json"]) assert.ok(fs.existsSync(path.join(dir, f)), f);
  fs.writeFileSync(path.join(dir, "profile.md"), "custom");
  ensureUser("u1");
  assert.equal(fs.readFileSync(path.join(dir, "profile.md"), "utf8"), "custom"); // never overwrites
});

test("rejects ids that could escape the data dir", () => {
  for (const bad of ["../x", "a/b", "", "A B"]) assert.throws(() => userDir(bad), /bad id/);
});
