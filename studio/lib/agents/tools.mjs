// The edit agent's tools. Ids and values only — never paths or shell commands.
import fs from "node:fs";
import path from "node:path";
import { tool } from "ai";
import { z } from "zod";
import { PACKS, run } from "../../../pipeline/lib/util.mjs";
import { runStage } from "../stages.mjs";
import { userDir } from "../users.mjs";

const READABLE = ["words", "transcript", "words_cut", "brief", "notes", "edits", "storyboard", "cuts", "audio", "assets", "state", "pack_guide", "profile"];
const CHAINS = { roughcut: ["roughcut", "remap", "assets", "build"], assets: ["assets", "build"], build: ["build"] };

// Runs a rebuild chain; returns the combined output. Throws nothing — failures come back as text for the model.
export async function rebuild(project, level) {
  const out = [];
  for (const step of CHAINS[level] || []) {
    if (step === "remap") { await project.remap(); continue; }
    const r = await runStage(project.userId, project.slug, step);
    out.push(`[${step}] ${r.ok ? "ok" : "FAILED"}\n${r.output.slice(-3000)}`);
    if (!r.ok) return { ok: false, output: out.join("\n") };
  }
  return { ok: true, output: out.join("\n") };
}

function readForModel(project, name) {
  if (name === "pack_guide") {
    const pack = project.read("storyboard")?.pack || project.read("state").pack;
    const dir = path.join(PACKS, pack);
    return `pack: ${pack}\n\n${fs.readFileSync(path.join(dir, "STORYBOARD.md"), "utf8")}\n\npack.json:\n${fs.readFileSync(path.join(dir, "pack.json"), "utf8")}`;
  }
  if (name === "profile") return fs.readFileSync(path.join(userDir(project.userId), "profile.md"), "utf8");
  const data = project.read(name);
  if (data == null) return `(${name} does not exist yet)`;
  // Word lists are large: compact "idx text start-end" lines (src index for words_cut).
  if (name === "words") return data.map((w) => `${w.i} ${w.text} ${w.start}-${w.end}`).join("\n");
  if (name === "words_cut") return data.map((w) => `src${w.src} ${w.text} ${w.start}-${w.end}`).join("\n");
  return typeof data === "string" ? data : JSON.stringify(data, null, 1);
}

async function contactSheets(project) {
  const r = await runStage(project.userId, project.slug, "stills");
  if (!r.ok) return { text: `stills failed:\n${r.output.slice(-2000)}`, sheets: [] };
  const dir = path.join(project.dir, "review", "stills");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".jpg") && !f.startsWith("sheet-")).sort();
  const sheets = [];
  for (let k = 0; k < files.length && sheets.length < 4; k += 3) {
    const group = files.slice(k, k + 3);
    const out = path.join(dir, `sheet-${sheets.length}.jpg`);
    const scaled = group.map((_, n) => `[${n}:v]scale=-2:720[s${n}]`).join(";");
    const filter = group.length === 1 ? "[0:v]scale=-2:720" : `${scaled};${group.map((_, n) => `[s${n}]`).join("")}hstack=${group.length}`;
    run("ffmpeg", ["-y", "-v", "error", ...group.flatMap((f) => ["-i", path.join(dir, f)]), "-filter_complex", filter, "-frames:v", "1", out]);
    sheets.push({ names: group, data: fs.readFileSync(out).toString("base64") });
  }
  const more = files.length > 12 ? ` (showing first 12 of ${files.length})` : "";
  const timeline = timelineSheet(project);
  if (timeline) sheets.push(timeline);
  return {
    text: `stills, left to right: ${sheets.slice(0, timeline ? -1 : undefined).map((s) => s.names.join(", ")).join(" | ")}${more}` +
      (timeline ? `\nlast image: whole-reel timeline, frames at ${timeline.names.join(", ")} (read left to right, top row first) — look for empty zones between beats` : ""),
    sheets,
  };
}

