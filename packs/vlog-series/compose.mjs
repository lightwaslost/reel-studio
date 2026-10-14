// vlog-series composition (called by pipeline/build.mjs). Four layouts from pack.json → layout.layouts, all
// full-frame and switched by hard cuts:
//   face  — the speaker as shot          punch — 1.3× punch-in on the face
//   broll — full-frame B-roll, face hidden   meme — 1.6× close-up under the mascot box
// The series settings (name lines, day counter, mascot image) are a per-project choice: storyboard
// `series: {lines, accentLine, day, mascot}` over pack.json → series. Chapters are re-rendered here so
// components see them on ctx.series. Captions are optional (`captions: false`); the references have none.
import fs from "node:fs";
import path from "node:path";
import { chunkCaptions, layoutTimeline, packFontFaces, page } from "../../pipeline/lib/compose-kit.mjs";

export async function compose(api) {
  const { sb, pack, words, D, fontFaces, esc, norm, round, components, ctx, dir, out } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, { inChapter: "face", between: "face" });

  // Series settings + the creator's mascot image (copied into the build), else the placeholder.
  const series = { ...pack.series, ...(sb.series || {}) };
  if (series.mascot) {
    const src = path.resolve(dir, series.mascot);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(out, "assets", "media", path.basename(src)));
      series.mascotSrc = `assets/media/${path.basename(src)}`;
    } else api.warnings.push(`series.mascot ${series.mascot} not found — placeholder used`);
  }
  const c2 = { ...ctx, series };
  const chaptersHtml = sb.chapters
    .map((ch) => {
      const lay = layoutAt(ch.start + 0.01);
      const rows = ch.rows.map((row) => components[row.type](row, c2)).join("\n");
      return `<div class="chapter clip L-${lay}" id="${ch.id}" data-start="${ch.start}" data-duration="${round(ch.end - ch.start, 3)}" data-track-index="2" style="position:absolute;inset:0">\n${rows}\n</div>`;
    })
    .join("\n");

  // Captions: small, low, never straddling a cut (so they never land on the next shot's face or tags).
  let caps = "";
  if (sb.captions !== false) {
    const capLayout = (t) => layoutAt(t + 0.03);
    const chunks = chunkCaptions(words, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, gap: 0.3, layoutAt: capLayout, glueShort: true });
    const accent = new Set((sb.emphasis || []).map(norm));
    caps = chunks
      .map((c, k) => {
        const start = c[0].start;
        const end = Math.min(chunks[k + 1]?.[0].start ?? D, c.at(-1).end + 0.3, D);
        const text = c.map((w) => (accent.has(norm(w.text)) ? `<em>${esc(w.text)}</em>` : esc(w.text))).join(" ");
        return `<div class="cap clip ${capLayout(start)}" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="3">${text}</div>`;
      })
      .join("\n");
  }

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
    body: `<div id="stage">\n${chaptersHtml}\n</div>\n<div id="caps">\n${caps}\n</div>`,
    reel: { layouts, geometry: L.layouts },
  });
}
