// Publish the asset library to the gallery for review: a small WebP per asset (alpha kept) and, for green-screen
// clips, a small alpha WebM loop → gallery/public/library/, plus gallery/data/library.json.
// usage: node pipeline/gallery-library.mjs [--force]
import fs from "node:fs";
import path from "node:path";
import { assetPath, loadIndex } from "./lib/library.mjs";
import { ROOT, parseArgs, run, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const OUT = path.join(ROOT, "gallery", "public", "library");
fs.mkdirSync(OUT, { recursive: true });

const items = loadIndex().items.filter((r) => !r.rejected && fs.existsSync(assetPath(r)));
const keep = new Set();
const rows = [];
for (const r of items) {
  const thumb = `${r.id}.webp`;
  const src = r.kind === "clip" ? assetPath(r).replace(/\.\w+$/, ".poster.png") : assetPath(r);
  if (!fs.existsSync(src)) continue;
  keep.add(thumb);
  if (args.force || !fs.existsSync(path.join(OUT, thumb))) {
    // 320 px on the long side; backgrounds keep their 9:16-ish shape.
    run("ffmpeg", ["-v", "error", "-y", "-i", src, "-vf", "scale='if(gt(iw,ih),320,-2)':'if(gt(iw,ih),-2,320)'", "-quality", "72", "-frames:v", "1", path.join(OUT, thumb)]);
  }
  let video = null;
  if (r.kind === "clip" || (r.kind === "background" && /\.mp4$/.test(r.file))) {
    video = `${r.id}.${r.alpha ? "webm" : "mp4"}`;
    keep.add(video);
    if (args.force || !fs.existsSync(path.join(OUT, video))) {
      const t = ["-t", String(Math.min(r.duration || 6, 6))];
      const enc = r.alpha
        ? ["-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "40", "-auto-alt-ref", "0"]
        : ["-c:v", "libx264", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
      const dec = r.alpha ? ["-c:v", "libvpx-vp9"] : [];
      run("ffmpeg", ["-v", "error", "-y", ...dec, "-i", assetPath(r), ...t, "-vf", "scale=-2:320", "-an", ...enc, path.join(OUT, video)]);
    }
  }
  rows.push({
    id: r.id,
    kind: r.kind,
    tags: r.tags || [],
    w: r.w,
    h: r.h,
    alpha: !!r.alpha,
    bw: !!r.bw,
    rating: r.rating || 0,
    licence: r.licence,
    source: r.source?.url || null,
    thumb: `/library/${thumb}`,
    video: video ? `/library/${video}` : null,
  });
}
// Drop published files for assets since rejected or removed.
for (const f of fs.readdirSync(OUT)) if (!keep.has(f)) fs.rmSync(path.join(OUT, f));
rows.sort((a, b) => a.kind.localeCompare(b.kind) || b.rating - a.rating || a.id.localeCompare(b.id));
writeJson(path.join(ROOT, "gallery", "data", "library.json"), { updatedAt: new Date().toISOString(), items: rows });
const kb = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0) / 1024;
console.log(`${rows.length} assets → gallery/public/library (${(kb / 1024).toFixed(1)} MB)`);
