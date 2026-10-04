#!/usr/bin/env node
// Drive the engine without a UI.
//   node studio/bin/reel.mjs draft <video> [--user dev] [--pack infographic-build] [--slug s] [--say "keep it under a minute"]
//   node studio/bin/reel.mjs revise <slug> "make the map bigger" [--user dev]
//   node studio/bin/reel.mjs final <slug> [--user dev]
//   node studio/bin/reel.mjs undo <slug> [--user dev]
//   node studio/bin/reel.mjs resume            (re-queues jobs interrupted by a crash)
import path from "node:path";
import readline from "node:readline/promises";
import { parseArgs, slugify } from "../../pipeline/lib/util.mjs";
import { makeExecute } from "../lib/agents/edit.mjs";
import { rebuild } from "../lib/agents/tools.mjs";
import { createJobRunner } from "../lib/jobs.mjs";
import { openProject } from "../lib/store.mjs";
import { dataDir, ensureUser } from "../lib/users.mjs";

const args = parseArgs();
const [cmd, a1, a2] = args._;
const userId = args.user || "dev";
ensureUser(userId);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const channel = {
  ask: async (_u, q) => rl.question(`\n❓ ${q}\n> `),
  send: async (_u, e) => console.log(`\n📣 ${JSON.stringify(e, null, 2)}`),
};
const runner = createJobRunner({
  file: path.join(dataDir(), "jobs.json"),
  execute: makeExecute({ channel }),
  onEvent: (e) => e.type === "stage" && console.log(`· ${e.job.slug} → ${e.job.stage}`),
});

if (cmd === "draft") {
  const slug = args.slug || `${new Date().toISOString().slice(0, 10)}-${slugify(path.basename(a1))}`;
  runner.enqueue({ userId, slug, kind: "draft", request: { video: path.resolve(a1), pack: args.pack, text: args.say } });
} else if (cmd === "revise") {
  runner.enqueue({ userId, slug: a1, kind: "revise", request: { text: a2 } });
} else if (cmd === "final") {
  runner.enqueue({ userId, slug: a1, kind: "final" });
} else if (cmd === "undo") {
  const p = await openProject(userId, a1);
  const u = await p.undo();
  console.log(u ? `undone → rebuilding (${u.rebuild})` : "nothing to undo");
  if (u?.rebuild) console.log((await rebuild(p, u.rebuild)).ok ? "rebuilt" : "rebuild failed");
} else if (cmd === "resume") {
  runner.recover();
} else {
  console.log("usage: reel.mjs draft <video> | revise <slug> <text> | final <slug> | undo <slug> | resume");
}
await runner.whenIdle();
rl.close();
const failed = runner.list().filter((j) => j.status === "failed" && j.userId === userId).at(-1);
if (failed && cmd !== "undo") console.error(`✗ ${failed.slug}: ${failed.error}`);
