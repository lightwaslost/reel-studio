// paper-collage composition (called by pipeline/build.mjs). Layouts (pack.json → layout.layouts):
//   split — collage pieces on the kraft page above, the face as a taped photo below, a label-strip caption between;
//   face  — the taped photo fills most of the page, captions under it;
//   full  — a full-page collage (the photo is put away), captions low.
// Z order: kraft page (engine) < face photo < pieces (engine) < tape, torn-sheet sweeps, grain/dust (engine) < captions.
import { captionsHtml, chunkCaptions, layoutTimeline, packFontFaces, page } from "../../pipeline/lib/compose-kit.mjs";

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
  const whole = (id, scene) => `<canvas class="mg pc" id="${id}" data-mg-scene="${scene}" data-mg-start="0" data-mg-end="${D}" data-mg-row="{}"></canvas>`;

  return page(api, {
    css,
    body: `${whole("pcpage", "pcPage")}\n<div id="stage">\n${api.chaptersHtml}\n</div>\n${whole("pcover", "pcOverlay")}\n<div id="caps">\n${caps}\n</div>`,
    // chapter transitions for the overlay (05-moves.js: tear | flip | slam), on the chapter's start
    reel: { layouts, geometry: L.layouts, transitions: sb.chapters.filter((c) => c.transition).map((c) => ({ at: c.start, kind: c.transition })) },
  });
}
