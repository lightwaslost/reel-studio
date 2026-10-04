import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createJobRunner } from "../lib/jobs.mjs";

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "jobs-")), "jobs.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("render slots cap concurrency across users", async () => {
  let active = 0, peak = 0;
  const r = createJobRunner({ file: tmp(), renderConcurrency: 2, execute: (ctx) => ctx.renderSlot(async () => { peak = Math.max(peak, ++active); await sleep(30); active--; }) });
  for (const u of ["a", "b", "c", "d"]) r.enqueue({ userId: u, slug: "s", kind: "draft" });
  await r.whenIdle();
  assert.equal(peak, 2);
  assert.ok(r.list().every((j) => j.status === "done"));
});

test("one active job per user", async () => {
  const order = [];
  const r = createJobRunner({ file: tmp(), execute: async (ctx) => { order.push(`start ${ctx.job.slug}`); await sleep(20); order.push(`end ${ctx.job.slug}`); } });
  r.enqueue({ userId: "a", slug: "1", kind: "draft" });
  r.enqueue({ userId: "a", slug: "2", kind: "draft" });
  await r.whenIdle();
  assert.deepEqual(order, ["start 1", "end 1", "start 2", "end 2"]);
});

test("failures are recorded", async () => {
  const r = createJobRunner({ file: tmp(), execute: async () => { throw new Error("boom"); } });
  const job = r.enqueue({ userId: "a", slug: "s", kind: "draft" });
  await r.whenIdle();
  assert.equal(r.status(job.id).status, "failed");
  assert.equal(r.status(job.id).error, "boom");
});

test("inbox messages are drained by the executor", async () => {
  let got;
  const r = createJobRunner({ file: tmp(), execute: async (ctx) => { await sleep(30); got = ctx.drainInbox(); } });
  const job = r.enqueue({ userId: "a", slug: "s", kind: "draft" });
  r.push(job.id, "make it 45s");
  await r.whenIdle();
  assert.deepEqual(got, ["make it 45s"]);
});

test("recover resumes a job at its saved stage", async () => {
  const file = tmp();
  fs.writeFileSync(file, JSON.stringify([{ id: "j1", userId: "a", slug: "s", kind: "draft", status: "running", stage: "roughcut", inbox: [] }]));
  let resumedAt;
  const r = createJobRunner({ file, execute: async (ctx) => { resumedAt = ctx.job.stage; } });
  r.recover();
  await r.whenIdle();
  assert.equal(resumedAt, "roughcut");
  assert.equal(r.status("j1").status, "done");
});

test("cancel stops a queued job from starting", async () => {
  const r = createJobRunner({ file: tmp(), execute: async () => sleep(20) });
  r.enqueue({ userId: "a", slug: "1", kind: "draft" });
  const second = r.enqueue({ userId: "a", slug: "2", kind: "draft" });
  r.cancel(second.id);
  await r.whenIdle();
  assert.equal(r.status(second.id).status, "cancelled");
});
