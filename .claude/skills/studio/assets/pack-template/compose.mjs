// __NAME__ composition (called by pipeline/build.mjs). Two layouts from pack.json → layout.layouts:
// `full` (face fills the frame, stage hidden) and `split` (graphics stage on top, face box below).
// Captions are chunked so they never straddle a layout change and get the layout as a class.
import { captionsHtml, chunkCaptions, layoutTimeline, packFontFaces, page } from "../../pipeline/lib/compose-kit.mjs";

export async function compose(api) {
  const { sb, pack, words, D, chaptersHtml, fontFaces } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, { inChapter: "split", between: "full" });

  const chunks = chunkCaptions(words, {
    maxWords: pack.pacing.captionMaxWords,
    maxSec: pack.pacing.captionMaxSeconds,
    layoutAt,
  });
  const caps = captionsHtml(chunks, api, { cls: (c) => layoutAt(c[0].start) });

  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const capCss = Object.entries(L.layouts).map(([name, g]) => `.cap.${name}{top:${g.capTop}px;}`).join("");
  const css = `${fontFaces}
${packFontFaces(api)}
:root{${tokens}}
body{margin:0;background:${pack.theme.bg};}
#face video{object-position:${sb.face?.objectPosition || L.faceObjectPosition};}
#stage{position:absolute;left:${L.stage.x}px;top:${L.stage.y}px;width:${L.stage.w}px;height:${L.stage.h}px;}
${capCss}`;

  return page(api, {
    css,
    body: `<div id="stage">\n${chaptersHtml}\n</div>\n<div id="caps">\n${caps}\n</div>`,
    reel: { layouts, geometry: L.layouts },
  });
}
