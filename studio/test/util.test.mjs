import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const probe = `import("../pipeline/lib/util.mjs").then(u => console.log(JSON.stringify({ p: u.projectDir("x"), c: u.CREATORS })))`;
const run = (env) => JSON.parse(execFileSync("node", ["--input-type=module", "-e", probe], { cwd: new URL("..", import.meta.url).pathname, env: { ...process.env, ...env }, encoding: "utf8" }));

test("projectDir and CREATORS honour env overrides", () => {
  const out = run({ REEL_PROJECTS_DIR: "/tmp/pp", REEL_CREATORS_DIR: "/tmp/cc" });
  assert.equal(out.p, "/tmp/pp/x");
  assert.equal(out.c, "/tmp/cc");
});

test("defaults are unchanged", () => {
  const out = run({ REEL_PROJECTS_DIR: "", REEL_CREATORS_DIR: "" });
  assert.match(out.p, /\/projects\/x$/);
  assert.match(out.c, /\/creators$/);
});
