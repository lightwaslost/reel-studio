// Stage 9 — build: storyboard.json + pack + brand kit + cut video → HyperFrames project in projects/<slug>/build/
// usage: node pipeline/build.mjs <slug>
import fs from "node:fs";
import path from "node:path";
import { LIB, PACKS, ROOT, loadBrand, loadPack, loadState, markStage, parseArgs, projectDir, readJson, round, run, writeJson } from "./lib/util.mjs";
import { resolveLogo } from "./lib/logos.mjs";

const args = parseArgs();
const slug = args._[0];
const state = loadState(slug);
const dir = projectDir(slug);
const sb = readJson(path.join(dir, "storyboard.json"));
const packName = sb.pack || state.pack;
const pack = loadPack(packName);
const brand = loadBrand(state.creator);
const words = readJson(path.join(dir, "transcript", "words_cut.json"));
const { cutDuration } = readJson(path.join(dir, "cuts.json"));
const { components } = await import(path.join(PACKS, packName, "components.mjs"));

// The built page lives in projects/<slug>/hyperframes/<slug>, and `build` is a link to it. The HyperFrames Mac app
// imports a project as a copy named after its real folder, so a real folder called `build` showed up as "build 16".
// Everything else keeps using projects/<slug>/build through the link.
const out = path.join(dir, "build");
const real = path.join(dir, "hyperframes", slug);
fs.rmSync(real, { recursive: true, force: true });
if (fs.existsSync(out) && !fs.lstatSync(out).isSymbolicLink()) fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(real, { recursive: true });
if (!fs.existsSync(out)) {
  fs.rmSync(out, { force: true });   // a dangling link
  fs.symlinkSync(path.join("hyperframes", slug), out);
}
fs.mkdirSync(path.join(out, "assets", "logos"), { recursive: true });
fs.mkdirSync(path.join(out, "assets", "fonts"), { recursive: true });
fs.copyFileSync(path.join(dir, "media", "cut.mp4"), path.join(out, "assets", "cut.mp4"));
fs.copyFileSync(path.join(LIB, "vendor", "gsap.min.js"), path.join(out, "assets", "gsap.min.js"));

const D = round(cutDuration, 2);
const L = pack.layout;
const warnings = [];

// ---------- ids, validation ----------
sb.chapters.forEach((ch, c) => {
  ch.id = ch.id || `ch${c + 1}`;
  if (ch.end - ch.start < pack.pacing.minChapterSeconds) warnings.push(`chapter ${ch.id} shorter than ${pack.pacing.minChapterSeconds}s`);
  if (ch.rows.length > pack.pacing.maxRowsPerChapter) warnings.push(`chapter ${ch.id} has ${ch.rows.length} rows (max ${pack.pacing.maxRowsPerChapter})`);
  ch.rows.forEach((row, r) => {
    row.id = row.id || `${ch.id}-r${r + 1}`;
    if (!components[row.type]) throw new Error(`unknown component "${row.type}" in ${row.id}`);
    for (const key of subLists(row)) {
      row[key].forEach((it, k) => {
        it.id = it.id || `${row.id}-${k + 1}`;
        if (it.at === undefined) it.at = row.at;
      });
    }
    const times = [row.at, ...subLists(row).flatMap((key) => row[key].map((i) => i.at))].filter((t) => t !== undefined);
    for (const t of times) if (t < ch.start || t >= ch.end) warnings.push(`${row.id}: at=${t} outside chapter ${ch.start}–${ch.end}`);
  });
});

// ---------- logos ----------
const logoMap = new Map();
for (const ch of sb.chapters)
  for (const row of ch.rows)
    if (row.type === "logos")
      for (const it of row.items) {
        const hit = await resolveLogo(it);
        if (!hit) {
          warnings.push(`no logo for ${it.name} — monogram used`);
          continue;
        }
        const dest = `assets/logos/${path.basename(hit.file)}`;
        fs.copyFileSync(hit.file, path.join(out, dest));
        logoMap.set(it.id, dest);
      }

// ---------- ledger assets (images) + audio cues from assets.mjs ----------
const ledgerFile = path.join(dir, "assets.json");
const ledger = fs.existsSync(ledgerFile) ? readJson(ledgerFile).items : [];
fs.mkdirSync(path.join(out, "assets", "media"), { recursive: true });
const assetPath = (id) => {
  const item = ledger.find((x) => x.id === id);
  if (!item?.path) {
    if (id) warnings.push(`asset ${id} missing — run pipeline/assets.mjs`);
    return null;
  }
  const name = path.basename(item.path);
  fs.copyFileSync(path.join(dir, item.path), path.join(out, "assets", "media", name));
  return `assets/media/${name}`;
};
const audioFile = path.join(dir, "audio.json");
const audio = fs.existsSync(audioFile) ? readJson(audioFile) : { sfx: [], music: null };

