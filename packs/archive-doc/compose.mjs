// archive-doc composition. Layouts (pack.json → layout.layouts):
//   split — the documentary page above (zone 60,110 960×880), serif captions, the face as a mounted print below;
//   face  — the mounted print fills most of the frame, captions under it;
//   full  — a full-page documentary beat (face hidden), captions low.
// Z order: film paper (engine) < face print < row canvases (engine) < film grain/flicker/vignette (engine, never on
// the face) < captions.
import fs from "node:fs";
import path from "node:path";
import { chunkCaptions, layoutTimeline, page } from "../../pipeline/lib/compose-kit.mjs";

export async function compose(api) {
  const { sb, pack, words, fontFaces, D } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, pack.layoutDefaults);
  const chunks = chunkCaptions(words, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, layoutAt, glueShort: true });
  // Captions end at the next layout switch at the latest: the kit's captionsHtml holds a caption until the next one
  // starts, which carried a split-band caption into the face layout (over the face) for a beat at 28.2 s.
  const switches = layouts.map((l) => l.at);
  const nextSwitch = (t) => switches.find((s) => s > t + 1e-3) ?? D;
  const caps = chunks
    .map((c, k) => {
      const start = c[0].start, end = Math.min(chunks[k + 1]?.[0].start ?? D, c.at(-1).end + 0.4, D, nextSwitch(start));
      return `<div class="cap clip ${layoutAt(start)}" id="cap-${k}" data-start="${api.round(start, 3)}" data-duration="${api.round(end - start, 3)}" data-track-index="3">${c.map((w) => api.esc(w.text)).join(" ")}</div>`;
    })
    .join("\n");

  // own @font-face (the kit's helper writes every face as style normal; Instrument Serif needs its italic face)
  const faces = [];
  for (const role of Object.values(pack.fonts)) for (const [w, f] of Object.entries(role.files)) {
    const name = path.basename(f);
    fs.copyFileSync(path.join(api.packDir, f), path.join(api.out, "assets", "fonts", name));
    faces.push(`@font-face{font-family:"${role.family}";font-weight:${w};font-style:${role.style || "normal"};src:url("assets/fonts/${name}") format("woff2");}`);
  }
  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const capCss = Object.entries(L.layouts).map(([name, g]) => `.cap.${name}{top:${g.capTop}px;}`).join("");
  const css = `${fontFaces}
${faces.join("\n")}
:root{${tokens}}
body{margin:0;background:${pack.theme.bg};}
#face video{object-position:${sb.face?.objectPosition || L.faceObjectPosition};}
${capCss}`;
  const whole = (id, scene) => `<canvas class="mg ad" id="${id}" data-mg-scene="${scene}" data-mg-start="0" data-mg-end="${D}" data-mg-row="{}"></canvas>`;
  return page(api, {
    css,
    body: `${whole("adpage", "adPage")}\n<div id="stage">\n${api.chaptersHtml}\n</div>\n${whole("adfilm", "adOverlay")}\n<div id="caps">\n${caps}\n</div>`,
    reel: { layouts, geometry: L.layouts },
  });
}
