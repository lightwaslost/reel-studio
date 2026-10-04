// Stage 7 — assets: resolve everything the storyboard needs beyond the footage, and record provenance.
// usage: node pipeline/assets.mjs <slug>          (after storyboard.json, before build)
//
// Reads storyboard.audio { music: {intent, gainDb?} | null, sfx: [{at, key, gainDb?}] } plus the pack's
// automatic SFX policy, and every `image` row ({prompt} → OpenRouter, {query} → media-use, {file} → as is).
// Writes projects/<slug>/assets.json (ledger) and projects/<slug>/audio.json (what build/render mix).
import fs from "node:fs";
import path from "node:path";
import { loadPack, loadState, markStage, parseArgs, projectDir, readJson, round, run, writeJson } from "./lib/util.mjs";
import { resolveLogo } from "./lib/logos.mjs";
import { AssetLedger, generateImage, mediaUse, resolveMusic, resolveSfx } from "./lib/media.mjs";

const args = parseArgs();
const slug = args._[0];
const state = loadState(slug);
const dir = projectDir(slug);
const sb = readJson(path.join(dir, "storyboard.json"));
const pack = loadPack(sb.pack || state.pack);
const ledger = new AssetLedger(dir);
const warnings = [];
const rel = (p) => path.relative(dir, p);

// ---------- logos (resolved here so the ledger lists them; build reuses the cache) ----------
for (const ch of sb.chapters)
  for (const row of ch.rows)
    if (row.type === "logos")
      for (const it of row.items) {
        const hit = await resolveLogo(it);
        ledger.add({
          id: `logo:${it.name}`,
          type: "logo",
          name: it.name,
          path: hit ? path.relative(dir, hit.file) : null,
          source: hit?.source || "monogram",
          url: hit?.url || null,
          license: hit?.license || (hit ? "trademark of its owner; used for identification" : null),
        });
      }

// ---------- images ----------
for (const ch of sb.chapters)
  for (const row of ch.rows) {
    if (row.type !== "image") continue;
    const id = `image:${row.id || row.prompt || row.query || row.file}`.slice(0, 120);
    let hit = null;
    try {
      if (row.file) hit = { path: path.resolve(dir, row.file), provider: "creator" };
      else if (row.prompt) hit = await generateImage(row.prompt, { aspect: row.aspect || "16:9", project: slug });
      else if (row.query) hit = mediaUse(dir, "image", row.query);
    } catch (e) {
      warnings.push(`image ${row.id || ""}: ${e.message}`);
    }
    if (!hit) warnings.push(`image ${row.id || row.prompt || row.query}: not resolved`);
    else hit.path = trimLetterbox(hit.path);
    ledger.add({
      id,
      type: "image",
      path: hit ? rel(hit.path) : null,
      source: hit?.provider || null,
      prompt: row.prompt || row.query || null,
      license: hit?.provider?.startsWith("openrouter") ? "AI-generated for this project" : hit?.provider === "creator" ? "creator-supplied" : "HeyGen catalog",
    });
    row.asset = id;
  }

