// archive-doc components: canonical content blocks (pipeline/lib/blocks.mjs) → one full-frame engine canvas each.
// The row says WHAT (the companies, places, photo, number, words the speaker said); engine/10-scenes.js draws it as a
// documentary on film paper. Each canvas spans its chapter's window; `full: true` rows use the full-page zone.
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mg = (scene, row) => `<canvas class="mg ad" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}"></canvas>`;

export const components = {
  // Logos: {items[{name, label?, sub?, at, wikidata?, domain?}], enter?: 'press'|'drop', mark?{index, at, text}}
  logos: (row, ctx) => mg("adLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),
  // Map: {countries[{name, at, label?}], title?, stamp?{text, at, u, v}, fit?, full?} — the pipeline's projected map as an atlas plate
  map: (row) => {
    const height = row.full ? 1150 : row.title ? 760 : 860;
    const svg = mapSvg(row.countries, { width: 960, height, fit: row.fit, colors: { accent: "#c8281f", mapLand: "#efe9db", mapStroke: "#1b1814" } });
    return `${mg("adMap", row)}<template>${svg}</template>`;
  },
  // Photo: {query|prompt|file, at?, enter?, caption?{text, sub?, at}|string, gilded?, colour?, crashAt?, focus?, isolate?, note?}
  image: (row, ctx) => mg("adPhoto", { ...row, src: ctx.asset(row.asset) }),
  // Big number / year: {value, label?, sub?, at}
  stat: (row) => mg("adNumber", row),
  // List: {title?, items[{text, at}]}
  checklist: (row) => mg("adList", row),
  // Chain: {items[{text, sub?, at}], breakAt?, breakIndex?, breakText?, full?}
  chain: (row) => mg("adChain", row),
  // Headline: {text?|words?, at?, art?: chip|machine|tower, artAt?, label?}
  title: (row) => mg("adTitle", row),
  // Quote: {text (verbatim), label?, marks[{phrase, at}], at?}
  clipping: (row) => mg("adQuote", row),
  // Stamp: {text, sub?, at, query|file? (subject photo), art?}
  stamp: (row, ctx) => mg("adStamp", { ...row, src: row.asset ? ctx.asset(row.asset) : null }),
  // Compare: THEN vs NOW {mode: "thenNow", now: {label, chips[{text, at}]}, query|file (NOW photo), cutAt, title, items[{text, at}]}
  //          or two cards {items[{label, sub?, at}]}
  boxes: (row, ctx) => (row.mode === "thenNow" ? mg("adThenNow", { ...row, now: { ...(row.now || {}), src: ctx.asset(row.asset) } }) : mg("adCompare", row)),
  // CTA: {keyword, label?, sub?, at, full?}
  comment: (row) => mg("adCta", row),
};
