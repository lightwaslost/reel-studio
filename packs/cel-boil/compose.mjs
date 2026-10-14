// cel-boil composition (called by pipeline/build.mjs). Layouts (pack.json → layout.layouts):
//   split — paper panel with the cel drawing on top (1080 × 1080), caption label, the face in a boiling ink frame;
//   face  — the face fills the sheet inside the boiling frame; caption label low on the video, under the face;
//   full  — a full-frame cel drawing (1080 × 1920); the face is hidden.
// Two full-frame engine canvases span the reel: paper under the face (celPaper) and the boiling frame + poof
// layout cuts over it (celFrame). The face itself is always clean video.
import { captionsHtml, chunkCaptions, layoutTimeline, packFontFaces, page } from "../../pipeline/lib/compose-kit.mjs";

export async function compose(api) {
  const { sb, pack, words, D, esc } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, pack.layoutDefaults);

  const chunks = chunkCaptions(words, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, layoutAt, glueShort: true });
  const caps = captionsHtml(chunks, api, { cls: (c) => layoutAt(c[0].start), cuts: layouts.map((l) => l.at) });

  // tag each chapter with its layout so its canvas gets the right height
  let chapters = api.chaptersHtml;
  for (const ch of sb.chapters) chapters = chapters.replace(`id="${ch.id}"`, `id="${ch.id}" data-layout="${layoutAt(ch.start + 0.01)}"`);

  const reelRow = esc(JSON.stringify({ layouts, geometry: L.layouts }));
  const sheet = (scene, z) => `<canvas class="mg sheet" data-mg-scene="${scene}" data-mg-start="0" data-mg-end="${D}" data-mg-row="${reelRow}" style="z-index:${z}"></canvas>`;

  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const capCss = Object.entries(L.layouts).map(([name, g]) => `.cap.${name}{top:${g.capTop}px;}`).join("");
  const css = `${api.fontFaces}
${packFontFaces(api)}
:root{${tokens}}
body{margin:0;background:${pack.theme.bg};}
#face video{object-position:${sb.face?.objectPosition || L.faceObjectPosition};}
${capCss}`;

  return page(api, {
    css,
    body: `${sheet("celPaper", 0)}\n${sheet("celFrame", 2)}\n<div id="stage">\n${chapters}\n</div>\n<div id="caps">\n${caps}\n</div>`,
    reel: { layouts, geometry: L.layouts },
  });
}
