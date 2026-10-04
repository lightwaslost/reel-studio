// The chat agent: personality + memory, one thread per user. It never runs the pipeline itself — it hands
// work to the job runner and answers in a line or two.
import fs from "node:fs";
import path from "node:path";
import { generateText, isStepCount, tool } from "ai";
import { z } from "zod";
import { slugify } from "../../../pipeline/lib/util.mjs";
import { model } from "../llm.mjs";
import { withBackoff } from "./edit.mjs";
import { openProject } from "../store.mjs";
import * as thread from "../thread.mjs";
import { projectsDir, userDir } from "../users.mjs";

const UPLOAD = /^[a-z0-9][a-z0-9-]*\.(mp4|mov|m4v|webm|mkv)$/;
const DRAFTS_PER_DAY = Number(process.env.DRAFTS_PER_DAY || 5);
const FINALS_PER_DAY = Number(process.env.FINALS_PER_DAY || 10);

const SYSTEM = ({ profile, reels, job }) => `You are the user's reel editor, texting with them in one ongoing chat.
They send raw talking-head videos; background jobs turn them into finished 9:16 reels.

How you talk: short, plain, confident. One or two sentences. No progress narration, no lists unless asked.
Never repeat what a card already shows. Ask at most one question, and only when you can't act without the answer.

What you do:
- A new video attachment → start_reel right away (pass their words as the request). Don't ask about style first;
  their profile covers it.
- A change to a reel that's drafting → steer. A change to a finished draft → revise. "Ship it"/"final" → render_final.
- "Undo that" → undo on the reel they mean.
- A draft that failed or got stuck → revise that same slug with "fix the problem and finish the draft" (don't start over;
  the transcript and cut are already done).
- When they state a lasting preference ("always…", "never…", "from now on…", or the same fix twice) → remember it.
- Status questions → job_status, then answer in one line.
Messages in [brackets] are system events (attachments, drafts ready, questions the edit job asked); answer the user, not them.

User profile (profile.md):
${profile || "(empty)"}

Their reels (newest first): ${reels.length ? reels.slice(0, 15).map((r) => `${r.slug} "${r.title}" [${r.status}]`).join("; ") : "none yet"}
Active job: ${job ? `${job.kind} ${job.slug} at ${job.stage || "queued"} (${job.status})` : "none"}`;

// Thread entries → model messages (merging consecutive same-role turns, starting on a user turn).
function toMessages(entries) {
  const out = [];
  for (const m of entries) {
    let role, text;
    if (m.role === "user") {
      role = "user";
      text = [m.upload ? `[attached video: uploadId=${m.upload.id}, name=${m.upload.name}]` : "", m.text || ""].filter(Boolean).join("\n");
    } else if (m.role === "assistant") {
      role = "assistant";
      text = m.ask ? `[edit job asked] ${m.text}` : m.text;
    } else if (m.role === "event") {
      role = "assistant";
      text = m.kind === "memory" ? `[saved to profile: ${m.text}]` : `[${m.kind}: ${JSON.stringify({ slug: m.slug, title: m.title, duration: m.duration, notes: m.notes, text: m.text })}]`;
    } else continue;
    if (!text) continue;
    if (out.at(-1)?.role === role) out.at(-1).content += `\n${text}`;
    else out.push({ role, content: text });
  }
  while (out[0] && out[0].role !== "user") out.shift();
  return out;
}