// ---------- sound effects ----------
const auto = pack.sound?.auto || {};
const cues = [...(sb.audio?.sfx || [])];
if (sb.audio?.autoSfx !== false) {
  for (const ch of sb.chapters) {
    if (auto.chapter && ch.start > 0) cues.push({ at: ch.start, key: auto.chapter.key, gainDb: auto.chapter.gainDb, auto: true });
    for (const row of ch.rows) {
      const rule = auto[row.type] || auto.row;
      const subs = subLists(row).flatMap((k) => row[k].map((i) => i.at)).filter((t) => Number.isFinite(t));
      const rowAt = row.at ?? (subs.length ? Math.min(...subs) : undefined);
      if (!rule || rowAt === undefined) continue;
      cues.push({ at: rowAt, key: rule.key, gainDb: rule.gainDb, auto: true });
    }
  }
  for (const a of sb.actions || []) if (auto[a.type]) cues.push({ at: a.at, key: auto[a.type].key, gainDb: auto[a.type].gainDb, auto: true });
}
// Explicit cues win; drop auto cues that crowd another cue (< minGap apart).
const minGap = auto.minGap ?? 0.35;
cues.sort((a, b) => a.at - b.at || Number(a.auto) - Number(b.auto));
const kept = [];
for (const c of cues) {
  const near = kept.find((k) => Math.abs(k.at - c.at) < minGap);
  if (near && c.auto) continue;
  kept.push(c);
}
const sfx = [];
for (const c of kept) {
  const hit = resolveSfx(dir, c.key);
  if (!hit) {
    warnings.push(`sfx "${c.key}" not resolved`);
    continue;
  }
  ledger.add({ id: `sfx:${c.key}`, type: "sfx", path: rel(hit.path), source: hit.provider, license: "HyperFrames bundled SFX library", description: hit.description });
  const duration = hit.duration ?? Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", hit.path]).trim());
  sfx.push({ at: round(c.at, 3), key: c.key, path: rel(hit.path), gainDb: c.gainDb ?? -12, duration: round(duration, 3) });
}

// ---------- music ----------
let music = null;
const want = sb.audio?.music === undefined ? pack.sound?.music : sb.audio.music;
if (want && want.intent) {
  const hit = resolveMusic(dir, want.intent);
  if (hit) {
    ledger.add({ id: "music", type: "music", path: rel(hit.path), source: hit.provider, license: hit.license || "HeyGen catalog", intent: want.intent, description: hit.description });
    music = { path: rel(hit.path), gainDb: want.gainDb ?? -20, duck: want.duck !== false, intent: want.intent };
  } else {
    warnings.push(`music "${want.intent}": no track — add one to library/music/ or sign in to the heygen CLI`);
  }
}

ledger.save();
writeJson(path.join(dir, "audio.json"), { music, sfx });
writeJson(path.join(dir, "storyboard.json"), sb); // image rows now carry their asset ids
markStage(slug, "assets", { items: ledger.items.length, sfx: sfx.length, music: Boolean(music), warnings });
console.log(`assets: ${ledger.items.length} in ledger · ${sfx.length} sfx cues · music ${music ? music.intent : "none"}`);
for (const w of warnings) console.warn(`⚠ ${w}`);

// Every array-of-objects field on a row is a timed sub-list (items, chips, countries, cards, …).
function subLists(row) {
  return Object.keys(row).filter((k) => Array.isArray(row[k]) && row[k].length && typeof row[k][0] === "object" && !Array.isArray(row[k][0]));
}

// Stock stills often arrive letterboxed (black bars baked in). Detect with ffmpeg cropdetect and write a
// trimmed copy next to the project's media when the bars take more than 3% of either dimension.
function trimLetterbox(file) {
  try {
    const log = run("bash", ["-c", `ffmpeg -v info -loop 1 -t 0.3 -i '${file}' -vf cropdetect=24:2:0 -f null - 2>&1 | grep -o 'crop=[0-9:]*' | tail -1`]).trim();
    const m = log.match(/crop=(\d+):(\d+):(\d+):(\d+)/);
    if (!m) return file;
    const [w, h] = run("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "csv=p=0", file]).trim().split(",").map(Number);
    const [cw, ch] = [Number(m[1]), Number(m[2])];
    if (cw >= w * 0.97 && ch >= h * 0.97) return file;
    const out = path.join(dir, "media", "images", `trim-${path.basename(file).replace(/\.\w+$/, "")}.jpg`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    run("ffmpeg", ["-y", "-v", "error", "-i", file, "-vf", m[0], "-q:v", "2", out]);
    console.log(`trimmed letterbox ${path.basename(file)} ${w}x${h} → ${cw}x${ch}`);
    return out;
  } catch {
    return file;
  }
}
