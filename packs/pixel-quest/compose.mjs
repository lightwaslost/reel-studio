// pixel-quest composition (called by pipeline/build.mjs). Layouts (pack.json → layout.layouts):
//   split — MG panel on top (canvas 1080 × 1062), RPG dialog-box captions, the face in an 8-bit window below;
//   face  — the face fills the frame inside the window frame; captions low, under the face;
//   full  — a full-frame MG scene covers everything; captions in the sky band.
// The face is always clean video. pack.layoutDefaults is shared with assets.mjs (music sees the same layouts).
import { captionsHtml, chunkCaptions, layoutTimeline, packFontFaces, page } from "../../pipeline/lib/compose-kit.mjs";

export async function compose(api) {
  const { sb, pack, words, fontFaces } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, pack.layoutDefaults);

  const chunks = chunkCaptions(words, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, layoutAt, glueShort: true });
  // Plain text (the runtime types it out); emphasis words are not styled in a pixel font.
  const caps = captionsHtml(chunks, { ...api, sb: { ...sb, emphasis: [] } }, { cls: (c) => layoutAt(c[0].start), cuts: layouts.map((l) => l.at) });

  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const capCss = Object.entries(L.layouts).map(([name, g]) => `.cap.${name}{top:${g.capTop}px;}`).join("");
  const css = `${fontFaces}
${packFontFaces(api)}
:root{${tokens}}
body{margin:0;background:${pack.theme.bg};}
#face video{object-position:${sb.face?.objectPosition || L.faceObjectPosition};}
${capCss}`;

  return page(api, {
    css,
    body: `<div id="stage">\n${api.chaptersHtml}\n</div>\n<div id="caps">\n${caps}\n</div>`,
    reel: { layouts, geometry: L.layouts },
  });
}
