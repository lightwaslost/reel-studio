// Publish every pack's content blocks to the gallery: for each pack's demo render, one poster + a 2.5 s loop per
// canonical block (pipeline/lib/blocks.mjs), cut from the beat where that block lands.
// usage: node pipeline/gallery-blocks.mjs [--demo chips-supply-chain] [--pack <name>] [--replace]
// Reads {storyboard.json, out/final.mp4} of the pack's demo project (lib/util.mjs demoProject: <demo>-<pack>,
// <demo>, or a shadow <demo>--<variant>). Writes gallery/public/blocks/<pack>/<block>.{jpg,mp4}
// and gallery/data/blocks.json. Re-cuts only when the render is newer than the existing cut.
// A style can show blocks from several demo reels: entries carry `demo` (missing = the file's top-level demo).
// Clip files are named per block id, so a run for one demo never touches a block another demo already holds
// (e.g. grid-collage's board/chat/cctv/price/timeline come from openai-spy); --replace lets this demo take them.
import fs from "node:fs";
import path from "node:path";
import { BLOCKS, blockOf } from "./lib/blocks.mjs";
import { PACKS, ROOT, demoProject, parseArgs, readJson, round, run, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const demo = args.demo || "chips-supply-chain";
const outRoot = path.join(ROOT, "gallery", "public", "blocks");
const dataFile = path.join(ROOT, "gallery", "data", "blocks.json");
const prev = fs.existsSync(dataFile) ? readJson(dataFile) : { packs: {} };
const packs = { ...prev.packs };

const subTimes = (row) =>
  Object.values(row)
    .filter((v) => Array.isArray(v) && v.length && typeof v[0] === "object")
    .flat()
    .map((i) => i.at)
    .filter(Number.isFinite);

for (const name of fs.readdirSync(PACKS)) {
  if (args.pack && args.pack !== name) continue;
  if (!fs.existsSync(path.join(PACKS, name, "pack.json"))) continue;
  const proj = demoProject(demo, name);
  if (!proj) continue;
  const src = path.join(proj, "out", "final.mp4");
  const sb = readJson(path.join(proj, "storyboard.json"));
  const D = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).trim());

  // Candidate beats per block: the moment the row's last element has landed (like stills.mjs), inside its chapter.
  const cands = new Map();
  // pack.json gallery.skipBlocks: block ids not to cut (e.g. a beat that is all third-party footage full-frame)
  const skip = new Set(readJson(path.join(PACKS, name, "pack.json")).gallery?.skipBlocks || []);
  for (const ch of sb.chapters)
    for (const row of ch.rows) {
      const b = blockOf(row.type);
      if (!b || skip.has(b)) continue;
      const times = [row.at, ...subTimes(row)].filter(Number.isFinite);
      const first = times.length ? Math.min(...times) : ch.start;
      const last = times.length ? Math.max(...times) : ch.start;
      const shot = Math.max(first, Math.min(last + 0.6, ch.end - 0.5)); // clear of a block's exit animation
      const what = (row.countries || []).map((c) => c.label || c.name).join(", ") || row.text || row.name || row.title || row.value || row.lead || (row.items || []).map((i) => i.name || i.text || i.label || i.value).filter(Boolean).slice(0, 3).join(", ") || row.label || row.tag || row.type;
      if (!cands.has(b)) cands.set(b, []);
      cands.get(b).push({ type: row.type, shot, first, what: String(what).slice(0, 60) });
    }

  const dir = path.join(outRoot, name);
  fs.mkdirSync(dir, { recursive: true });
  // Keep blocks that other demo reels contributed; this demo re-cuts only its own (and new ids).
  const entries = Object.fromEntries(Object.entries(prev.packs?.[name]?.blocks || {}).filter(([b, e]) => (e.demo || prev.demo) !== demo && !(args.replace && cands.has(b))));
  for (const [b, list] of cands) {
    if (entries[b]) continue; // held by another demo reel
    // the beat with the most elements landed tends to read best; ties → the earliest
    const c = list.sort((x, y) => y.shot - y.first - (x.shot - x.first) || x.shot - y.shot)[0];
    const webp = path.join(dir, `${b}.webp`), mp4 = path.join(dir, `${b}.mp4`);
    // the loop starts just as the block lands and holds on it (never on the face before it)
    const t0 = Math.max(0, Math.min(c.shot - 0.9, D - 2.5));
    if (args.force || !fs.existsSync(mp4) || fs.statSync(mp4).mtimeMs < fs.statSync(src).mtimeMs) {
      // small: the Blocks page shows ~150 of these at ~170 px wide
      run("ffmpeg", ["-y", "-v", "error", "-ss", String(c.shot), "-i", src, "-frames:v", "1", "-vf", "scale=270:480", "-c:v", "libwebp", "-quality", "70", webp]);
      run("ffmpeg", ["-y", "-v", "error", "-ss", String(t0), "-i", src, "-t", "2.5", "-an", "-vf", "scale=360:640", "-c:v", "libx264", "-preset", "slow", "-crf", "31", "-movflags", "+faststart", mp4]);
      fs.rmSync(path.join(dir, `${b}.jpg`), { force: true });
    }
    entries[b] = { type: c.type, what: c.what, at: round(c.shot, 2), demo, poster: `/blocks/${name}/${b}.webp`, video: `/blocks/${name}/${b}.mp4` };
  }
  packs[name] = { label: readJson(path.join(PACKS, name, "pack.json")).label, blocks: entries };
  console.log(`${name}: ${Object.keys(entries).length} blocks (${Object.keys(entries).join(", ")})`);
}

writeJson(dataFile, { demo: prev.demo || demo, generatedAt: new Date().toISOString(), blocks: BLOCKS.map(({ id, label, when }) => ({ id, label, when })), packs });
console.log(`→ ${path.relative(ROOT, dataFile)}`);
