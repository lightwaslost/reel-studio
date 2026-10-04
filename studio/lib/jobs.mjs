// Job queue: one active job per user, a shared render semaphore, restart recovery.
// Persisted to a JSON file in Plan A; Plan B swaps persistence for the Supabase `jobs` table.
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const LIVE = new Set(["queued", "running", "waiting_user"]);

export function createJobRunner({ file, execute, renderConcurrency = Number(process.env.RENDER_CONCURRENCY || 2), onEvent = () => {} }) {
  const jobs = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  const save = () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file + ".tmp", JSON.stringify(jobs, null, 2));
    fs.renameSync(file + ".tmp", file);
  };
  const renderSlot = semaphore(renderConcurrency);
  const get = (id) => jobs.find((j) => j.id === id);

  function enqueue({ userId, slug, kind, request = {} }) {
    const job = { id: randomUUID(), userId, slug, kind, request, status: "queued", stage: null, plan: null, error: null, inbox: [], createdAt: new Date().toISOString() };
    jobs.push(job);
    save();
    queueMicrotask(tick);
    return job;
  }

  function tick() {
    for (const job of jobs) {
      if (job.status !== "queued") continue;
      if (jobs.some((j) => j.userId === job.userId && (j.status === "running" || j.status === "waiting_user"))) continue;
      start(job);
    }
  }

  async function start(job) {
    job.status = "running";
    save();
    const ctx = {
      job,
      setStage: (stage) => { job.stage = stage; save(); onEvent({ type: "stage", job }); },
      setPlan: (plan) => { job.plan = plan; save(); },
      setStatus: (status) => { job.status = status; save(); onEvent({ type: "status", job }); },
      drainInbox: () => { const m = job.inbox; job.inbox = []; save(); return m; },
      renderSlot,
      isCancelled: () => job.status === "cancelled",
    };
    try {
      const result = await execute(ctx);
      if (job.status !== "cancelled") job.status = "done";
      job.result = result ?? null;
    } catch (e) {
      job.status = "failed";
      job.error = String(e?.message || e);
    }
    save();
    onEvent({ type: "end", job });
    tick();
  }

  return {
    enqueue,
    status: (id) => get(id),
    list: () => jobs,
    position: (id) => jobs.filter((j) => j.status === "queued").findIndex((j) => j.id === id) + 1,
    push: (id, text) => { get(id).inbox.push(text); save(); },
    cancel: (id) => { const j = get(id); if (LIVE.has(j.status)) j.status = "cancelled"; save(); },
    recover: () => {
      for (const j of jobs) if (j.status === "running" || j.status === "waiting_user") j.status = "queued";
      save();
      tick();
    },
    whenIdle: async () => {
      while (jobs.some((j) => LIVE.has(j.status))) await new Promise((r) => setTimeout(r, 25));
    },
  };
}

function semaphore(n) {
  let active = 0;
  const waiting = [];
  return async (fn) => {
    while (active >= n) await new Promise((r) => waiting.push(r));
    active++;
    try {
      return await fn();
    } finally {
      active--;
      waiting.shift()?.();
    }
  };
}
