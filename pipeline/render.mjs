// Stage 10 — render: validate the HyperFrames build, render, loudness-normalise, export deliverables.
// usage: node pipeline/render.mjs <slug> [--preview]
//   --preview  draft quality, scaled to 540×960 (fits the review page's 15 MB asset limit)
// Outputs: projects/<slug>/out/{preview.mp4 | final.mp4, captions.srt}
import fs from "node:fs";
import path from "node:path";
import { loadState, markStage, parseArgs, projectDir, readJson, run } from "./lib/util.mjs";

const HF = "hyperframes@0.8.124";
const args = parseArgs();
const slug = args._[0];
const preview = Boolean(args.preview);
loadState(slug);
const dir = projectDir(slug);
const build = path.join(dir, "build");
const out = path.join(dir, "out");
fs.mkdirSync(out, { recursive: true });

const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");
const check = strip(run("npx", ["--yes", HF, "check"], { cwd: build }));
if (!/Check passed/.test(check)) {
  console.error(check.slice(-3000));
  throw new Error("hyperframes check failed — fix the build before rendering");
}

const raw = path.join(out, preview ? "preview.raw.mp4" : "final.raw.mp4");
console.log(`rendering ${preview ? "preview (draft)" : "final (delivery)"}…`);
const t0 = Date.now();
run("npx", ["--yes", HF, "render", "--quality", preview ? "draft" : "delivery", "--fps", "30", "--output", raw, "--quiet"], { cwd: build });
console.log(`rendered in ${Math.round((Date.now() - t0) / 1000)}s`);

// Platform loudness: −14 LUFS integrated, −1 dBTP. Video stream copied untouched (scaled for preview).
const dest = path.join(out, preview ? "preview.mp4" : "final.mp4");
run("ffmpeg", [
  "-y", "-v", "error", "-i", raw,
  ...(preview ? ["-vf", "scale=540:960", "-c:v", "libx264", "-preset", "fast", "-crf", "26"] : ["-c:v", "copy"]),
  "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", preview ? "128k" : "192k",
  "-movflags", "+faststart", dest,
]);
fs.rmSync(raw);

// Sidecar captions for platform-native subtitles.
const words = readJson(path.join(dir, "transcript", "words_cut.json"));
fs.writeFileSync(path.join(out, "captions.srt"), toSrt(words));

const size = (fs.statSync(dest).size / 1e6).toFixed(1);
markStage(slug, preview ? "preview" : "final", { file: dest, sizeMB: Number(size) });
console.log(`→ ${dest} (${size} MB)`);

function toSrt(ws) {
  const lines = [];
  let cur = [];
  const flush = () => {
    if (!cur.length) return;
    lines.push({ start: cur[0].start, end: cur.at(-1).end, text: cur.map((w) => w.text).join(" ") });
    cur = [];
  };
  for (const w of ws) {
    cur.push(w);
    if (cur.length >= 8 || /[.?!]$/.test(w.text)) flush();
  }
  flush();
  const ts = (t) => {
    const ms = Math.round(t * 1000);
    const p = (n, l = 2) => String(n).padStart(l, "0");
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
  };
  return lines.map((l, k) => `${k + 1}\n${ts(l.start)} --> ${ts(l.end)}\n${l.text}\n`).join("\n");
}
