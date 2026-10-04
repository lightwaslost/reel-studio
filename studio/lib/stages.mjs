// Runs one existing pipeline script against a user's project folder.
import { spawn } from "node:child_process";
import path from "node:path";
import { ROOT } from "../../pipeline/lib/util.mjs";
import { creatorsDir, projectsDir } from "./users.mjs";

const P = (f) => path.join(ROOT, "pipeline", f);
const SIMPLE = new Set(["transcribe", "roughcut", "assets", "build", "stills"]);
const TIMEOUT_MS = { "render-preview": 20 * 60e3, "render-final": 20 * 60e3 };

export function stageCommand(stage, slug, opts = {}) {
  if (stage === "ingest") return [P("ingest.mjs"), opts.video, "--slug", slug, "--creator", "me", ...(opts.pack ? ["--pack", opts.pack] : [])];
  if (stage === "render-preview") return [P("render.mjs"), slug, "--preview"];
  if (stage === "render-final") return [P("render.mjs"), slug];
  if (SIMPLE.has(stage)) return [P(`${stage}.mjs`), slug];
  throw new Error(`unknown stage ${stage}`);
}

export const parseWarnings = (out) => out.split("\n").filter((l) => l.startsWith("⚠")).map((l) => l.replace(/^⚠\s*/, ""));

export function runStage(userId, slug, stage, opts = {}) {
  const env = { ...process.env, REEL_PROJECTS_DIR: projectsDir(userId), REEL_CREATORS_DIR: creatorsDir(userId) };
  return new Promise((resolve) => {
    const child = spawn("node", stageCommand(stage, slug, opts), { cwd: ROOT, env });
    let output = "";
    const keep = (d) => (output = (output + d).slice(-20000));
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    const timer = setTimeout(() => child.kill("SIGKILL"), TIMEOUT_MS[stage] ?? 5 * 60e3);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, output, warnings: parseWarnings(output) });
    });
  });
}