// Per-row stills only show each beat as it lands; evenly spaced frames catch empty stretches between beats.
function timelineSheet(project) {
  const D = project.read("cuts")?.cutDuration;
  if (!D) return null;
  const n = 12;
  const times = Array.from({ length: n }, (_, k) => Math.round(((k + 0.5) * D) / n * 100) / 100);
  const build = path.join(project.dir, "build");
  const snaps = path.join(build, "snapshots");
  fs.rmSync(snaps, { recursive: true, force: true });
  run("npx", ["--yes", "hyperframes@0.8.124", "snapshot", "--at", times.join(","), "--no-end"], { cwd: build });
  const shots = fs.readdirSync(snaps).filter((f) => /^frame-\d+-at-.*\.png$/.test(f))
    .sort((a, b) => Number(a.match(/frame-(\d+)/)[1]) - Number(b.match(/frame-(\d+)/)[1]));
  const out = path.join(project.dir, "review", "stills", "sheet-timeline.jpg");
  const inputs = shots.flatMap((f) => ["-i", path.join(snaps, f)]);
  const scaled = shots.map((_, k) => `[${k}:v]scale=-2:400[s${k}]`).join(";");
  const half = Math.ceil(shots.length / 2);
  const row = (a, b) => shots.slice(a, b).map((_, k) => `[s${a + k}]`).join("") + `hstack=${b - a}`;
  const filter = `${scaled};${row(0, half)}[top];${row(half, shots.length)}[bot];[top][bot]vstack=2`;
  run("ffmpeg", ["-y", "-v", "error", ...inputs, "-filter_complex", filter, "-frames:v", "1", out]);
  return { names: times.map((t) => `${t}s`), data: fs.readFileSync(out).toString("base64") };
}

export function editTools({ project, ask, allow }) {
  const all = {
    read_project: tool({
      description: "Read a project file or guide.",
      inputSchema: z.object({ file: z.enum(READABLE) }),
      execute: async ({ file }) => readForModel(project, file),
    }),
    write_input: tool({
      description: "Replace a whole input file: brief, notes, edits or storyboard (JSON).",
      inputSchema: z.object({ file: z.enum(["brief", "notes", "edits", "storyboard"]), data: z.any() }),
      execute: async ({ file, data }) => {
        try { return await project.writeInput(file, data, "agent"); } catch (e) { return `error: ${e.message}`; }
      },
    }),
    patch: tool({
      description:
        "Apply one small edit. op is one of: cutWords{ids}, restoreWords{ids}, fixWord{id,text}, moveItem{id,at}, shiftItem{id,dt} (moves a row and its timed sub-items), resizeItem{id,duration}, " +
        "setItemProps{id,props}, addItem{chapterId|list,item}, removeItem{id}, setEmphasis{words}, setVolume{target,db}, setMusic{intent|null}, setProject{fields}.",
      inputSchema: z.object({ op: z.string() }).catchall(z.any()),
      execute: async (op) => {
        try { return await project.patch(op, "agent"); } catch (e) { return `error: ${e.message}`; }
      },
    }),
    rebuild: tool({
      description: "Rebuild after edits: level roughcut (cuts changed), assets (storyboard/sound changed) or build (emphasis only).",
      inputSchema: z.object({ level: z.enum(["roughcut", "assets", "build"]) }),
      execute: async ({ level }) => rebuild(project, level),
    }),
    look: tool({
      description: "Render one still per storyboard row and see them as contact sheets.",
      inputSchema: z.object({}),
      execute: async () => contactSheets(project),
      toModelOutput: ({ output }) => ({
        type: "content",
        value: [
          { type: "text", text: output.text },
          ...output.sheets.map((s) => ({ type: "file", mediaType: "image/jpeg", data: { type: "data", data: s.data } })),
        ],
      }),
    }),
    ask_user: tool({
      description: "Ask the user ONE short question and wait for the answer. Use rarely.",
      inputSchema: z.object({ question: z.string() }),
      execute: async ({ question }) => ask(question),
    }),
  };
  return Object.fromEntries(allow.map((k) => [k, all[k]]));
}
