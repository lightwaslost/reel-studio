// paper-collage components: the canonical content blocks (pipeline/lib/blocks.mjs) → one MG engine canvas each.
// The row says WHAT (the companies, countries, photo, number the speaker named); engine/10-scenes.js cuts it out
// of paper and slaps it onto the kraft page. Every canvas is full frame and transparent; each scene draws in its
// chapter layout's `zone` (pack.json), lands its pieces on their `at` and lifts them off at the chapter's end.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { mapSvg } from "../../pipeline/lib/map.mjs";
import { projectDir } from "../../pipeline/lib/util.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mg = (scene, row, extra = "") => `<canvas class="mg pc" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" ${extra}></canvas>`;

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

// The map is projected for the zone of the layout the chapter uses (split: 960 × 830 at 60,150; full: 960 × 1380).
const ZONES = { split: { x: 60, y: 150, w: 960, h: 830 }, full: { x: 60, y: 170, w: 960, h: 1380 } };

export const components = {
  // Logos: {title?, items[{name, label?, at, wikidata?, domain?}]} — the real logos printed on scissor-cut stickers.
  logos: (row, ctx) => mg("pcLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),

  // Map: {title?, countries[{name, at, label?}], full?} — newspaper-atlas halftone land; each named country is cut
  // from red paper and pasted on as it is said.
  map: (row) => {
    const z = ZONES[row.full ? "full" : "split"], top = row.title ? 120 : 0;
    const svg = mapSvg(row.countries, { width: z.w, height: z.h - top, fit: row.fit, colors: { accent: "#D2261C", mapLand: "#8a7d68", mapStroke: "#5a4f40" } });
    return `${mg("pcMap", row, `data-map-x="${z.x}" data-map-y="${z.y + top}"`)}<template>${svg}</template>`;
  },

  // Photo: {query | prompt | file, label?, at, shape? 'rect', w?} — the real photo, background removed, halftoned.
  image: (row, ctx) => mg("pcCutout", { ...row, ...cutoutSrc(row, ctx) }),

  // Big number: {value, label?, at} — constructivist numerals cut from paper, one chip per character.
  stat: (row) => mg("pcNumber", row),

  // List: {title?, items[{text, at}]} — typed label strips stuck down one by one, ticked in red pen.
  checklist: (row) => mg("pcList", row),

  // Chain: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?} — cut-out cards on a string;
  // breakAt: scissors cut the string and the card falls.
  chain: (row) => mg("pcChain", row),

  // Headline: {text, at, page? 'red'} — ransom words on a red constructivist bar.
  title: (row) => mg("pcHeadline", row),

  // Quote / clipping: {text (verbatim), label?, marks[{phrase, at}], at} — newsprint scrap, highlighter swipes.
  clipping: (row) => mg("pcClipping", row),

  // Stamp: {text, at} — red rubber-stamp ink.
  stamp: (row) => mg("pcStamp", row),

  // Compare: {title?, items[{label, sub?, at}], vs?} — pasted cards with a ransom VS.
  boxes: (row) => mg("pcCompare", row),

  // CTA: {keyword, label? (default COMMENT), at} — the keyword in ransom chips, the engraved hand pointing at it.
  comment: (row) => mg("pcCta", row),

  // Hand: {x, y, from?, at} — the engraved ☞ taps a point (a pointer to add to another block's chapter).
  hand: (row) => mg("pcHand", row),
};
