// cel-boil components: the canonical content blocks (pipeline/lib/blocks.mjs) → one MG engine canvas each.
// The row says WHAT (the companies, countries, photo, number the speaker named); engine/*.js draws it as boiling
// hand-made cel art. The canvas spans its chapter's window; compose.mjs tags each chapter with its layout so the
// canvas is 1080 × 1080 (split, top panel) or 1080 × 1920 (full).
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mg = (scene, row, extra = "") => `<canvas class="mg cel" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" ${extra}></canvas>`;

export const components = {
  // Logos: {title?, items[{name, label?, at, wikidata?, domain?}]} — the real logos (build-resolved) on inked cards.
  logos: (row, ctx) => mg("celLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),

  // Map: {title?, countries[{name, at, label?}], fit?, full?} — the pipeline's projected map, traced in boiling ink.
  map: (row) => {
    const top = row.full ? (row.title ? 260 : 180) : row.title ? 170 : 80;
    const height = row.full ? 1440 - top : 1040 - top;
    const svg = mapSvg(row.countries, { width: 1080, height, fit: row.fit, colors: { accent: "#e5402b", mapLand: "#efdcb4", mapStroke: "#1c1613" } });
    return `${mg("celMap", row, `data-map-top="${top}"`)}<template>${svg}</template>`;
  },

  // Photo: {query | prompt | file, label?, at} — resolved by assets.mjs into row.asset; posterised under ink.
  image: (row, ctx) => mg("celPhoto", { ...row, src: ctx.asset(row.asset) }),

  // Big number: {value, label?, at} — boiling numerals out of a starburst.
  stat: (row) => mg("celBurst", row),

  // List: {title?, items[{text, at}]} — hand-written, ticks drawn on.
  checklist: (row) => mg("celList", row),

  // Chain: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?}
  chain: (row) => mg("celChain", row),

  // Headline: {text, sub?, at} — boiling hand lettering, word by word.
  title: (row) => mg("celTitle", row),

  // Quote: {text (verbatim), label?, marks[{phrase, at}], at}
  clipping: (row) => mg("celQuote", row),

  // Stamp: {text, at}
  stamp: (row) => mg("celStamp", row),

  // Compare: {title?, items[{label, sub?, at}], vs?}
  boxes: (row) => mg("celCompare", row),

  // Icons: {icon (chip|globe|gear|bolt|factory|flag|check|magnifier|warning|coin|arrow|star|box|eye|pen|cloud), text, sub?, at}
  icons: (row) => mg("celDoodle", row),

  // CTA: {keyword, label?, at}
  comment: (row) => mg("celCta", row),
};
