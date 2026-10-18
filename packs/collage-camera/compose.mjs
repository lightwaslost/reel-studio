// grid-collage composition (called by pipeline/build.mjs). Layouts (pack.json → layout.layouts):
//   split — the beat on graph paper above, the face as a white-bordered print below, a label-strip caption between;
//   face  — the print fills most of the page, captions under it;
//   full  — one full-page beat (the print is put away), captions low.
// Z order: graph paper (engine, boils every drawing; black on `bg: "black"` chapters) < face print < pieces (engine)
//   < transitions, grain/dust (engine) < captions.
import { captionsHtml, chunkCaptions, layoutTimeline, packFontFaces, page } from "../../pipeline/lib/compose-kit.mjs";
import { DROPPED, resolveBoard } from "./components.mjs";
import { planCamera } from "./camplan.mjs";

export async function compose(api) {
  const { sb, pack, words, fontFaces, D } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, pack.layoutDefaults);
  const chunks = chunkCaptions(words, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, layoutAt, glueShort: true });
  // one text layer: where a headline / CTA keyword on screen says the words being spoken, it IS the caption for
  // them — drop the caption chunk that would repeat it (creator feedback 2026-10-18: no duplicated text)
  const nw = (w) => String(w).toLowerCase().replace(/[^a-z0-9]/g, "");
  const heads = sb.chapters.flatMap((ch) => ch.rows.filter((r) => r.type === "title" || r.type === "comment").map((r) => ({ from: (r.at ?? ch.start) - 0.3, to: ch.end, words: new Set(String(r.text || r.keyword || "").split(/\s+/).map(nw).filter(Boolean)) })));
  const shown = chunks.filter((c) => {
    const h = heads.find((x) => c[0].start >= x.from && c[0].start < x.to); if (!h) return true;
    const ws = c.map((w) => nw(w.text)).filter(Boolean), hit = ws.filter((w) => h.words.has(w)).length;
    return hit / Math.max(1, ws.length) < 0.5;
  });
  if (DROPPED.length) api.warnings.push(`collage-camera: labels dropped (they repeated the caption): ${DROPPED.join("; ")}`);
  if (shown.length < chunks.length) api.warnings.push(`collage-camera: ${chunks.length - shown.length} caption chunk(s) shown by a headline instead`);
  // each caption is a typed label strip: wrap the text in a span the CSS styles as black tape
  const caps = captionsHtml(shown, { ...api, sb: { ...sb, emphasis: [] } }, { cls: (c) => layoutAt(c[0].start), cuts: layouts.map((l) => l.at) }).replace(/(<div class="cap[^"]*"[^>]*>)([\s\S]*?)(<\/div>)/g, "$1<span>$2</span>$3");

  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const capCss = Object.entries(L.layouts).map(([name, g]) => `.cap.${name}{top:${g.capTop}px;}`).join("");
  const css = `${fontFaces}
${packFontFaces(api)}
:root{${tokens}}
body{margin:0;background:${pack.theme.bg};}
#face video{object-position:${sb.face?.objectPosition || L.faceObjectPosition};}
${capCss}`;
  const whole = (id, scene, row = {}, extra = "") => `<canvas class="mg gc" id="${id}" data-mg-scene="${scene}" data-mg-start="0" data-mg-end="${D}"${extra} data-mg-row="${String(JSON.stringify(row)).replace(/"/g, "&quot;")}"></canvas>`;
  // collage-camera: one big table. Every graphics chapter owns a cell of world space (camplan.mjs); its canvases stay
  // on the table for the rest of the reel (the MG window runs to the end, not to the chapter's end) and are drawn
  // through the camera at their cell (engine/01-cam.js). The chapter div stops being a timed clip.
  const cam = planCamera(sb, D, layoutAt, L.layouts);
  const cellOfCh = new Map(cam.chapterCells.map((x) => [x.id, x]));
  let chaptersHtml = api.chaptersHtml;
  for (const ch of sb.chapters) {
    const cc = cellOfCh.get(ch.id); if (!cc) continue;
    const open = `<div class="chapter clip" id="${ch.id}" data-start="${ch.start}" data-duration="${api.round(ch.end - ch.start, 3)}" data-track-index="2" style="position:absolute;inset:0">`;
    const i0 = chaptersHtml.indexOf(open); if (i0 < 0) { api.warnings.push(`collage-camera: chapter ${ch.id} not found in chaptersHtml`); continue; }
    const i1 = chaptersHtml.indexOf('<div class="chapter', i0 + open.length);
    const end = i1 < 0 ? chaptersHtml.length : i1;
    // the cell is laid before the camera gets there: from the start of the move into it, or earlier for a row
    // whose `at` is before the chapter (a piece the camera finds already lying there)
    const mv = cam.moves.find((m) => m.ch === ch.id), ats = ch.rows.map((r) => r.at).filter((x) => Number.isFinite(x));
    const t0 = api.round(Math.max(0, Math.min(ch.start, mv ? mv.t0 : ch.start, ...ats.map((a) => a - 0.5))), 3);
    const body = chaptersHtml.slice(i0 + open.length, end).replace(/<canvas class="mg/g, `<canvas data-mg-start="${t0}" data-mg-end="${D}" data-cell="${cc.cell}" data-lay="${cc.lay}" data-ch-start="${ch.start}" data-ch-end="${ch.end}" class="mg`);
    chaptersHtml = chaptersHtml.slice(0, i0) + `<div class="chapter" id="${ch.id}" data-ch-start="${ch.start}" data-ch-dur="${api.round(ch.end - ch.start, 3)}" style="position:absolute;inset:0">` + body + chaptersHtml.slice(end);
  }
  // scanned paper / dust from the asset library (pack.json "library"), cycled on the page every drawing
  const textures = (sb.libAsset?.texture || []).map((id) => api.ctx.asset(id)).filter(Boolean);
  // black-grid chapters: a hard-cut invert of the page on the chapter's first frame (and back after it)
  const inverts = sb.chapters.filter((c) => c.bg === "black" || c.surface === "black").map((c) => [c.start, c.end]);
  // paper-collage material on some beats: a torn kraft / newsprint sheet taped onto the grid under the chapter
  // (chapter `sheet`), from the library scans pack.json "library.background" names (kraft first, newsprint second)
  const [kraft, news] = (sb.libAsset?.background || []).map((id) => api.ctx.asset(id));
  const sheets = sb.chapters.filter((c) => c.sheet).map((c) => ({ start: c.start, end: c.end, kind: c.sheet, id: c.id }));
  // carries (engine/30-carry.js): a chapter's `carry` {from: <row id of the chapter before>, move: hop|iris, until?,
  // dur?} — what survives the boundary at the chapter's start
  const carries = sb.chapters.filter((c) => c.carry?.from).map((c) => ({ at: c.start, ...c.carry }));
  // evidence boards (engine/40-setpieces.js): a board row lives in its first chapter but spans to `until`
  const boards = sb.chapters.flatMap((ch) => ch.rows.filter((r) => r.type === "board").map((r, i) => ({ ...resolveBoard(r, api.ctx, api.out), start: r.start ?? ch.start, until: r.until ?? ch.end, id: r.id || `${ch.id}-board${i}` })));
  const boardChapter = (b) => sb.chapters.find((ch) => ch.rows.some((r) => r === b || r.id === b.id)) || sb.chapters.find((ch) => b.start >= ch.start - 0.01 && b.start < ch.end);
  const boardHtml = boards.map((b) => { const cc = cellOfCh.get(boardChapter(b)?.id); return whole(`gcboard-${b.id}`, "gcBoard", b, cc ? ` data-cell="${cc.cell}"` : ""); }).join("\n");

  return page(api, {
    css,
    body: `${whole("gcpage", "gcPage", { textures, kraft })}\n${whole("gcsheets", "gcSheets", { sheets, kraft, news })}\n<div id="stage">\n${chaptersHtml}\n</div>\n${boardHtml ? boardHtml + "\n" : ""}${carries.length ? whole("gccarry", "gcCarry") + "\n" : ""}${whole("gcover", "gcOverlay")}\n<div id="caps">\n${caps}\n</div>`,
    // chapter transitions for the overlay (05-moves.js: tear | flip | slam), on the chapter's start; inverts for the page
    reel: { cam, capStarts: shown.map((c) => c[0].start), layouts, geometry: L.layouts, inverts, carries, faceZones: sb.face?.zones || [], facePosition: sb.face?.objectPosition || L.faceObjectPosition, transitions: sb.chapters.filter((c) => c.transition).map((c) => ({ at: c.start, kind: c.transition })) },
  });
}
