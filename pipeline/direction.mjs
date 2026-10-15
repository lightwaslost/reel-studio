// G0 · Direction — before any real work, show the creator 2–4 directions for this video and let them pick.
// usage: node pipeline/direction.mjs <slug> [--only <pack>[,<pack>…]] [--keep]
//
// Claude writes projects/<slug>/direction/plan.json first (shape in .claude/skills/studio/references/examples.md):
//   { beats: [{id, start, end, line}],            the 2–4 hero beats, cut-timeline seconds
//     moments: [{id, label, desc}],              optional extras the creator can tick (cut-out hook, apex type…)
//     directions: [{pack, role: safe|bold|wild, why, moments: [ids], chapters: [storyboard chapters]}] }
// Each direction's chapters cover only the hero beats, in that pack's own vocabulary (packs/<pack>/STORYBOARD.md).
//
// For every direction this builds a shadow project projects/<slug>--dir-<pack> (same footage, transcript and cut;
// library + logos only, no image generation, no music), lets the pack's real engine draw each beat and screenshots
// it (stills.mjs). Directions build in parallel; nothing is rendered to video, so a board costs seconds and $0.
// Output: projects/<slug>/review/direction/<pack>-<n>.jpg, the pack's motion loop, review/direction.json.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PACKS, ROOT, loadPack, loadState, markStage, parseArgs, projectDir, readJson, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const slug = args._[0];
const state = loadState(slug);
const dir = projectDir(slug);
const plan = readJson(path.join(dir, "direction", "plan.json"));
const out = path.join(dir, "review", "direction");
// --only <pack> redoes one style and keeps the others' stills; a full run starts clean.
const only = args.only ? String(args.only).split(",").map((x) => x.trim()).filter(Boolean) : null;
if (only) {
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (only.some((p) => f.startsWith(`${p}-`))) fs.rmSync(path.join(out, f), { force: true });
} else {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
}

const directions = plan.directions.filter((d) => !only || only.includes(d.pack));
if (!directions.length) throw new Error("plan.json has no directions");
for (const d of directions) if (!fs.existsSync(path.join(PACKS, d.pack, "pack.json"))) throw new Error(`unknown pack ${d.pack}`);
if (!fs.existsSync(path.join(dir, "media", "cut.mp4"))) throw new Error("No rough cut yet — run node pipeline/roughcut.mjs first");

const step = (cmd, cmdArgs) =>
  new Promise((resolve, reject) => {
    const p = spawn(cmd, cmdArgs, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] });
    let log = "";
    p.stdout.on("data", (d) => (log += d));
    p.stderr.on("data", (d) => (log += d));
    p.on("close", (code) => (code === 0 ? resolve(log) : reject(new Error(`${path.basename(cmdArgs[0])} failed:\n${log.slice(-1500)}`))));
  });

// A shadow project shares the parent's footage and transcript; only state + storyboard differ.
function shadow(d) {
  const s = `${slug}--dir-${d.pack}`;
  const sd = projectDir(s);
  fs.rmSync(sd, { recursive: true, force: true });
  fs.mkdirSync(path.join(sd, "media"), { recursive: true });
  fs.cpSync(path.join(dir, "transcript"), path.join(sd, "transcript"), { recursive: true });
  for (const f of ["cuts.json", "brief.json", "notes.json", "edits.json"]) if (fs.existsSync(path.join(dir, f))) fs.copyFileSync(path.join(dir, f), path.join(sd, f));
  for (const f of fs.readdirSync(path.join(dir, "media"))) {
    if (/\.(mp4|wav|mov|m4a)$/.test(f)) fs.symlinkSync(path.join(dir, "media", f), path.join(sd, "media", f));
  }
  const { review, ...rest } = state;
  writeJson(path.join(sd, "state.json"), { ...rest, slug: s, pack: d.pack, parent: slug, stages: { ingest: state.stages.ingest, transcribe: state.stages.transcribe, roughcut: state.stages.roughcut } });
  writeJson(path.join(sd, "storyboard.json"), {
    title: plan.title || state.title || slug,
    pack: d.pack,
    direction: true, // assets.mjs: library + logos only
    ...(d.face ? { face: d.face } : {}),
    ...(d.actions ? { actions: d.actions } : {}), // reel-wide moves (e.g. infographic-build break/dim)
    audio: { music: null, autoSfx: false, sfx: [] },
    chapters: d.chapters,
  });
  return s;
}

