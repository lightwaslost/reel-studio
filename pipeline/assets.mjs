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
import { assetPath, resolveAsset } from "./lib/library.mjs";
import { AssetLedger, generateImage, generateMusic, loadKit, mediaUse, resolveMusic, resolveSfx } from "./lib/media.mjs";
import { layoutTimeline } from "./lib/compose-kit.mjs";
import { musicCues, pickVariant, placeCue, segmentsFrom, thinCues, velocityDb } from "./lib/sound.mjs";

const args = parseArgs();
const slug = args._[0];
const state = loadState(slug);
const dir = projectDir(slug);
const sb = readJson(path.join(dir, "storyboard.json"));
const pack = loadPack(sb.pack || state.pack);
const ledger = new AssetLedger(dir);
// Direction previews (G0) are free: library and logos only, no image generation before the creator picks.
const noGenerate = !!sb.direction || process.env.REEL_NO_GENERATE === "1";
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
    // Image rows, plus any row (cutout, item, …) that names an image by prompt / query / file.
    if (!(row.type === "image" || row.prompt || row.query || row.file)) continue;
    const id = `image:${row.id || row.prompt || row.query || row.file}`.slice(0, 120);
    let hit = null;
    try {
      if (row.file) hit = { path: path.resolve(dir, row.file), provider: "creator" };
      else if (row.prompt && noGenerate) warnings.push(`image ${row.id || ""}: generation skipped in a direction preview`);
      else if (row.prompt) hit = await generateImage(row.prompt, { aspect: row.aspect || "16:9", project: slug });
      else if (row.query) hit = mediaUse(dir, "image", row.query);
    } catch (e) {
      warnings.push(`image ${row.id || ""}: ${e.message}`);
    }
    if (!hit) warnings.push(`image ${row.id || row.prompt || row.query}: not resolved`);
    else {
      hit.path = trimLetterbox(hit.path);
      // media-use has no minimum-size option; catalog hits can be 270–620 px tall, too small for full-frame 9:16.
      const h = imageHeight(hit.path);
      if (row.query && h && h < 900) warnings.push(`image ${row.id || row.query}: only ${h}px tall — try another query, or fit "contain"`);
    }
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

// ---------- library assets (collage worlds) ----------
// Any row, or item of a row, may ask the asset library for parts: lib: {object: "money bag", hand: "drop", …}
// (kinds: object, hand, shape, texture, background, clip). Each is resolved (library first, else generated and
// added to the library), copied into media/library/, and its ledger id written to <node>.libAsset[kind].
// The pack may ask for reel-wide parts too: pack.json "library": {background: "grid paper", texture: "paper grain"}.
{
  const used = new Set();
  const libDir = path.join(dir, "media", "library");
  const take = async (kind, query, seed) => {
    const id = `lib:${kind}:${query}:${seed}`.slice(0, 160);
    try {
      const rec = await resolveAsset(kind, query, { used, seed, licensed: !!sb.licensedOnly, generate: noGenerate ? null : generateImage, project: slug });
      if (!rec) { warnings.push(`library ${kind} "${query}": nothing found`); return null; }
      fs.mkdirSync(libDir, { recursive: true });
      const dest = path.join(libDir, path.basename(rec.file));
      if (!fs.existsSync(dest)) fs.copyFileSync(assetPath(rec), dest);
      const poster = assetPath(rec).replace(/\.webm$/, ".poster.png");
      if (rec.kind === "clip" && fs.existsSync(poster)) fs.copyFileSync(poster, dest.replace(/\.webm$/, ".poster.png"));
      ledger.add({ id, type: `library:${kind}`, path: rel(dest), source: rec.source?.url || rec.source?.provider || null, asset: rec.id, license: rec.licence, w: rec.w, h: rec.h, alpha: rec.alpha, bw: rec.bw });
      if (rec.licence === "unverified") warnings.push(`library ${kind} "${query}" → ${rec.id}: licence unverified (Pinterest) — check before publishing`);
      return id;
    } catch (e) {
      warnings.push(`library ${kind} "${query}": ${e.message.split("\n")[0]}`);
      return null;
    }
  };
  let n = 0;
  const visit = async (node) => {
    if (!node?.lib) return;
    node.libAsset = {};
    for (const [kind, query] of Object.entries(node.lib)) if (query) node.libAsset[kind] = await take(kind, String(query), n++);
  };
  for (const ch of sb.chapters)
    for (const row of ch.rows) {
      await visit(row);
      for (const it of row.items || []) await visit(it);
    }
  if (pack.library) {
    sb.libAsset = {};
    for (const [kind, q] of Object.entries(pack.library)) for (const [i, query] of [q].flat().entries()) (sb.libAsset[kind] ||= []).push(await take(kind, query, 1000 + i));
  }
}

