// Process-wide engine for the web app: job runner, chat agent, rebuilds, threads. Loaded by route handlers through an
// unbundled import (see lib/server.js) so pipeline paths resolve from the real files.
import fs from "node:fs";
import path from "node:path";
import { makeExecute } from "./agents/edit.mjs";
import { createChat, listReels } from "./agents/chat.mjs";
import { createJobRunner } from "./jobs.mjs";
import { createRebuilder } from "./rebuilder.mjs";
import { openProject } from "./store.mjs";
import * as thread from "./thread.mjs";
import { dataDir, ensureUser, userDir } from "./users.mjs";

function boot() {
  const pendingAsks = new Map(); // userId -> resolve(answer)
  const channel = {
    send: async (userId, event) => {
      thread.append(userId, { role: "event", ...event });
      thread.notify(userId, { type: "reels" });
    },
    ask: (userId, question) =>
      new Promise((resolve) => {
        pendingAsks.set(userId, resolve);
        thread.append(userId, { role: "assistant", text: question, ask: true });
      }),
  };
  const runner = createJobRunner({
    file: path.join(dataDir(), "jobs.json"),
    execute: makeExecute({ channel }),
    onEvent: ({ type, job }) => {
      const live = ["queued", "running", "waiting_user"].includes(job.status);
      thread.setStatus(job.userId, live ? { slug: job.slug, kind: job.kind, stage: job.stage, status: job.status } : null);
      if (type === "end") {
        thread.notify(job.userId, { type: "reels" });
        if (job.status === "failed") thread.append(job.userId, { role: "assistant", text: `That ${job.kind} didn't finish: ${job.error}` });
      }
    },
  });
  runner.recover();
  const rebuilder = createRebuilder();
  const chat = createChat({ runner, rebuilder });

  const activeJob = (userId, slug) =>
    runner.list().find((j) => j.userId === userId && (!slug || j.slug === slug) && ["queued", "running", "waiting_user"].includes(j.status)) || null;

  return {
    runner,
    rebuilder,
    thread,
    openProject,
    activeJob,
    listReels,
    ensureUser,
    uploadsDir: (userId) => {
      const d = path.join(userDir(userId), "uploads");
      fs.mkdirSync(d, { recursive: true });
      return d;
    },
    profilePath: (userId) => path.join(ensureUser(userId), "profile.md"),
    // A user message either answers the edit job's pending question or goes to the chat agent.
    receive(userId, { text, upload }) {
      ensureUser(userId);
      thread.append(userId, { role: "user", text: text || "", ...(upload ? { upload } : {}) });
      const answer = pendingAsks.get(userId);
      if (answer && !upload) {
        pendingAsks.delete(userId);
        answer(text);
        return;
      }
      chat.run(userId);
    },
  };
}

export function getEngine() {
  return (globalThis.__reelEngine ||= boot());
}
