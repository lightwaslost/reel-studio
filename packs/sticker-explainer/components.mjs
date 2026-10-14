// sticker-explainer components: the canonical content blocks (pipeline/lib/blocks.mjs) → one MG engine canvas each,
// drawn by engine/10-scenes.js as stickers on an explainer board. The row says WHAT (the companies, countries,
// photo, number the speaker named). Split rows fill the top panel (1080 × 1062); `full: true` rows fill the frame.
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const H = (row) => (row.full ? 1920 : 1062);
const mg = (scene, row, extra = "") =>
  `<canvas class="mg stk" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" ${extra} style="height:${H(row)}px"></canvas>`;

export const components = {
  // Logos: {title?, items[{name, label?, at, wikidata?, domain?}]} — real logos as die-cut stickers.
  logos: (row, ctx) => mg("stkLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),
  // Map: {title?, countries[{name, at, label?}], fit?} — flat explainer map, countries fill + pins as they are said.
  map: (row) => {
    const top = 150, height = row.full ? 1150 : 860;
    const svg = mapSvg(row.countries, { width: 1080, height, fit: row.fit, colors: { accent: "#FF5A36", mapLand: "#D3DCE3", mapStroke: "#F7F9FB" } });
    return `${mg("stkMap", row, `data-map-top="${top}"`)}<template>${svg}</template>`;
  },
  // Photo: {query | prompt | file, label?, at?} — the real photo as a white-bordered print.
  image: (row, ctx) => mg("stkPhoto", { ...row, src: ctx.asset(row.asset) }),
  // Big number: {value, label?, sub?, at}
  stat: (row) => mg("stkNumber", row),
  // List: {title?, items[{text, at}]}
  checklist: (row) => mg("stkList", row),
  // Chain: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?}
  chain: (row) => mg("stkChain", row),
  // Headline: {text, sub?, at?}
  title: (row) => mg("stkTitle", row),
  // Quote: {text (verbatim), label?, marks[{phrase, at}], at?}
  clipping: (row) => mg("stkQuote", row),
  // Stamp: {text, at}
  stamp: (row) => mg("stkStamp", row),
  // Compare: {title?, items[{label, sub?, at}], vs?}
  boxes: (row) => mg("stkVs", row),
  // CTA: {keyword, label?, at}
  comment: (row) => mg("stkCta", row),
};