// ---------- sound effects ----------
const auto = pack.sound?.auto || {};
const cues = [...(sb.audio?.sfx || [])];
if (sb.audio?.autoSfx !== false) {
  for (const ch of sb.chapters) {
    // when: "change" → only where the page visibly changes: a new sheet, a bg invert (either way), entering full frame.
    const prev = sb.chapters[sb.chapters.indexOf(ch) - 1];
    const changes = !prev || ch.sheet || (ch.bg || null) !== (prev.bg || null) || (ch.layout === "full" && prev.layout !== "full");
    if (auto.chapter && ch.start > 0 && (auto.chapter.when !== "change" || changes)) cues.push({ at: ch.start, key: auto.chapter.key, gainDb: auto.chapter.gainDb, auto: true });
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
// The hand's verb is an action with a material (grid-collage object beats): press → click, punch → punch, …
// pack.sound.auto.verbs maps verb → {key, gainDb?}; the cue lands on the hand's contact (handAt) when given.
const verbs = auto.verbs || {};
if (sb.audio?.autoSfx !== false)
  for (const ch of sb.chapters)
    for (const row of ch.rows)
      if (row.verb && verbs[row.verb]) cues.push({ at: row.handAt ?? row.at, key: verbs[row.verb].key, gainDb: verbs[row.verb].gainDb, auto: true });
// Explicit cues win; drop auto cues that crowd another cue (< minGap apart).
const minGap = auto.minGap ?? 0.35;
cues.sort((a, b) => a.at - b.at || Number(a.auto) - Number(b.auto));
const crowded = [];
for (const c of cues) {
  const near = crowded.find((k) => Math.abs(k.at - c.at) < minGap);
  if (near && c.auto) continue;
  crowded.push(c);
}
// Level by material: a pack's sound.materials[key].gainDb sets the level (a cue nudges it with trimDb); keys
// without a material level keep the cue's gainDb. Then fewer, better events: runs of one sound thinned, 40 ms
// collisions resolved (lib/sound.mjs thinCues).
const materials = pack.sound?.materials || {};
for (const c of crowded) if (materials[c.key]?.gainDb != null) c.gainDb = materials[c.key].gainDb + (c.trimDb || 0);
const kept = sb.audio?.thin === false ? crowded : thinCues(crowded, pack.sound?.thin || {});
if (kept.length < crowded.length) console.log(`sfx: ${crowded.length} cues → ${kept.length} (runs thinned, collisions dropped)`);
const kit = loadKit(pack.name) || [];
const seen = {};
const sfx = [];
for (const c of kept) {
  const hit = resolveSfx(dir, c.key, pack.name);
  if (!hit) {
    warnings.push(`sfx "${c.key}" not resolved`);
    continue;
  }
  // Round-robin the kit's variants so repeats of one sound are different takes, at a slightly different level.
  const n = (seen[c.key] = (seen[c.key] ?? -1) + 1);
  const entry = kit.find((x) => x.key === c.key);
  if (entry?.variants?.length) hit.path = path.join(path.dirname(hit.path), pickVariant(entry, n));
  const id = hit.kit ? `sfx:${hit.kit}:${c.key}` : `sfx:${c.key}`;
  ledger.add({ id, type: "sfx", path: rel(hit.path), source: hit.provider, license: hit.kit ? "MIT code (mgaudio); VCSL samples CC0" : "HyperFrames bundled SFX library", description: hit.description });
  const duration = hit.duration ?? Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", hit.path]).trim());
  // The sound's sync point (transient, whoosh peak, riser end) lands on the visual time.
  const placed = placeCue(c, hit);
  if (placed.clamped) warnings.push(`sfx "${c.key}" at ${c.at}s: sync point before 0 — clamped`);
  const m = materials[c.key] || {};
  sfx.push({
    at: placed.at,
    visualAt: placed.visualAt,
    key: c.key,
    path: rel(hit.path),
    gainDb: round(placed.gainDb + (n ? velocityDb(c.key, n) : 0), 2),
    duration: round(duration, 3),
    // Space in the mix (pipeline/mix.py): room send and pan; the cue's own values win over the material's.
    ...(c.send ?? m.send) != null && { send: c.send ?? m.send },
    ...(c.pan ?? m.pan) != null && { pan: c.pan ?? m.pan },
  });
}

// ---------- music ----------
let music = null;
const want = sb.audio?.music === undefined ? pack.sound?.music : sb.audio.music;
if (want?.generate) {
  // mgaudio bed fitted to this reel: same layout defaults the pack's compose.mjs uses, so the music sees the
  // layouts the page renders. On failure, fall through to the intent lookup below.
  const D = readJson(path.join(dir, "cuts.json")).cutDuration;
  const { layouts } = layoutTimeline({ sb, D }, pack.layoutDefaults || {});
  const chapterStarts = sb.chapters.map((ch) => ch.start);
  writeJson(path.join(dir, "music", "cues.json"), musicCues({ D, hero: sb.hero, chapterStarts, segments: segmentsFrom(layouts, D), generate: want.generate }));
  const r = generateMusic(slug);
  if (r.error) warnings.push(`music generation failed (${r.error}) — falling back to "${want.intent}"`);
  else {
    ledger.add({ id: "music", type: "music", path: rel(r.path), source: "generated (mgaudio)", license: "MIT code (mgaudio); VCSL samples CC0", intent: want.intent, description: `${r.recipe} ${r.bpm} bpm, drop ${r.drop}s` });
    music = { path: rel(r.path), gainDb: want.gainDb ?? -20, duck: want.duck !== false, intent: want.intent, generated: true };
  }
}
if (!music && want && want.intent) {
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

function imageHeight(file) {
  try {
    return Number(run("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=height", "-of", "csv=p=0", file]).trim()) || null;
  } catch {
    return null;
  }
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
