// sticker-explainer composition (called by pipeline/build.mjs). Layouts (pack.json → layout.layouts):
//   split — explainer board on top (canvas 1080 × 1062), sticker captions, the face as a white-bordered photo below;
//   face  — the face fills the frame inside a white border; captions low, under the face;
//   full  — a full-frame board covers everything; captions in the band under the content.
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
