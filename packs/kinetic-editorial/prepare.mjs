// kinetic-editorial media prep (run by pipeline/build.mjs before compose). Everything is cached in
// projects/<slug>/media/kin/ and keyed by its inputs, so rebuilds are cheap.
//  1. footage rows {src, from, dur}  → a trimmed, silent, size-capped H.264 clip (kin/<id>.mp4)
//  2. image rows with matte: true    → background removed locally (kin/<id>-cut.png)
//  3. chapters with layout "cut"     → the speaker matted out of the a-roll (kin/cut-<k>.webm, VP9 + alpha)
// Mattes use `npx hyperframes remove-background` (local model, CoreML/CPU, free; never HeyGen).
// Output manifest: kin/manifest.json { rows: {id: {file, w, h, dur}}, cut: [{start, duration, file, crop}] }
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const slug = process.argv[2];
const dir = path.join(ROOT, "projects", slug);
const sb = JSON.parse(fs.readFileSync(path.join(dir, "storyboard.json"), "utf8"));
const pack = JSON.parse(fs.readFileSync(path.join(HERE, "pack.json"), "utf8"));
const { cutDuration } = JSON.parse(fs.readFileSync(path.join(dir, "cuts.json"), "utf8"));
const out = path.join(dir, "media", "kin");
fs.mkdirSync(out, { recursive: true });
const manFile = path.join(out, "manifest.json");
const prev = fs.existsSync(manFile) ? JSON.parse(fs.readFileSync(manFile, "utf8")) : { rows: {}, cut: [] };
const man = { rows: {}, cut: [] };
const HF = ["--yes", "hyperframes@0.8.124", "remove-background"];
const key = (o) => crypto.createHash("sha1").update(JSON.stringify(o)).digest("hex").slice(0, 10);
const probe = (f) => {
  const j = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", f], { encoding: "utf8" }));
  return { w: j.streams[0].width, h: j.streams[0].height, dur: Number(j.format.duration) || 0 };
};
const abs = (f) => (path.isAbsolute(f) ? f : path.join(dir, f));

for (const ch of sb.chapters)
  for (const row of ch.rows) {
    if (row.src) {
      const src = abs(row.src);
      const dur = row.dur ?? Math.max(0.5, (row.until ?? ch.end) - (row.at ?? ch.start) + 0.6);
      const k = key({ src, from: row.from || 0, dur, v: 2 });
      const file = `${row.id}-${k}.mp4`;
      const dest = path.join(out, file);
      if (!fs.existsSync(dest)) {
        // long side ≤ 1920, even sizes; no audio (the voice is the only dialogue track)
        execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", String(row.from || 0), "-i", src, "-t", String(dur), "-an",
          "-vf", "scale='if(gt(iw,ih),min(1920,iw),-2)':'if(gt(iw,ih),-2,min(1920,ih))',fps=30,format=yuv420p",
          "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-movflags", "+faststart", dest]);
        console.log(`footage ${row.id}: ${path.basename(src)} @${row.from || 0}s for ${dur.toFixed(2)}s`);
      }
      man.rows[row.id] = { file, ...probe(dest) };
    } else if (row.file && row.matte) {
      const src = abs(row.file);
      const k = key({ src, v: 1 });
      const file = `${row.id}-${k}-cut.png`;
      const dest = path.join(out, file);
      if (!fs.existsSync(dest)) {
        execFileSync("npx", [...HF, src, "-o", dest], { stdio: ["ignore", "ignore", "inherit"] });
        console.log(`matte ${row.id}: ${path.basename(src)}`);
      }
      man.rows[row.id] = { file, ...probe(dest) };
    }
  }

// speaker matte: each "cut" chapter, padded 0.4 s for the hand-offs, merged when they touch
const S = pack.layout.source, MC = pack.layout.faceFrames.cut.matteCrop;
const fx = sb.face?.focus?.[0] ?? S.fx;
const crop = { x: Math.max(0, Math.min(S.w - MC.w, Math.round(fx - MC.w / 2))), y: 0, w: MC.w, h: MC.h, scale: MC.scale };
const wins = [];
for (const ch of [...sb.chapters].sort((a, b) => a.start - b.start).filter((c) => c.layout === "cut")) {
  const a = Math.max(0, ch.start - 0.4), b = Math.min(cutDuration, ch.end + 0.4);
  if (wins.length && a <= wins.at(-1)[1]) wins.at(-1)[1] = b;
  else wins.push([a, b]);
}
for (const [k, [a, b]] of wins.entries()) {
  const start = Math.floor(a * 30) / 30, duration = Math.floor((b - start) * 30) / 30;
  const file = `cut-${k}-${key({ start, duration, crop })}.webm`;
  const dest = path.join(out, file);
  if (!fs.existsSync(dest)) {
    const tmp = path.join(out, `cut-${k}.tmp.mp4`);
    const W = Math.round(crop.w * crop.scale), H = Math.round(crop.h * crop.scale);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", String(start), "-i", path.join(dir, "media", "cut.mp4"), "-t", String(duration), "-an", "-vf", `crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},scale=${W}:${H}`, "-c:v", "libx264", "-crf", "12", "-r", "30", tmp]);
    console.log(`matting speaker ${start.toFixed(2)}–${(start + duration).toFixed(2)} s…`);
    execFileSync("npx", [...HF, tmp, "-o", dest, "--quality", "best"], { stdio: ["ignore", "ignore", "inherit"] });
    fs.rmSync(tmp);
  }
  man.cut.push({ start, duration, file, crop });
}
// drop stale cache files
const keep = new Set([...Object.values(man.rows).map((r) => r.file), ...man.cut.map((c) => c.file), "manifest.json"]);
for (const f of fs.readdirSync(out)) if (!keep.has(f) && !f.endsWith(".tmp.mp4")) fs.rmSync(path.join(out, f));
fs.writeFileSync(manFile, JSON.stringify(man, null, 2));
console.log(`kin prep: ${Object.keys(man.rows).length} media rows, ${man.cut.length} speaker matte segment(s)`);
void prev;