// Researched facts must carry a source (spec decision 9).
for (const ch of sb.chapters)
  for (const row of ch.rows)
    for (const x of [row, ...(row.items || []), ...(row.chips || [])])
      if (x.researched && !x.source) throw new Error(`${row.id}: researched fact without a source — add "source": "<url>" or remove it`);

const ctx = { brand, pack, zone: L.zone, logo: (it) => logoMap.get(it.id), asset: assetPath };

// ---------- chapters ----------
let chaptersHtml = sb.chapters
  .map((ch) => {
    const rows = ch.rows.map((row) => components[row.type](row, ctx)).join("\n");
    return `<div class="chapter clip" id="${ch.id}" data-start="${ch.start}" data-duration="${round(ch.end - ch.start, 3)}" data-track-index="2" style="position:absolute;inset:0">\n${rows}\n</div>`;
  })
  .join("\n");

// Actions (strike / dim / break) become attributes on their target element.
for (const a of sb.actions || []) {
  const attr = { strike: "data-strike-at", dim: "data-dim-at", break: "data-break-at" }[a.type];
  const needle = `id="${a.target}"`;
  if (!attr || !chaptersHtml.includes(needle)) {
    warnings.push(`action ${a.type} → ${a.target}: target not found`);
    continue;
  }
  chaptersHtml = chaptersHtml.replace(needle, `${needle} ${attr}="${a.at}"`);
}

// ---------- captions ----------
const hookUntil = sb.hook?.fullFaceUntil ?? 0;
const emphasis = new Set((sb.emphasis || []).map(norm));
const chunks = chunkWords(words, pack.pacing?.captionMaxWords ?? brand.captions?.maxWords ?? 6);
const captionsHtml = chunks
  .map((c, k) => {
    const start = c[0].start;
    const next = chunks[k + 1]?.[0].start ?? D;
    const end = Math.min(next, c.at(-1).end + 0.6, D);
    const text = c.map((w) => (brand.captions?.highlightEmphasis && emphasis.has(norm(w.text)) ? `<em>${esc(w.text)}</em>` : esc(w.text))).join(" ");
    const hook = start < hookUntil ? " hook" : "";
    return `<div class="cap clip${hook}" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="3">${text}</div>`;
  })
  .join("\n");

// ---------- sound effects ----------
fs.mkdirSync(path.join(out, "assets", "audio"), { recursive: true });
const trackEnds = []; // first free audio track per cue, so overlapping sounds never share a track
const sfxHtml = audio.sfx
  .filter((c) => c.at < D - 0.05)
  .map((c, k) => {
    const name = path.basename(c.path);
    fs.copyFileSync(path.join(dir, c.path), path.join(out, "assets", "audio", name));
    const vol = Math.min(1, 10 ** (c.gainDb / 20)).toFixed(4);
    const len = Math.min(c.duration || 1, D - c.at - 0.01).toFixed(3);
    let lane = trackEnds.findIndex((end) => end <= c.at);
    if (lane < 0) lane = trackEnds.push(0) - 1;
    trackEnds[lane] = c.at + Number(len) + 0.01;
    return `<audio id="sfx-${k}" src="assets/audio/${name}" data-start="${c.at}" data-duration="${len}" data-volume="${vol}" data-track-index="${4 + lane}"></audio>`;
  })
  .join("\n");

// ---------- fonts + tokens ----------
const fontFaces = Object.entries(brand.fonts.files)
  .map(([w, f]) => {
    const name = path.basename(f);
    fs.copyFileSync(path.join(ROOT, f), path.join(out, "assets", "fonts", name));
    return `@font-face{font-family:"${brand.fonts.family}";font-weight:${w};font-style:normal;src:url("assets/fonts/${name}") format("woff2");}`;
  })
  .join("\n");
const tokens = Object.entries(brand.colors)
  .map(([k, v]) => `--${k}:${v};`)
  .join("");
// A pack may own its whole composition: packs/<pack>/compose.mjs exports compose(api) → index.html string.
// It gets everything computed above, so packs share logos, maps, captions, SFX, fonts and validation.
// A pack may need media prepared first (e.g. cinematic-trend's person matte): packs/<pack>/prepare.mjs <slug>.
// Prepare scripts cache their own outputs, so this is cheap on rebuilds.
const prepareFile = path.join(PACKS, packName, "prepare.mjs");
if (fs.existsSync(prepareFile)) run("node", [prepareFile, slug], { stdio: ["ignore", "inherit", "inherit"] });

