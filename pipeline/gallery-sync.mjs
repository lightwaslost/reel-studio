// Publish every style pack that has a sample render into the gallery app (gallery/).
// usage: node pipeline/gallery-sync.mjs [--demo chips-supply-chain]
// For pack P the sample is projects/<demo>-<P>/out/final.mp4, or projects/<demo>/out/final.mp4 when that
// project was made with P. Writes gallery/public/samples/<P>.{mp4,jpg} and gallery/data/packs.json.
import fs from "node:fs";
import path from "node:path";
import { PACKS, ROOT, parseArgs, readJson, round, run, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const demo = args.demo || "chips-supply-chain";
const outDir = path.join(ROOT, "gallery", "public", "samples");
fs.mkdirSync(outDir, { recursive: true });

const packs = [];
for (const name of fs.readdirSync(PACKS)) {
  const pf = path.join(PACKS, name, "pack.json");
  if (!fs.existsSync(pf)) continue;
  const pack = readJson(pf);
  // Unfinished packs still carry the scaffold's placeholder copy — keep them out of the public gallery.
  if (!pack.gallery?.tagline || /One line a creator would understand/.test(pack.gallery.tagline)) {
    console.warn(`skip ${name}: gallery copy not written yet`);
    continue;
  }
  const candidates = [path.join(ROOT, "projects", `${demo}-${name}`), path.join(ROOT, "projects", demo)];
  const proj = candidates.find((d) => {
    const st = path.join(d, "state.json");
    return fs.existsSync(path.join(d, "out", "final.mp4")) && fs.existsSync(st) && (readJson(st).pack || "infographic-build") === name;
  });
  if (!proj) {
    console.warn(`skip ${name}: no sample render`);
    continue;
  }
  const src = path.join(proj, "out", "final.mp4");
  const mp4 = path.join(outDir, `${name}.mp4`);
  const jpg = path.join(outDir, `${name}.jpg`);
  // 720p, faststart, modest bitrate: these autoplay muted in a grid.
  if (!fs.existsSync(mp4) || fs.statSync(mp4).mtimeMs < fs.statSync(src).mtimeMs) {
    run("ffmpeg", ["-y", "-v", "error", "-i", src, "-vf", "scale=720:1280", "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", mp4]);
    run("ffmpeg", ["-y", "-v", "error", "-ss", "40", "-i", src, "-frames:v", "1", "-vf", "scale=720:1280", "-q:v", "4", jpg]);
  }
  const duration = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).trim());
  packs.push({
    name,
    label: pack.label,
    summary: pack.summary,
    tagline: pack.gallery?.tagline || pack.summary,
    bestFor: pack.gallery?.bestFor || [],
    tags: pack.gallery?.tags || [],
    references: pack.gallery?.references || [],
    components: pack.components || [],
    pacing: pack.pacing || {},
    soundNotes: pack.sound?.notes || "",
    jumpCuts: pack.jumpCuts || "",
    sample: { video: `/samples/${name}.mp4`, poster: `/samples/${name}.jpg`, duration: round(duration, 1), sizeMB: round(fs.statSync(mp4).size / 1e6, 1) },
  });
}
writeJson(path.join(ROOT, "gallery", "data", "packs.json"), { demo, generatedAt: new Date().toISOString(), packs });
console.log(`gallery: ${packs.length} packs → gallery/data/packs.json`);
