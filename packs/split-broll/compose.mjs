// split-broll composition (called by pipeline/build.mjs). Four layouts from pack.json → layout.layouts:
//   split — B-roll panel on top (0–1110), black seam band with a 1–3-word caption, face below (1250–1920)
//   face  — full-face breakout; captions (or a two-tier `say` line) low over a dark shade
//   full  — full-frame footage/stat (0–1600), caption band below, face hidden
//   list  — B-roll on top, face as a bordered picture-in-picture beside a #NN item card
// Every chapter carries its layout as a class (L-<layout>) so components can size themselves.
// `say` / `end` rows replace the running captions while they are on screen (no doubled text).
import fs from "node:fs";
import path from "node:path";
import { chunkCaptions, layoutTimeline, page } from "../../pipeline/lib/compose-kit.mjs";

export async function compose(api) {
  const { sb, pack, words, D, fontFaces, esc, norm, round } = api;
  const L = pack.layout;
  const { layouts, layoutAt } = layoutTimeline(api, { inChapter: "split", between: "face" });

  // Chapter layout classes.
  let chaptersHtml = api.chaptersHtml;
  for (const ch of sb.chapters) {
    const lay = layoutAt(ch.start + 0.01);
    chaptersHtml = chaptersHtml.replace(`<div class="chapter clip" id="${ch.id}"`, `<div class="chapter clip L-${lay}" id="${ch.id}"`);
  }

  // Windows where a say/end line owns the text; captions break at their edges and are dropped inside.
  const windows = [];
  for (const ch of sb.chapters)
    for (const row of ch.rows)
      if ((row.type === "say" || row.type === "end") && row.at !== undefined) windows.push([row.at - 0.05, row.until ?? ch.end]);
  const inWin = (t) => windows.some(([a, b]) => t >= a && t < b);
  // Word onsets can sit a few ms before a chapter boundary; classify captions by where they are mostly seen.
  const capLayout = (t) => layoutAt(t + 0.03);
  const zoneAt = (t) => (inWin(t) ? "say" : capLayout(t));
  const chunks = chunkCaptions(words, {
    maxWords: pack.pacing.captionMaxWords,
    maxSec: pack.pacing.captionMaxSeconds,
    gap: 0.3,
    layoutAt: zoneAt,
    glueShort: true,
  }).filter((c) => !inWin(c[0].start));
  const accent = new Set((sb.emphasis || []).map(norm));
  const winStarts = windows.map((w) => w[0]);
  const caps = chunks
    .map((c, k) => {
      const start = c[0].start;
      const nextWin = Math.min(...winStarts.filter((t) => t > start), Infinity);
      const end = Math.min(chunks[k + 1]?.[0].start ?? D, c.at(-1).end + 0.35, nextWin, D);
      const text = c.map((w) => (accent.has(norm(w.text)) ? `<em>${esc(w.text)}</em>` : esc(w.text))).join(" ");
      return `<div class="cap clip ${capLayout(start)}" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="3">${text}</div>`;
    })
    .join("\n");

  // Pack fonts with their real style (italic serif).
  const faces = [];
  for (const role of Object.values(pack.fonts || {}))
    for (const [w, f] of Object.entries(role.files || {})) {
      const name = path.basename(f);
      fs.copyFileSync(path.join(api.packDir, f), path.join(api.out, "assets", "fonts", name));
      faces.push(`@font-face{font-family:"${role.family}";font-weight:${w};font-style:${role.style || "normal"};src:url("assets/fonts/${name}") format("woff2");}`);
    }

  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const capCss = Object.entries(L.layouts).map(([name, g]) => `.cap.${name}{top:${g.capTop}px;}`).join("");
  const panelCss = Object.entries(L.panel).map(([name, h]) => `.L-${name}{--panelH:${h}px;}`).join("") + ".L-face{--panelH:1920px;}";
  const css = `${fontFaces}
${faces.join("\n")}
:root{${tokens}}
body{margin:0;background:${pack.theme.bg};}
#face video{object-position:${sb.face?.objectPosition || L.faceObjectPosition};}
${capCss}
${panelCss}`;

  // Per-video face framing overrides (sb.face.pos = { split: "50% 35%", list: … }).
  const geometry = JSON.parse(JSON.stringify(L.layouts));
  for (const [k, v] of Object.entries(sb.face?.pos || {})) if (geometry[k]) geometry[k].face.pos = v;

  return page(api, {
    css,
    body: `<div id="seam"></div>\n<div id="shade"></div>\n<div id="stage">\n${chaptersHtml}\n</div>\n<div id="caps">\n${caps}\n</div>`,
    reel: { layouts, geometry },
  });
}
