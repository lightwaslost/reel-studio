// grid-collage composition (called by pipeline/build.mjs). Layouts (pack.json → layout.layouts):
//   split — the beat on graph paper above, the face as a white-bordered print below, a label-strip caption between;
//   face  — the print fills most of the page, captions under it;
//   full  — one full-page beat (the print is put away), captions low.
// Z order: graph paper (engine, boils every drawing; black on `bg: "black"` chapters) < face print < pieces (engine)
//   < transitions, grain/dust (engine) < captions.
import { captionsHtml, chunkCaptions, layoutTimeline, packFontFaces, page } from "../../pipeline/lib/compose-kit.mjs";
import { resolveBoard } from "./components.mjs";

export async function compose(api) {
  const { sb, pack, words, fontFaces, D } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, pack.layoutDefaults);
  const chunks = chunkCaptions(words, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, layoutAt, glueShort: true });
  // each caption is a typed label strip: wrap the text in a span the CSS styles as black tape
  const caps = captionsHtml(chunks, { ...api, sb: { ...sb, emphasis: [] } }, { cls: (c) => layoutAt(c[0].start), cuts: layouts.map((l) => l.at) }).replace(/(<div class="cap[^"]*"[^>]*>)([\s\S]*?)(<\/div>)/g, "$1<span>$2</span>$3");

  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const capCss = Object.entries(L.layouts).map(([name, g]) => `.cap.${name}{top:${g.capTop}px;}`).join("");
  const css = `${fontFaces}
${packFontFaces(api)}
:root{${tokens}}
body{margin:0;background:${pack.theme.bg};}
#face video{object-position:${sb.face?.objectPosition || L.faceObjectPosition};}
${capCss}`;
  const whole = (id, scene, row = {}) => `<canvas class="mg gc" id="${id}" data-mg-scene="${scene}" data-mg-start="0" data-mg-end="${D}" data-mg-row="${String(JSON.stringify(row)).replace(/"/g, "&quot;")}"></canvas>`;
  // scanned paper / dust from the asset library (pack.json "library"), cycled on the page every drawing
  const textures = (sb.libAsset?.texture || []).map((id) => api.ctx.asset(id)).filter(Boolean);
  // black-grid chapters: a hard-cut invert of the page on the chapter's first frame (and back after it)
  const inverts = sb.chapters.filter((c) => c.bg === "black").map((c) => [c.start, c.end]);
  // paper-collage material on some beats: a torn kraft / newsprint sheet taped onto the grid under the chapter
  // (chapter `sheet`), from the library scans pack.json "library.background" names (kraft first, newsprint second)
  const [kraft, news] = (sb.libAsset?.background || []).map((id) => api.ctx.asset(id));
  const sheets = sb.chapters.filter((c) => c.sheet).map((c) => ({ start: c.start, end: c.end, kind: c.sheet, id: c.id }));
  // carries (engine/30-carry.js): a chapter's `carry` {from: <row id of the chapter before>, move: hop|iris, until?,
  // dur?} — what survives the boundary at the chapter's start
  const carries = sb.chapters.filter((c) => c.carry?.from).map((c) => ({ at: c.start, ...c.carry }));
  // evidence boards (engine/40-setpieces.js): a board row lives in its first chapter but spans to `until`
  const boards = sb.chapters.flatMap((ch) => ch.rows.filter((r) => r.type === "board").map((r, i) => ({ ...resolveBoard(r, api.ctx, api.out), start: r.start ?? ch.start, until: r.until ?? ch.end, id: r.id || `${ch.id}-board${i}` })));
  const boardHtml = boards.map((b) => whole(`gcboard-${b.id}`, "gcBoard", b)).join("\n");

  return page(api, {
    css,
    body: `${whole("gcpage", "gcPage", { textures })}\n${whole("gcsheets", "gcSheets", { sheets, kraft, news })}\n<div id="stage">\n${api.chaptersHtml}\n</div>\n${boardHtml ? boardHtml + "\n" : ""}${carries.length ? whole("gccarry", "gcCarry") + "\n" : ""}${whole("gcover", "gcOverlay")}\n<div id="caps">\n${caps}\n</div>`,
    // chapter transitions for the overlay (05-moves.js: tear | flip | slam), on the chapter's start; inverts for the page
    reel: { layouts, geometry: L.layouts, inverts, carries, faceZones: sb.face?.zones || [], facePosition: sb.face?.objectPosition || L.faceObjectPosition, transitions: sb.chapters.filter((c) => c.transition).map((c) => ({ at: c.start, kind: c.transition })) },
  });
}
