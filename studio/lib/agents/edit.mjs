// Executors for the job runner. Deterministic stages are code; judgement stages are short LLM runs with fixed tools.
import { generateText, isStepCount } from "ai";
import { model } from "../llm.mjs";
import { runStage } from "../stages.mjs";
import { openProject } from "../store.mjs";
import { FIX, REVISE, STORYBOARD, UNDERSTAND, VISUAL } from "./prompts.mjs";
import { editTools, rebuild } from "./tools.mjs";

export const DRAFT = ["ingest", "transcribe", "understand", "roughcut", "storyboard", "assets", "build", "visual", "preview"];

class Stuck extends Error {}

export function makeExecute({ channel }) {
  return async (ctx) => {
    try {
      const run = { draft, revise, final }[ctx.job.kind];
      if (!run) throw new Error(`unknown job kind ${ctx.job.kind}`);
      let result = await run(ctx, channel);
      // Messages steered in while the job was busy are never dropped: keep revising until the inbox is empty.
      for (let left = ctx.drainInbox(); left.length && !ctx.isCancelled(); left = ctx.drainInbox()) {
        const project = await openProject(ctx.job.userId, ctx.job.slug);
        const text = await reviseWith(ctx, channel, project, left.join("\n"));
        result = { kind: "draft_ready", slug: ctx.job.slug, title: project.read("storyboard")?.title, text, preview: "out/preview.mp4" };
        await channel.send(ctx.job.userId, result);
      }
      return result;
    } catch (e) {
      if (e instanceof Stuck) await channel.send(ctx.job.userId, { kind: "stuck", slug: ctx.job.slug, text: e.message });
      throw e;
    }
  };
}

async function agent({ role = "edit", system, prompt, project, ctx, channel, allow, maxSteps = 40 }) {
  const ask = async (q) => {
    ctx.setStatus("waiting_user");
    const a = await channel.ask(ctx.job.userId, q);
    ctx.setStatus("running");
    return a;
  };
  const r = await withBackoff(() => generateText({ model: model(role), system, prompt, tools: editTools({ project, ask, allow }), stopWhen: isStepCount(maxSteps), maxOutputTokens: 16000, maxRetries: 3 }));
  return r.text;
}

// Provider hiccups (rate limits, "retry shortly") shouldn't fail a job: wait and try again a few times.
export async function withBackoff(fn, waits = [20e3, 60e3, 120e3]) {
  for (let k = 0; ; k++) {
    try {
      return await fn();
    } catch (e) {
      // Billing, auth and bad-request errors won't fix themselves; only wait out rate limits and outages.
      if (k >= waits.length || e instanceof Stuck || [400, 401, 402, 403].includes(e?.statusCode)) throw e;
      await new Promise((r) => setTimeout(r, waits[k]));
    }
  }
}

// The useful part of a failed stage's output: HyperFrames check failures (✗ + Fix lines), else the error lines.
export function failures(out) {
  const lines = out.split("\n");
  const picked = lines.flatMap((l, k) => (l.includes("✗") ? [l.trim(), (lines[k + 1] || "").trim().startsWith("Fix:") ? lines[k + 1].trim() : ""] : [])).filter(Boolean);
  const text = picked.length ? picked.join("\n") : lines.filter((l) => l.trim() && !/^\s+at |^Node\.js v|^\s*\^|throw new Error/.test(l)).slice(-6).join("\n");
  return text.slice(0, 1800);
}

// Render with one fix-and-retry: the render's quality gate (hyperframes check) failures go to the fix agent.
async function renderWithFix(ctx, channel, project, stage) {
  const go = () => ctx.renderSlot(() => runStage(ctx.job.userId, ctx.job.slug, stage));
  let r = await go();
  if (r.ok) return;
  await agent({ system: FIX, prompt: `The ${stage} render failed its quality check:\n${failures(r.output)}\n\nFix the storyboard, then call rebuild with level "assets".`, project, ctx, channel, allow: ["read_project", "patch", "write_input", "rebuild"] });
  r = await go();
  if (!r.ok) throw new Stuck(`The ${stage === "render-final" ? "final" : "preview"} render failed: ${failures(r.output)}`);
}

const userSaid = (notes) => (notes.length ? `\n\nThe user also said:\n${notes.map((n) => `- ${n}`).join("\n")}` : "");

