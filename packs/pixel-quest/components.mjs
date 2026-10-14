// pixel-quest components: the canonical content blocks (pipeline/lib/blocks.mjs) → one MG engine canvas each.
// The row says WHAT (the companies, countries, photo, number the speaker named); engine/10-scenes.js draws it as
// pixel art. Each canvas spans its chapter's window. Split rows fill the top panel (1080 × 1062); rows with
// `full: true` fill the frame (put them in a `full` chapter).
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const PANEL = 1062; // 177 pixel rows × 6
const H = (row) => (row.full ? 1920 : PANEL);
const mg = (scene, row, extra = "") =>
  `<canvas class="mg px" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" ${extra} style="height:${H(row)}px"></canvas>`;

export const components = {
  // Logos: {title?, items[{name, label?, at, wikidata?, domain?}]} — real logos resolved by build, pixelated.
  logos: (row, ctx) => mg("pxLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),

  // Map: {title?, countries[{name, at, label?}], fit?} — the pipeline's projected map, rasterised to pixels.
  map: (row) => {
    const top = row.title ? 150 : 90, height = row.full ? 852 - top - 30 : 1062 - top - 160;
    const svg = mapSvg(row.countries, { width: 1080, height, fit: row.fit, colors: { accent: "#ffd166", mapLand: "#7d88a8", mapStroke: "#4a5270" } });
    return `${mg("pxMap", row, `data-map-top="${top}"`)}<template>${svg}</template>`;
  },

  // Photo: {query | prompt | file, label?, at?} — resolved by assets.mjs into row.asset; dithered.
  image: (row, ctx) => mg("pxPhoto", { ...row, src: ctx.asset(row.asset) }),

  // Big number: {value, label?, sub?, at, full?, powerOff?}
  stat: (row) => mg("pxNumber", row),

  // Chart: {title?, items[{label, value, display?, at}]}
  bars: (row) => mg("pxBars", row),

  // List: {title?, items[{text, at}]}
  checklist: (row) => mg("pxList", row),

  // Chain: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?}
  chain: (row) => mg("pxChain", row),

  // Headline: {text, sub?, at?, full?, powerOn?}
  title: (row) => mg("pxTitle", row),

  // Quote / clipping: {text (verbatim), label?, marks[{phrase, at}], at?}
  clipping: (row) => mg("pxQuote", row),

  // Stamp: {text, at}
  stamp: (row) => mg("pxStamp", row),

  // Compare: {title?, items[{label, sub?, at}], vs?}
  boxes: (row) => mg("pxVs", row),

  // CTA: {keyword, label? (default COMMENT), at, full?, powerOff?} — the comment keyword as a big pixel number card.
  comment: (row) => mg("pxNumber", { ...row, value: row.keyword, label: row.label || "COMMENT" }),
};
