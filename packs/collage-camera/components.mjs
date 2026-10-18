// grid-collage components: the object + hand beat (engine/20-object.js) and the canonical content blocks
// (pipeline/lib/blocks.mjs, engine/10-scenes.js) → one MG engine canvas each. The row says WHAT (the object, the
// companies, countries, number the speaker named); the engine cuts it out and puts it on the graph paper. Every canvas is full frame and transparent; each scene draws in its
// chapter layout's `zone` (pack.json), lands its pieces on their `at` and lifts them off at the chapter's end.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadIndex } from "../../pipeline/lib/library.mjs";
import { mapSvg } from "../../pipeline/lib/map.mjs";
import { projectDir, readJson } from "../../pipeline/lib/util.mjs";

// Library parts a row asked for (row.lib → row.libAsset, resolved by pipeline/assets.mjs): the build path, plus
// the library record (a hand's tip / angle when curated).
let LEDGER = null, LIBX = null;
function libPart(node, kind, ctx) {
  const id = node.libAsset?.[kind];
  if (!id) return null;
  LEDGER ||= (() => { const f = path.join(projectDir(process.argv[2]), "assets.json"); return fs.existsSync(f) ? readJson(f).items : []; })();
  LIBX ||= new Map(loadIndex().items.map((r) => [r.id, r]));
  const led = LEDGER.find((x) => x.id === id), rec = led?.asset ? LIBX.get(led.asset) : null;
  return { src: ctx.asset(id), rec };
}

// A project file (relative to the project, or absolute) copied into build/assets/media; returns its build path.
function copyFile(f) {
  if (!f) return null;
  const dir = projectDir(process.argv[2]), abs = path.isAbsolute(f) ? f : path.join(dir, f);
  if (!fs.existsSync(abs)) return null;
  const name = `print-${path.basename(abs)}`;
  fs.mkdirSync(path.join(dir, "build", "assets", "media"), { recursive: true });
  fs.copyFileSync(abs, path.join(dir, "build", "assets", "media", name));
  return `assets/media/${name}`;
}

// ---- one text layer: a label never repeats what the caption is saying (creator feedback 2026-10-18 — "FULL CONTROL"
// over "THEY GOT FULL CONTROL OF" read as duplicated). A label stays only when it adds something not being spoken
// (a name, place, date, "after restart"); otherwise it is dropped. Spoken = the words within 1.2 s before to 2.2 s
// after the label appears. Rows can force it with `keepLabel: true`.
let WORDS = null;
const STOP = new Set("the a an of to in on and or for at by is it its as be we so but do our your their they them this that with from into just has have had was were are".split(" "));
const norm = (w) => String(w).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "").replace(/(ies)$/, "y").replace(/s$/, "");
function spokenNear(at) {
  WORDS ||= (() => { try { return readJson(path.join(projectDir(process.argv[2]), "transcript", "words_cut.json")); } catch { return []; } })();
  return new Set(WORDS.filter((w) => w.end >= at - 1.2 && w.start <= at + 2.2).map((w) => norm(w.text)));
}
export function repeatsSpeech(text, at) {
  if (!text || !Number.isFinite(at)) return false;
  const ws = String(text).split(/[\s·:,\-–—/]+/).map(norm).filter((w) => w.length > 1 && !STOP.has(w));
  if (!ws.length) return false;
  const near = spokenNear(at), hit = ws.filter((w) => near.has(w)).length;
  return hit / ws.length >= 0.5;
}
export const DROPPED = [];
function oneText(row) {
  const r = { ...row };
  const at = r.at ?? r.items?.[0]?.at;
  if (r.label && !r.keepLabel && repeatsSpeech(r.label, at)) { DROPPED.push(`${r.id}: label "${r.label}"`); delete r.label; }
  if (r.tag && repeatsSpeech(r.tag, at)) { DROPPED.push(`${r.id}: tag "${r.tag}"`); delete r.tag; }
  if (r.tag && r.label) { DROPPED.push(`${r.id}: label "${r.label}" (tag already)`); delete r.label; }   // one text element per piece
  if (Array.isArray(r.items)) {
    let kept = 0;
    r.items = r.items.map((it) => {
      if (!it.label || it.keepLabel) return it;
      if (repeatsSpeech(it.label, it.at) || (r.type === "prints" && kept >= 1)) { DROPPED.push(`${r.id}/${it.id || it.name || "item"}: label "${it.label}"`); const { label, ...rest } = it; return rest; }
      kept++; return it;
    });
  }
  return r;
}

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mg = (scene, row0, extra = "") => { const row = oneText(row0); return `<canvas class="mg gc" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" ${extra}></canvas>`; };

