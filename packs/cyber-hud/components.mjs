// cyber-hud components: the canonical content blocks (pipeline/lib/blocks.mjs) → one MG engine canvas each.
// The row says WHAT (the companies, countries, photo, number the speaker named); engine/10-scenes.js draws it as
// film-UI HUD graphics. Each canvas spans its chapter's window. Split rows fill the top panel (1080 × 1062); rows
// with `full: true` fill the frame (put them in a `full` chapter).
import { geoCentroid } from "d3-geo";
import { findCountry, mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const PANEL = 1062;
const H = (row) => (row.full ? 1920 : PANEL);
const mg = (scene, row, extra = "") =>
  `<canvas class="mg hud" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" ${extra} style="height:${H(row)}px"></canvas>`;

export const components = {
  // Logos: {title?, items[{name, label?, at, wikidata?, domain?}]} — real logos, TARGET ACQUIRED.
  logos: (row, ctx) => mg("hudLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),

  // Map: {title?, countries[{name, at, label?}], fit?} — the pipeline's projected map; centroids for the readouts.
  map: (row) => {
    const top = 140, height = (row.full ? 840 : 1062) - top - 50;
    const countries = row.countries.map((c) => { const f = findCountry(c.name); const [lon, lat] = f ? geoCentroid(f) : [NaN, NaN]; return { ...c, lat, lon }; });
    const svg = mapSvg(row.countries, { width: 1080, height, fit: row.fit, colors: { accent: "#00E5FF", mapLand: "#0E3A42", mapStroke: "#0B7C8C" } });
    return `${mg("hudMap", { ...row, countries }, `data-map-top="${top}"`)}<template>${svg}</template>`;
  },

  // Photo: {query | prompt | file, label?, at?} — resolved by assets.mjs into row.asset.
  image: (row, ctx) => mg("hudPhoto", { ...row, src: ctx.asset(row.asset) }),
  // Big number: {value, label?, sub?, at, full?, powerOff?}
  stat: (row) => mg("hudNumber", row),
  // Chart: {title?, items[{label, value, display?, at}]}
  bars: (row) => mg("hudBars", row),
  // List: {title?, items[{text, at}]}
  checklist: (row) => mg("hudList", row),
  // Chain: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?, full?}
  chain: (row) => mg("hudChain", row),
  // Headline: {text, sub?, at?, full?}
  title: (row) => mg("hudTitle", row),
  // Quote: {text (verbatim), label?, marks[{phrase, at}], at?}
  clipping: (row) => mg("hudQuote", row),
  // Stamp: {text, at}
  stamp: (row) => mg("hudStamp", row),
  // Compare: {title?, items[{label, sub?, at}], vs?}
  boxes: (row) => mg("hudVs", row),
  // CTA: {keyword, label?, at, full?, powerOff?}
  comment: (row) => mg("hudCta", row),
};