async function draft(ctx, channel) {
  const { job } = ctx;
  ctx.setPlan(DRAFT);
  let project = null;
  const pending = [];
  const warnings = [];
  const take = () => pending.splice(0);
  const script = async (stage) => {
    const r = await runStage(job.userId, job.slug, stage);
    warnings.push(...r.warnings);
    return r;
  };
  // Run a script stage; on failure (or build warnings) let the model fix it once, then retry once.
  const withFix = async (stage) => {
    let r = await script(stage);
    const bad = (x) => !x.ok || (stage === "build" && x.warnings.length);
    if (!bad(r)) return;
    await agent({ system: FIX, prompt: `Stage ${stage} output:\n${r.output.slice(-4000)}`, project, ctx, channel, allow: ["read_project", "patch", "write_input"] });
    if (stage === "roughcut") await project.remap();
    r = await script(stage);
    if (!r.ok) throw new Stuck(`Couldn't get past ${stage}: ${failures(r.output)}`);
  };

  const steps = {
    ingest: async () => {
      const r = await runStage(job.userId, job.slug, "ingest", { video: job.request.video, pack: job.request.pack });
      if (!r.ok) throw new Stuck(`Couldn't read that video: ${r.output.trim().split("\n").at(-1)}`);
    },
    transcribe: async () => {
      const r = await script("transcribe");
      if (!r.ok) throw new Stuck(`Transcription failed: ${r.output.trim().split("\n").at(-1)}`);
    },
    understand: () => agent({ system: UNDERSTAND, prompt: `Request: ${job.request.text || "(none)"}${userSaid(take())}`, project, ctx, channel, allow: ["read_project", "write_input", "ask_user"] }),
    roughcut: async () => { await withFix("roughcut"); await project.remap(); },
    storyboard: () => agent({ role: "storyboard", system: STORYBOARD, prompt: `Request: ${job.request.text || "(none)"}${userSaid(take())}`, project, ctx, channel, allow: ["read_project", "write_input"], maxSteps: 20 }),
    assets: () => withFix("assets"),
    build: () => withFix("build"),
    visual: () => agent({ system: VISUAL, prompt: `Check the build.${userSaid(take())}`, project, ctx, channel, allow: ["read_project", "patch", "write_input", "rebuild", "look"], maxSteps: 30 }),
    preview: () => renderWithFix(ctx, channel, project, "render-preview"),
  };

  const from = job.stage ? DRAFT.indexOf(job.stage) : 0;
  for (const stage of DRAFT.slice(from)) {
    if (ctx.isCancelled()) return { cancelled: true };
    ctx.setStage(stage);
    pending.push(...ctx.drainInbox());
    if (stage !== "ingest" && !project) project = await openProject(job.userId, job.slug);
    await steps[stage]();
    if (stage === "ingest") project = await openProject(job.userId, job.slug);
  }
  // Messages that arrived during the last stages become a revise pass.
  const late = [...take(), ...ctx.drainInbox()];
  if (late.length) await reviseWith(ctx, channel, project, late.join("\n"));

  const sb = project.read("storyboard");
  const result = { kind: "draft_ready", slug: job.slug, title: sb?.title || job.slug, duration: project.read("cuts")?.cutDuration, notes: [...new Set(warnings)], preview: "out/preview.mp4" };
  await channel.send(job.userId, result);
  return result;
}

async function reviseWith(ctx, channel, project, request) {
  const text = await agent({ system: REVISE, prompt: `Request: ${request}`, project, ctx, channel, allow: ["read_project", "patch", "write_input", "rebuild", "look", "ask_user"], maxSteps: 30 });
  await renderWithFix(ctx, channel, project, "render-preview");
  return text;
}

async function revise(ctx, channel) {
  ctx.setPlan(["revise", "preview"]);
  ctx.setStage("revise");
  const project = await openProject(ctx.job.userId, ctx.job.slug);
  const extra = ctx.drainInbox();
  const text = await reviseWith(ctx, channel, project, [ctx.job.request.text, ...extra].join("\n"));
  const result = { kind: "draft_ready", slug: ctx.job.slug, title: project.read("storyboard")?.title, text, preview: "out/preview.mp4" };
  await channel.send(ctx.job.userId, result);
  return result;
}

async function final(ctx, channel) {
  ctx.setPlan(["final"]);
  ctx.setStage("final");
  const project = await openProject(ctx.job.userId, ctx.job.slug);
  if (!project.read("state").stages?.build) {
    const b = await rebuild(project, "assets");
    if (!b.ok) throw new Stuck("Build failed before the final render.");
  }
  await renderWithFix(ctx, channel, project, "render-final");
  const result = { kind: "final_ready", slug: ctx.job.slug, file: "out/final.mp4", captions: "out/captions.srt" };
  await channel.send(ctx.job.userId, result);
  return result;
}