const composeFile = path.join(PACKS, packName, "compose.mjs");
let html;
if (fs.existsSync(composeFile)) {
  const { compose } = await import(composeFile);
  html = await compose({
    slug, dir, out, sb, pack, brand, words, D, warnings, ctx, components,
    chaptersHtml, chunks, captionsHtml, sfxHtml, fontFaces, tokens, esc, norm, round,
    readPackFile: (f) => fs.readFileSync(path.join(PACKS, packName, f), "utf8"),
    packDir: path.join(PACKS, packName),
    chapters: sb.chapters.map((ch) => ({ id: ch.id, start: ch.start, end: ch.end, layout: ch.layout || null })),
  });
} else {
const layoutVars =
  `--font:"${brand.fonts.family}";` +
  `--capX:${L.captionBand.x}px;--capW:${L.captionBand.w}px;--capY:${L.captionBand.y}px;` +
  `--capHookX:${L.captionHook.x}px;--capHookW:${L.captionHook.w}px;--capHookY:${L.captionHook.y}px;`;

const reel = { layout: L, motion: pack.motion, hookUntil, colors: brand.colors };
const runtime = fs.readFileSync(path.join(PACKS, packName, "runtime.js"), "utf8");
const css = fs.readFileSync(path.join(PACKS, packName, "styles.css"), "utf8");
const objPos = sb.face?.objectPosition || L.face.objectPosition;

html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${pack.canvas.width}, height=${pack.canvas.height}" />
<title>${esc(sb.title || slug)}</title>
<script src="assets/gsap.min.js"></script>
<style>
${fontFaces}
:root{${tokens}${layoutVars}}
body{margin:0;background:${brand.colors.bgTop};}
#face{border:0 solid #fff;}
#face video{object-position:${objPos};}
#zone{position:absolute;left:${L.zone.x}px;top:${L.zone.y}px;width:${L.zone.w}px;height:${L.zone.h}px;}
${css}
</style>
</head>
<body>
<div id="root" data-composition-id="reel" data-start="0" data-width="${pack.canvas.width}" data-height="${pack.canvas.height}" data-duration="${D}" data-fps="${pack.canvas.fps}">
<div class="bg-blob"></div>
<div id="face" style="left:${L.face.x}px;top:${L.face.y}px;width:${L.face.w}px;height:${L.face.h}px">
<video id="aroll" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="0" muted playsinline></video>
</div>
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfxHtml}
<div id="zone">
${chaptersHtml}
</div>
<div id="captions">
${captionsHtml}
</div>
</div>
<script>window.REEL=${JSON.stringify(reel)};</script>
<script>
${runtime}
</script>
</body>
</html>
`;

}

fs.writeFileSync(path.join(out, "index.html"), html);
writeJson(path.join(out, "hyperframes.json"), {
  $schema: "https://hyperframes.heygen.com/schema/hyperframes.json",
  paths: { blocks: "compositions", components: "compositions/components", assets: "assets" },
  media: { autoProxy: true },
});
writeJson(path.join(out, "meta.json"), { id: slug, name: slug, createdAt: new Date().toISOString() });
writeJson(path.join(out, "package.json"), {
  name: slug,
  private: true,
  type: "module",
  scripts: { check: "npx --yes hyperframes@0.8.124 check", render: "npx --yes hyperframes@0.8.124 render", dev: "npx --yes hyperframes@0.8.124 preview" },
});

// The HyperFrames app's assistant works inside this folder and reads skills from .claude/skills (Claude Code) or
// .agents/skills (Codex): link our studio skill in, so it knows the pipeline, packs and the creator's rules.
for (const d of [".claude", ".agents"]) {
  const link = path.join(out, d, "skills", "studio");
  fs.mkdirSync(path.dirname(link), { recursive: true });
  fs.rmSync(link, { force: true });
  fs.symlinkSync(path.join(ROOT, ".claude", "skills", "studio"), link);
}

markStage(slug, "build", { warnings });
console.log(`built ${path.join(out, "index.html")} · ${D}s · ${chunks.length} caption chunks · ${sb.chapters.length} chapters`);
for (const w of warnings) console.warn(`⚠ ${w}`);

// ---------- helpers ----------
// Every array-of-objects field on a row is a timed sub-list (items, chips, countries, cards, …).
function subLists(row) {
  return Object.keys(row).filter((k) => Array.isArray(row[k]) && row[k].length && typeof row[k][0] === "object" && !Array.isArray(row[k][0]));
}
function chunkWords(ws, maxWords) {
  const out = [];
  let cur = [];
  for (let k = 0; k < ws.length; k++) {
    const w = ws[k];
    cur.push(w);
    const nxt = ws[k + 1];
    const span = w.end - cur[0].start;
    const sentenceEnd = /[.?!]$/.test(w.text);
    const clauseEnd = /[,;:]$/.test(w.text) && cur.length >= 4;
    const gap = nxt ? nxt.start - w.end : 1;
    const crossesHook = nxt && w.start < hookUntilFor() && nxt.start >= hookUntilFor();
    if (!nxt || cur.length >= maxWords || sentenceEnd || clauseEnd || gap > 0.35 || span > 2.6 || crossesHook) {
      out.push(cur);
      cur = [];
    }
  }
  return out;
}
function hookUntilFor() {
  return sb.hook?.fullFaceUntil ?? 0;
}
function norm(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
}
function esc(s = "") {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