export function listReels(userId) {
  const dir = projectsDir(userId);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((s) => fs.existsSync(path.join(dir, s, "state.json")))
    .map((slug) => {
      const p = path.join(dir, slug);
      const j = (f) => { try { return JSON.parse(fs.readFileSync(path.join(p, f), "utf8")); } catch { return null; } };
      const state = j("state.json");
      const title = j("storyboard.json")?.title || j("brief.json")?.title || slug;
      const status = fs.existsSync(path.join(p, "out/final.mp4")) ? "final" : fs.existsSync(path.join(p, "out/preview.mp4")) ? "draft" : "drafting";
      return { slug, title, status, updatedAt: state?.updatedAt || state?.createdAt };
    })
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export function createChat({ runner, rebuilder }) {
  const busy = new Map();
  const active = (userId) => runner.list().find((j) => j.userId === userId && ["queued", "running", "waiting_user"].includes(j.status));
  const today = (userId, kind) => runner.list().filter((j) => j.userId === userId && j.kind === kind && j.createdAt?.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
  const exists = (userId, slug) => fs.existsSync(path.join(projectsDir(userId), slug, "state.json"));

  function tools(userId) {
    return {
      start_reel: tool({
        description: "Start drafting a reel from an uploaded video.",
        inputSchema: z.object({ uploadId: z.string(), request: z.string().optional(), pack: z.string().optional() }),
        execute: async ({ uploadId, request, pack }) => {
          if (!UPLOAD.test(uploadId)) return "error: unknown upload";
          const video = path.join(userDir(userId), "uploads", uploadId);
          if (!fs.existsSync(video)) return "error: upload not found";
          if (today(userId, "draft") >= DRAFTS_PER_DAY) return `limit: ${DRAFTS_PER_DAY} drafts per day reached`;
          const slug = `${new Date().toISOString().slice(5, 10)}-${slugify(uploadId.replace(/^[a-z0-9]+-/, "")).slice(0, 32)}-${Date.now().toString(36).slice(-4)}`;
          const job = runner.enqueue({ userId, slug, kind: "draft", request: { video, pack, text: request } });
          fs.appendFileSync(path.join(userDir(userId), "reels.md"), `- ${new Date().toISOString().slice(0, 10)} ${slug}: ${request || "(no request)"}\n`);
          thread.notify(userId, { type: "reels" });
          return { slug, queuedBehind: runner.position(job.id) - 1 };
        },
      }),
      steer: tool({
        description: "Pass a message to the job that is drafting right now; it is applied at the next step.",
        inputSchema: z.object({ text: z.string() }),
        execute: async ({ text }) => {
          const job = active(userId);
          if (!job) return "no job running";
          runner.push(job.id, text);
          return `sent to ${job.slug} (at ${job.stage || "queued"})`;
        },
      }),
      job_status: tool({
        description: "What the active job is doing.",
        inputSchema: z.object({}),
        execute: async () => {
          const job = active(userId);
          return job ? { slug: job.slug, kind: job.kind, stage: job.stage, status: job.status, position: runner.position(job.id) } : "idle";
        },
      }),
      revise: tool({
        description: "Change a reel that already has a draft.",
        inputSchema: z.object({ slug: z.string(), request: z.string() }),
        execute: async ({ slug, request }) => {
          if (!exists(userId, slug)) return "error: no such reel";
          runner.enqueue({ userId, slug, kind: "revise", request: { text: request } });
          return "queued";
        },
      }),
      render_final: tool({
        description: "Render the full-quality final of a reel.",
        inputSchema: z.object({ slug: z.string() }),
        execute: async ({ slug }) => {
          if (!exists(userId, slug)) return "error: no such reel";
          if (today(userId, "final") >= FINALS_PER_DAY) return `limit: ${FINALS_PER_DAY} finals per day reached`;
          runner.enqueue({ userId, slug, kind: "final" });
          return "queued";
        },
      }),
      undo: tool({
        description: "Undo the last change on a reel.",
        inputSchema: z.object({ slug: z.string() }),
        execute: async ({ slug }) => {
          if (!exists(userId, slug)) return "error: no such reel";
          if (active(userId)?.slug === slug) return "error: a job is working on that reel right now";
          const r = await (await openProject(userId, slug)).undo();
          if (!r) return "nothing to undo";
          rebuilder.schedule(userId, slug, r.rebuild);
          return `undone (${r.changed.join(", ") || "no input change"}), rebuilding`;
        },
      }),
      remember: tool({
        description: "Save a lasting preference to the user's profile.",
        inputSchema: z.object({ section: z.enum(["style", "always", "never"]), line: z.string() }),
        execute: async ({ section, line }) => {
          const f = path.join(userDir(userId), "profile.md");
          const text = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
          const head = `# ${section}`;
          const next = text.includes(head) ? text.replace(head, `${head}\n- ${line}`) : `${text}\n${head}\n- ${line}\n`;
          fs.writeFileSync(f, next);
          thread.append(userId, { role: "event", kind: "memory", text: line });
          return "saved";
        },
      }),
    };
  }

  async function once(userId) {
    const profilePath = path.join(userDir(userId), "profile.md");
    const profile = fs.existsSync(profilePath) ? fs.readFileSync(profilePath, "utf8") : "";
    const messages = toMessages(thread.read(userId, 60));
    if (!messages.length) return;
    const r = await withBackoff(() => generateText({
      model: model("chat"),
      system: SYSTEM({ profile, reels: listReels(userId), job: active(userId) }),
      messages,
      tools: tools(userId),
      stopWhen: isStepCount(8),
      maxOutputTokens: 4000,
      maxRetries: 3,
    }), [5e3, 20e3]);
    const text = r.text.trim();
    if (text) thread.append(userId, { role: "assistant", text });
  }

  // Messages that arrive while a reply is being written are folded into one more pass (auto-steer).
  async function run(userId) {
    if (busy.get(userId)) return busy.set(userId, "again");
    busy.set(userId, true);
    try {
      do {
        busy.set(userId, true);
        await once(userId);
      } while (busy.get(userId) === "again");
    } catch (e) {
      thread.append(userId, { role: "assistant", text: `Something went wrong on my side (${String(e.message || e).slice(0, 120)}). Try again in a moment.` });
    } finally {
      busy.delete(userId);
    }
  }

  return { run };
}
