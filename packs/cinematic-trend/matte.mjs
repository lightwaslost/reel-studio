// Person matte for behind-head titles — only for the windows where an `embed` title is on screen.
// Matting the whole clip costs ~45 s of CPU per second of 576×1024 footage; titles cover a few seconds.
// usage: node packs/cinematic-trend/matte.mjs <slug>
// Output: projects/<slug>/media/subject/seg-<k>.webm (VP9 + alpha) + subject.json [{start, duration, file}]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { windows } from "./windows.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const slug = process.argv[2];
const dir = path.join(ROOT, "projects", slug);
const sb = JSON.parse(fs.readFileSync(path.join(dir, "storyboard.json"), "utf8"));
const { cutDuration } = JSON.parse(fs.readFileSync(path.join(dir, "cuts.json"), "utf8"));
const outDir = path.join(dir, "media", "subject");
fs.mkdirSync(outDir, { recursive: true });

const manifestFile = path.join(outDir, "subject.json");
const previous = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, "utf8")) : [];
const segs = [];
for (const [k, [a, b]] of windows(sb, cutDuration).entries()) {
  // Snap to the 30 fps frame grid so matte frames line up with the footage frames exactly.
  const start = Math.floor(a * 30) / 30;
  const duration = Math.ceil((b - start) * 30) / 30;
  const file = `seg-${k}.webm`;
  const reuse = previous.find((p) => p.file === file && p.start === start && p.duration === duration);
  if (!reuse || !fs.existsSync(path.join(outDir, file))) {
    const clip = path.join(outDir, `seg-${k}.mp4`);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", String(start), "-i", path.join(dir, "media", "cut.mp4"), "-t", String(duration), "-an", "-c:v", "libx264", "-crf", "12", "-r", "30", clip]);
    console.log(`matting ${file} (${start.toFixed(2)}s, ${duration.toFixed(2)}s)…`);
    execFileSync("npx", ["--yes", "hyperframes@0.8.124", "remove-background", clip, "-o", path.join(outDir, file), "--device", "cpu", "--quality", "best"], {
      stdio: ["ignore", "ignore", "inherit"],
    });
    fs.rmSync(clip);
  }
  segs.push({ start, duration, file });
}
fs.writeFileSync(manifestFile, JSON.stringify(segs, null, 2));
console.log(`${segs.length} matte segments → ${outDir}`);
