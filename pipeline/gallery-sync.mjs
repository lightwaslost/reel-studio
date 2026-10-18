// Publish every style pack that has a sample render into the gallery app (gallery/).
// usage: node pipeline/gallery-sync.mjs [--demo chips-supply-chain] [--pack a,b]
// For pack P the sample is projects/<demo>-<P>, projects/<demo> or a shadow projects/<demo>--<variant>
// (lib/util.mjs demoProject) made with P. Writes gallery/public/samples/<P>.{mp4,teaser.mp4,webp} and
// gallery/data/packs.json. Each entry records its `demo`; packs with no render for this demo (or left out by
// --pack) keep their previous entry, so a run for one demo never drops another demo's styles.
import fs from "node:fs";
import path from "node:path";
import { PACKS, ROOT, demoProject, parseArgs, readJson, round, run, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const demo = args.demo || "chips-supply-chain";
const outDir = path.join(ROOT, "gallery", "public", "samples");
fs.mkdirSync(outDir, { recursive: true });

const dataFile = path.join(ROOT, "gallery", "data", "packs.json");
const prev = fs.existsSync(dataFile) ? readJson(dataFile) : { packs: [] };
const prevBy = new Map(prev.packs.map((p) => [p.name, { demo: prev.demo, ...p }]));
const only = args.pack ? new Set(String(args.pack).split(",")) : null;

const meta = (pack) => ({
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
});

const packs = [];
for (const name of fs.readdirSync(PACKS).sort()) {
  const pf = path.join(PACKS, name, "pack.json");
  if (!fs.existsSync(pf)) continue;
  const pack = readJson(pf);
  // Unfinished packs still carry the scaffold's placeholder copy — keep them out of the public gallery.
  if (!pack.gallery?.tagline || /One line a creator would understand/.test(pack.gallery.tagline)) {
    console.warn(`skip ${name}: gallery copy not written yet`);
    continue;
  }
  // Keep the previous sample (and its demo), with the copy refreshed from pack.json, which may have grown since.
  const keep = () => {
    const old = prevBy.get(name);
    if (!old || !fs.existsSync(path.join(ROOT, "gallery", "public", old.sample.video))) return false;
    return packs.push({ ...old, ...meta(pack), sample: old.sample, demo: old.demo });
  };
  if (only && !only.has(name)) {
    keep();
    continue;
  }
  const proj = demoProject(demo, name);
  if (!proj) {
    if (!keep()) console.warn(`skip ${name}: no sample render`);
    continue;
  }
  const src = path.join(proj, "out", "final.mp4");
  const mp4 = path.join(outDir, `${name}.mp4`);
  const teaser = path.join(outDir, `${name}.teaser.mp4`);
  const webp = path.join(outDir, `${name}.webp`);
  const at = pack.gallery?.teaserAt ?? 33; // a graphics-heavy moment of the demo (the machines' logos)
  // Style page: 540p, 2 s keyframes (fast seeking), faststart. Grid: a 6 s silent 360p teaser + a WebP poster.
  // Keeps the home page to ~250 KB per card instead of a 7 MB full reel.
  if (args.force || ![mp4, teaser, webp].every(fs.existsSync) || fs.statSync(mp4).mtimeMs < fs.statSync(src).mtimeMs) {
    run("ffmpeg", ["-y", "-v", "error", "-i", src, "-vf", "scale=540:960", "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-g", "60", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", mp4]);
    run("ffmpeg", ["-y", "-v", "error", "-ss", String(at), "-i", src, "-t", "6", "-an", "-vf", "scale=360:640", "-c:v", "libx264", "-preset", "slow", "-crf", "30", "-movflags", "+faststart", teaser]);
    run("ffmpeg", ["-y", "-v", "error", "-ss", String(at + 1), "-i", src, "-frames:v", "1", "-vf", "scale=360:640", "-c:v", "libwebp", "-quality", "72", webp]);
    fs.rmSync(path.join(outDir, `${name}.jpg`), { force: true });
  }
  const duration = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).trim());
  packs.push({
    name,
    demo,
    ...meta(pack),
    sample: { video: `/samples/${name}.mp4`, teaser: `/samples/${name}.teaser.mp4`, poster: `/samples/${name}.webp`, duration: round(duration, 1), sizeMB: round(fs.statSync(mp4).size / 1e6, 1) },
  });
}
writeJson(dataFile, { demo: prev.demo || demo, generatedAt: new Date().toISOString(), packs });
console.log(`gallery: ${packs.length} packs → gallery/data/packs.json`);