const t0 = Date.now();
const results = await Promise.all(
  directions.map(async (d) => {
    const s = shadow(d);
    const warnings = [];
    try {
      const a = await step("node", ["pipeline/assets.mjs", s]);
      warnings.push(...a.split("\n").filter((l) => l.startsWith("⚠") && !/licence unverified/.test(l)).map((l) => l.replace(/^⚠\s*/, "")));
      const b = await step("node", ["pipeline/build.mjs", s]);
      warnings.push(...b.split("\n").filter((l) => l.startsWith("⚠")).map((l) => l.replace(/^⚠\s*/, "")));
      await step("node", ["pipeline/stills.mjs", s]);
    } catch (e) {
      return { d, error: e.message.split("\n").slice(0, 6).join("\n"), warnings };
    }
    const stills = readJson(path.join(projectDir(s), "review", "stills.json")).beats.map((b, k) => {
      const file = `direction/${d.pack}-${k + 1}.jpg`;
      fs.copyFileSync(path.join(projectDir(s), "review", b.still), path.join(dir, "review", file));
      const beat = plan.beats.find((x) => b.t >= x.start - 0.05 && b.t <= x.end + 0.05);
      return { file, t: b.shot, beat: beat?.id || b.chapter, what: b.what };
    });
    // How the style moves: its gallery teaser (a still can't show stop-motion, boil or carries).
    const teaser = path.join(ROOT, "gallery", "public", "samples", `${d.pack}.teaser.mp4`);
    let loop = null;
    if (fs.existsSync(teaser)) {
      loop = `direction/${d.pack}-loop.mp4`;
      fs.copyFileSync(teaser, path.join(dir, "review", loop));
    }
    if (!args.keep) fs.rmSync(path.join(projectDir(s), "build", "assets", "cut.mp4"), { force: true });
    // One contact sheet per style, so the check before review is a single look per direction.
    const sheet = `direction/${d.pack}-sheet.jpg`;
    await step("ffmpeg", ["-loglevel", "error", "-y", "-pattern_type", "glob", "-i", path.join(out, `${d.pack}-[0-9]*.jpg`),
      "-vf", `scale=360:-2,tile=${stills.length}x1:padding=8:color=white`, "-frames:v", "1", path.join(dir, "review", sheet)]).catch(() => null);
    return { d, stills, loop, sheet, warnings: [...new Set(warnings)] };
  }),
);

const failed = results.filter((r) => r.error);
for (const r of failed) console.error(`✗ ${r.d.pack}: ${r.error}`);
// With --only, the other styles keep their entries from the last full run.
const prev = only && fs.existsSync(path.join(dir, "review", "direction.json")) ? readJson(path.join(dir, "review", "direction.json")) : null;
const board = {
  generatedAt: new Date().toISOString(),
  title: plan.title || state.title || slug,
  beats: plan.beats,
  moments: plan.moments || [],
  directions: results
    .filter((r) => !r.error)
    .map(({ d, stills, loop, warnings }) => {
      const pack = loadPack(d.pack);
      return { pack: d.pack, label: pack.label, role: d.role, why: d.why, moments: d.moments || [], stills, loop, warnings };
    }),
};
if (prev) {
  const fresh = new Set(board.directions.map((x) => x.pack));
  const order = plan.directions.map((x) => x.pack);
  board.directions = [...prev.directions.filter((x) => !fresh.has(x.pack)), ...board.directions].sort((a, b) => order.indexOf(a.pack) - order.indexOf(b.pack));
}
writeJson(path.join(dir, "review", "direction.json"), board);
console.log(`${board.directions.length} direction${board.directions.length === 1 ? "" : "s"} · ${board.directions.reduce((a, x) => a + x.stills.length, 0)} stills · ${((Date.now() - t0) / 1000).toFixed(1)} s → ${path.join(dir, "review", "direction.json")}`);
for (const x of board.directions) for (const w of x.warnings) console.log(`⚠ ${x.pack}: ${w}`);
console.log(`contact sheets: ${board.directions.map((x) => path.join(dir, "review", `direction/${x.pack}-sheet.jpg`)).join("  ")}`);
console.log(`shadow projects (safe to delete after the pick): ${directions.map((d) => `projects/${slug}--dir-${d.pack}`).join(", ")}`);
if (failed.length) process.exitCode = 1;
else markStage(slug, "direction", { directions: board.directions.map((x) => x.pack) });
