// shape-morph composition (called by pipeline/build.mjs). Layouts (pack.json → layout.layouts):
//   chain — the MG panel on top (canvas 1080 × 1100), captions on the ink band, the face in a rounded frame below;
//   face  — the face fills the frame; captions low, under the face, on an ink pill;
//   full  — a full-frame colour-field card covers everything; captions in the lower field.
// The face is always clean video. pack.layoutDefaults is shared with assets.mjs (music sees the same layouts).
import { captionsHtml, chunkCaptions, layoutTimeline, packFontFaces, page } from "../../pipeline/lib/compose-kit.mjs";

export async function compose(api) {
  const { sb, pack, words, fontFaces } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, pack.layoutDefaults);
  const chunks = chunkCaptions(words, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, layoutAt, glueShort: true });
  const caps = captionsHtml(chunks, api, { cls: (c) => layoutAt(c[0].start), cuts: layouts.map((l) => l.at) });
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
    reel: { layouts, geometry: L.layouts, motion: pack.motion },
  });
}
