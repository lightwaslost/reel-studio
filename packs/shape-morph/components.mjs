// shape-morph components: the canonical content blocks (pipeline/lib/blocks.mjs) → one MG engine canvas each.
// The row says WHAT (the countries, companies, photo, number the speaker named); engine/10-scenes.js morphs the
// reel's one hero shape into it. Each canvas spans its chapter's window. Split (`chain` layout) rows fill the top
// panel (1080 × 1100); rows with `full: true` fill the frame (put them in a `full` chapter).
import { geoArea, geoNaturalEarth1, geoPath } from "d3-geo";
import { findCountry } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const PANEL = 1100;
const H = (row) => (row.full ? 1920 : PANEL);
const mg = (scene, row) =>
  `<canvas class="mg sm" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" style="height:${H(row)}px"></canvas>`;

// A country's mainland (largest polygon — so the Netherlands isn't its Caribbean islands) as SVG path data
// fitted into a 256 × 256 box: the shape the hero morphs into.
const countryCache = new Map();
function countryD(name) {
  if (countryCache.has(name)) return countryCache.get(name);
  const f = findCountry(name, "50m") || findCountry(name, "110m");
  if (!f) throw new Error(`shape-morph map: unknown country "${name}"`);
  let geom = f.geometry;
  if (geom.type === "MultiPolygon") {
    const polys = geom.coordinates.map((c) => ({ type: "Polygon", coordinates: c }));
    geom = polys.sort((a, b) => geoArea(b) - geoArea(a))[0];
  }
  const feat = { type: "Feature", geometry: geom, properties: {} };
  const proj = geoNaturalEarth1().fitExtent([[0, 0], [256, 256]], feat);
  const d = geoPath(proj).digits(1)(feat);
  countryCache.set(name, d);
  return d;
}

export const components = {
  // Map: the hero becomes each named country's outline in turn. {countries[{name, at, label?}], full?}
  map: (row) => mg("smMap", { ...row, countries: row.countries.map((c) => ({ ...c, d: countryD(c.name) })) }),

  // Logos: the hero becomes a card, the company's real logo settles onto it; named ones collect in a strip.
  // {items[{name, label?, at, wikidata?, domain?}]}
  logos: (row, ctx) => mg("smLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),

  // Photo: the hero opens into a window that reveals the real photo. {query | prompt | file, label?, at}
  image: (row, ctx) => mg("smPhoto", { ...row, src: ctx.asset(row.asset) }),

  // Big number: the hero buds into the numerals' glyph outlines. {value, label?, at, full?}
  stat: (row) => mg("smStat", row),

  // List: the hero stretches into one bar per item, the item's words inside. {title?, items[{text, at}]}
  checklist: (row) => mg("smList", row),

  // Chain: nodes fly out of the hero, linked; breakAt knocks one out. {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?, full?}
  chain: (row) => mg("smChain", row),

  // Headline: the hero buds into the words' glyph outlines. {text, sub?, at, full?}
  title: (row) => mg("smTitle", row),

  // Quote: the hero becomes a speech bubble holding the speaker's sentence; marked phrases get a marker sweep.
  // {text (verbatim), label?, marks[{phrase, at}], at}
  clipping: (row) => mg("smQuote", row),

  // Stamp: the hero becomes a pill with the verdict inside. {text, at}
  stamp: (row) => mg("smStamp", row),

  // Compare: the hero splits into two to four cards. {items[{label, sub?, at}], vs?}
  boxes: (row) => mg("smCompare", row),

  // CTA: the comment keyword as glyph outlines, COMMENT below. {keyword, label?, at, full?}
  comment: (row) => mg("smStat", { ...row, value: row.keyword, label: row.label || "Comment" }),
};