// Background removal for this image (cached in media/cutouts/), copied into the build. build.mjs renders
// components before it runs prepare.mjs, so the cut-out is made here on first use; prepare.mjs only warms the cache.
// The browser decides per image (engine/10-scenes.js): silhouette, white-background key, or the clipped photo.
function cutoutSrc(row, ctx) {
  const photo = ctx.asset(row.asset);
  if (!photo || row.shape === "rect") return { src: photo, photo };
  const dir = projectDir(process.argv[2]);
  const name = path.basename(photo).replace(/\.\w+$/, "");
  const png = path.join(dir, "media", "cutouts", `${name}.png`);
  if (!fs.existsSync(png)) {
    fs.mkdirSync(path.dirname(png), { recursive: true });
    try {
      execFileSync("npx", ["--yes", "hyperframes@0.8.124", "remove-background", path.join(dir, "build", photo), "-o", png], { stdio: ["ignore", "ignore", "ignore"] });
    } catch {
      return { src: photo, photo };
    }
  }
  fs.copyFileSync(png, path.join(dir, "build", "assets", "media", `cut-${name}.png`));
  return { src: `assets/media/cut-${name}.png`, photo };
}

// The map is projected for the zone of the layout the chapter uses (pack.json → layout.layouts.<split|full>.zone).
const GEO = JSON.parse(fs.readFileSync(new URL("./pack.json", import.meta.url), "utf8")).layout.layouts;
const ZONES = { split: GEO.split.zone, full: GEO.full.zone };

