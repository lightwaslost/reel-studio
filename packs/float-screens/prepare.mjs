// Runs from pipeline/build.mjs before compose: a local person matte (background removed, free, CoreML/CPU via
// `hyperframes remove-background`) for the `cutout` chapters, so screens can pass behind the speaker. Cached.
// Only the speaker's column is matted: x = focus ± 480 px of the 1920 × 1080 a-roll, at 0.75× (720 × 810).
// Output: projects/<slug>/media/subject/cut-<k>.webm (VP9 + alpha) + cutout.json [{start, duration, file, crop}]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const slug = process.argv[2];
const dir = path.join(ROOT, "projects", slug);
const sb = JSON.parse(fs.readFileSync(path.join(dir, "storyboard.json"), "utf8"));
const { cutDuration } = JSON.parse(fs.readFileSync(path.join(dir, "cuts.json"), "utf8"));
const fx = sb.face?.focus?.[0] ?? 960;
const crop = { x: Math.max(0, Math.min(1920 - 960, Math.round(fx - 480))), y: 0, w: 960, h: 1080, scale: 0.75 };
const outDir = path.join(dir, "media", "subject");
fs.mkdirSync(outDir, { recursive: true });
const manifestFile = path.join(outDir, "cutout.json");
const previous = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, "utf8")) : [];
// windows: each cutout chapter, padded 0.7 s for the cross-fades, merged when they touch
const wins = [];
for (const ch of [...sb.chapters].sort((a, b) => a.start - b.start).filter((c) => c.layout === "cutout")) {
  const a = Math.max(0, ch.start - 0.7), b = Math.min(cutDuration, ch.end + 0.7);
  if (wins.length && a <= wins.at(-1)[1]) wins.at(-1)[1] = b;
  else wins.push([a, b]);
}
const segs = [];
for (const [k, [a, b]] of wins.entries()) {
  const start = Math.floor(a * 30) / 30;
  const duration = Math.floor((b - start) * 30) / 30;
  const file = `cut-${k}.webm`;
  const same = previous.find((p) => p.file === file && p.start === start && p.duration === duration && JSON.stringify(p.crop) === JSON.stringify(crop));
  if (!same || !fs.existsSync(path.join(outDir, file))) {
    const clip = path.join(outDir, `cut-${k}.mp4`);
    const W = Math.round(crop.w * crop.scale), H = Math.round(crop.h * crop.scale);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", String(start), "-i", path.join(dir, "media", "cut.mp4"), "-t", String(duration), "-an", "-vf", `crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},scale=${W}:${H}`, "-c:v", "libx264", "-crf", "12", "-r", "30", clip]);
    console.log(`matting ${file} (${start.toFixed(2)}s, ${duration.toFixed(2)}s)…`);
    execFileSync("npx", ["--yes", "hyperframes@0.8.124", "remove-background", clip, "-o", path.join(outDir, file), "--quality", "best"], { stdio: ["ignore", "ignore", "inherit"] });
    fs.rmSync(clip);
  }
  segs.push({ start, duration, file, crop });
}
fs.writeFileSync(manifestFile, JSON.stringify(segs, null, 2));
if (segs.length) console.log(`${segs.length} cutout matte segment(s) → ${path.relative(ROOT, outDir)}`);