export const components = {
  // Logos: {title?, items[{name, label?, at, wikidata?, domain?}]} — the real logos printed on scissor-cut stickers.
  logos: (row, ctx) => mg("gcLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),

  // Map: {title?, countries[{name, at, label?}], full?} — newspaper-atlas halftone land; each named country is cut
  // from red paper and pasted on as it is said.
  map: (row) => {
    const z = ZONES[row.full ? "full" : "split"], top = row.title ? 120 : 0;
    const svg = mapSvg(row.countries, { width: z.w, height: z.h - top, fit: row.fit, colors: { accent: "#141414", mapLand: "#9a9a9a", mapStroke: "#5a5a5a" } });
    return `${mg("gcMap", row, `data-map-x="${z.x}" data-map-y="${z.y + top}"`)}<template>${svg}</template>`;
  },

  // Photo: {query | prompt | file, label?, at, shape? 'rect', w?} — the real photo, background removed, halftoned.
  image: (row, ctx) => mg("gcCutout", { ...row, ...cutoutSrc(row, ctx) }),

  // Big number: {value, label?, at} — constructivist numerals cut from paper, one chip per character.
  stat: (row) => mg("gcNumber", row),

  // List: {title?, items[{text, at}]} — typed label strips stuck down one by one, ticked in red pen.
  checklist: (row) => mg("gcList", row),

  // Chain: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?} — cut-out cards on a string;
  // breakAt: scissors cut the string and the card falls.
  chain: (row) => mg("gcChain", row),

  // Headline: {text, at, page? 'red'} — ransom words on a red constructivist bar.
  title: (row) => mg("gcHeadline", row),

  // Quote / clipping: {text (verbatim), label?, marks[{phrase, at}], at} — newsprint scrap, highlighter swipes.
  clipping: (row) => mg("gcClipping", row),

  // Stamp: {text, at} — black rubber-stamp ink.
  stamp: (row) => mg("gcStamp", row),

  // Compare: {title?, items[{label, sub?, at}], vs?} — pasted cards with a ransom VS.
  boxes: (row) => mg("gcCompare", row),

  // CTA: {keyword, label? (default COMMENT), at} — the keyword in ransom chips, the engraved hand pointing at it.
  comment: (row) => mg("gcCta", row),

  // Object + hand (the pack's hero beat): {lib: {object: "<the noun>", hand: "<pose words>"}, verb, at, handAt?,
  // outAt?, enter?, stage?, label?, burst?, from?} — engine/20-object.js. `src`/`hand` may be given directly instead.
  object: (row, ctx) => {
    const o = libPart(row, "object", ctx), h = libPart(row, "hand", ctx);
    const hand = row.hand?.src ? row.hand : h?.src ? { src: h.src, tip: h.rec?.tip, angle: h.rec?.angle } : null;
    const src = row.src || o?.src || (row.asset ? ctx.asset(row.asset) : null);
    return mg("gcObject", { ...row, src, hand });
  },

  // Hand: {x, y, from?, at} — the engraved ☞ taps a point (a pointer to add to another block's chapter).
  hand: (row) => mg("gcHand", row),

  // ---- story set pieces (engine/40-setpieces.js, pack-authoring §7.2)
  // Chat window: {prompts[{text, at}], title?, reply? (false = no "…" bubble), at?} — user bubbles type on their words.
  chat: (row) => mg("gcChat", row),
  // CCTV monitor: {file|query|prompt, stamp? "OCT 05 13:20:47", cam?, at, zoom?{u, v, r, at}, label?}
  cctv: (row, ctx) => mg("gcCctv", { ...row, src: row.asset ? ctx.asset(row.asset) : null }),
  // Price tag slapped on a photo: {file?, value, sub?, at, photoAt?}
  pricetag: (row, ctx) => mg("gcPriceTag", { ...row, src: row.asset ? ctx.asset(row.asset) : null }),
  // Real footage as a stop-motion print: {file (sprite sheet from clip-sheet.sh), frames, cols, fw, fh, at, label?, tag?, zoom?, loop?}
  clip: (row, ctx) => mg("gcClip", { ...row, src: row.asset ? ctx.asset(row.asset) : null }),
  // Prints side by side: {items[{file, label?, at, mark? 'tick'|'cross', markAt?, stamp?{text, at, ink?}}]} — files copied into the build
  prints: (row) => mg("gcPrints", { ...row, items: (row.items || []).map((it) => ({ ...it, src: it.src || copyFile(it.file) })) }),
  // Drawn "slide to power off" phone screen: {at, slideAt, slideEnd, offAt, label?, labelAt?}
  poweroff: (row) => mg("gcPowerOff", row),
  // Drawn download web page: {at, url, title, sub?, badge?, badgeAt?, button?, buttonAt?, stamp?{text, at, ink?}, crossAt?}
  browser: (row) => mg("gcBrowser", row),
  // Timeline strip: {items[{date, text?, at}], stamp?{index, text, at}}
  timeline: (row) => mg("gcTimeline", row),
  // collage-camera: the speaker cut out (tools/reporter-sheet.sh) standing in the world: {sheet, frames, cols, fw, fh, from, at, side?, h?, x?}
  reporter: (row) => mg("gcReporter", { ...row, src: row.src || copyFile(row.sheet) }),
  // Evidence board: drawn by compose.mjs as one reel-wide layer (it outlives its chapter), so nothing in the chapter.
  board: () => "",
};

// Board items → build paths: `file` items are copied into the build, `lib` items use the ledger (assets.mjs
// resolves row.items[].lib), the placing hand comes from the board row's lib.hand. Called by compose.mjs.
export function resolveBoard(row, ctx, out) {
  const copy = (f) => {
    if (!f) return null;
    const abs = path.isAbsolute(f) ? f : path.join(projectDir(process.argv[2]), f);
    if (!fs.existsSync(abs)) return null;
    const name = `board-${path.basename(abs)}`;
    fs.copyFileSync(abs, path.join(out, "assets", "media", name));
    return `assets/media/${name}`;
  };
  const h = libPart(row, "hand", ctx);
  row = oneText(row);
  return {
    ...row,
    hand: row.hand?.src ? row.hand : h?.src ? { src: h.src, tip: h.rec?.tip, angle: h.rec?.angle } : null,
    items: (row.items || []).map((it) => ({ ...it, src: it.src || copy(it.file) || libPart(it, "object", ctx)?.src || null })),
  };
}
