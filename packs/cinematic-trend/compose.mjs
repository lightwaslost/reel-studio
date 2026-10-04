// cinematic-trend composition. Called by pipeline/build.mjs (pack compose hook) with everything it computed.
// Chapters carry `layout: "full" | "insert"`. Rows route to layers by type (components.LAYER):
//   behind → under the matted subject (titles the head occludes)   front → over the footage   stage → insert card
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LAYER } from "./components.mjs";
import { windows } from "./windows.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));

export async function compose(api) {
  const { sb, pack, words, D, warnings, ctx, components, sfxHtml, esc, norm, round, out, dir, slug } = api;
  const L = pack.layout;
  const fullL = L.full;
  const insL = L.insert;

  // ---------- fonts ----------
  fs.mkdirSync(path.join(out, "assets", "fonts"), { recursive: true });
  const faces = [
    ["Inter Tight", 500, "normal", "inter-tight-500.woff2"],
    ["Inter Tight", 800, "normal", "inter-tight-800.woff2"],
    ["Inter Tight", 900, "normal", "inter-tight-900.woff2"],
    ["Instrument Serif", 400, "normal", "instrument-serif-400.woff2"],
    ["Instrument Serif", 400, "italic", "instrument-serif-400-italic.woff2"],
  ];
  const fontCss = faces
    .map(([fam, w, st, file]) => {
      fs.copyFileSync(path.join(HERE, "fonts", file), path.join(out, "assets", "fonts", file));
      return `@font-face{font-family:"${fam}";font-weight:${w};font-style:${st};src:url("assets/fonts/${file}") format("woff2");}`;
    })
    .join("\n");

  // ---------- matte (per-title segments from matte.mjs) ----------
  const segFile = path.join(dir, "media", "subject", "subject.json");
  const segs = fs.existsSync(segFile) ? JSON.parse(fs.readFileSync(segFile, "utf8")) : [];
  const want = windows(sb, D);
  const covered = want.every(([a, b]) => segs.some((s) => s.start <= a + 0.04 && s.start + s.duration >= b - 0.04));
  if (want.length && !covered) warnings.push("matte segments missing or stale — run node packs/cinematic-trend/matte.mjs <slug>; behind-head titles would cover the face");
  fs.mkdirSync(path.join(out, "assets", "subject"), { recursive: true });
  for (const s of segs) fs.copyFileSync(path.join(dir, "media", "subject", s.file), path.join(out, "assets", "subject", s.file));
  const hasMatte = segs.length > 0;

  // ---------- chapters ----------
  const flips = [];
  const chapterHtml = sb.chapters.map((ch) => {
    const layout = ch.layout || "full";
    if (!flips.length || flips.at(-1).layout !== layout) flips.push({ t: ch.start, layout });
    const behind = [];
    const top = [];
    const free = [];
    const stage = [];
    for (const row of ch.rows) {
      const html = components[row.type](row, ctx);
      const layer = LAYER[row.type];
      if (layer === "behind") {
        if (layout !== "full") warnings.push(`${row.id}: embed titles only work in full layout`);
        behind.push(html);
      } else if (layout === "insert") stage.push(html);
      else if (row.type === "heading" || row.type === "serif") top.push(html);
      else free.push(html);
    }
    const timing = `data-start="${ch.start}" data-duration="${round(ch.end - ch.start, 3)}"`;
    const behindHtml = behind.length
      ? `<div class="chapter clip layout-${layout}" id="${ch.id}-behind" ${timing} data-track-index="3" style="position:absolute;inset:0">${behind.join("\n")}</div>`
      : "";
    const frontHtml = `<div class="chapter clip layout-${layout}" id="${ch.id}" ${timing} data-track-index="5" style="position:absolute;inset:0">
${layout === "insert" ? `<div class="ct-stage">${stage.join("\n")}</div>` : `${top.length ? `<div class="ct-top">${top.join("\n")}</div>` : ""}${free.join("\n")}`}
</div>`;
    return { behindHtml, frontHtml };
  });

  let behindLayer = chapterHtml.map((c) => c.behindHtml).join("\n");
  let frontLayer = chapterHtml.map((c) => c.frontHtml).join("\n");
  for (const a of sb.actions || []) {
    const attr = { dim: "data-dim-at", strike: "data-dim-at" }[a.type];
    const needle = `id="${a.target}"`;
    if (attr && frontLayer.includes(needle)) frontLayer = frontLayer.replace(needle, `${needle} ${attr}="${a.at}"`);
    else if (attr && behindLayer.includes(needle)) behindLayer = behindLayer.replace(needle, `${needle} ${attr}="${a.at}"`);
    else warnings.push(`action ${a.type} → ${a.target}: target not found`);
  }

  // ---------- captions: short phrases, styled by the layout they fall in ----------
  const layoutAt = (t) => [...flips].reverse().find((f) => f.t <= t + 1e-6)?.layout || "full";
  const flipTimes = flips.map((f) => f.t).slice(1);
  const emphasis = new Set((sb.emphasis || []).map(norm));
  const maxWords = sb.captions?.maxWords || 3;
  const chunks = [];
  let cur = [];
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    cur.push(w);
    const nxt = words[k + 1];
    const crossesFlip = nxt && flipTimes.some((ft) => w.start < ft && nxt.start >= ft);
    if (!nxt || cur.length >= maxWords || /[.?!,;:]$/.test(w.text) || nxt.start - w.end > 0.3 || crossesFlip) {
      chunks.push(cur);
      cur = [];
    }
  }
  const captions = chunks
    .map((c, k) => {
      const start = c[0].start;
      const end = Math.min(chunks[k + 1]?.[0].start ?? D, c.at(-1).end + 0.5, D);
      const lay = layoutAt(start);
      const text = c.map((w) => (emphasis.has(norm(w.text)) ? `<em>${esc(w.text)}</em>` : esc(w.text))).join(" ");
      return `<div class="cap clip ${lay}" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="6">${text}</div>`;
    })
    .join("\n");

  const vars =
    `--embedCenter:${fullL.embedCenterY}px;--headingTop:${fullL.headingTop}px;--iconsTop:${fullL.iconsY[0]}px;--ctaTop:${fullL.ctaTop}px;` +
    `--capFullTop:${fullL.caption.top}px;--capFullX:${fullL.caption.x}px;--capFullW:${fullL.caption.w}px;` +
    `--capInsTop:${insL.caption.top}px;--capInsX:${insL.caption.x}px;--capInsW:${insL.caption.w}px;` +
    `--zoneX:${L.zone.x}px;--zoneY:${L.zone.y}px;--zoneW:${L.zone.w}px;--zoneH:${L.zone.h}px;`;

  const reel = { motion: pack.motion, layouts: { full: fullL, insert: insL }, flips };
  const css = fs.readFileSync(path.join(HERE, "styles.css"), "utf8");
  const runtime = fs.readFileSync(path.join(HERE, "runtime.js"), "utf8");
  const faceBox = (id, src, track, extra = "") =>
    `<div class="facebox" id="${id}" data-layout-allow-overflow><div class="inner" id="${id}-inner"><video id="${id}-video" src="${src}" data-start="0" data-duration="${D}" data-track-index="${track}" muted playsinline${extra}></video></div></div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${pack.canvas.width}, height=${pack.canvas.height}" />
<title>${esc(sb.title || slug)}</title>
<script src="assets/gsap.min.js"></script>
<style>
${fontCss}
:root{${vars}}
body{margin:0;background:#111;}
${css}
</style>
</head>
<body>
<div id="root" data-composition-id="reel" data-start="0" data-width="${pack.canvas.width}" data-height="${pack.canvas.height}" data-duration="${D}" data-fps="${pack.canvas.fps}">
<div id="stage-bg"></div>
${faceBox("face", "assets/cut.mp4", 0)}
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfxHtml}
<div id="behind">
${behindLayer}
</div>
${hasMatte ? `<div class="facebox" id="subject" data-layout-allow-overflow><div class="inner" id="subject-inner">${segs
    .map((s, k) => `<video id="subject-${k}" src="assets/subject/${s.file}" data-start="${s.start}" data-duration="${s.duration}" data-track-index="2" muted playsinline></video>`)
    .join("")}</div></div>` : ""}
<div id="front">
${frontLayer}
</div>
<div id="captions">
${captions}
</div>
</div>
<script>window.REEL=${JSON.stringify(reel)};</script>
<script>
${runtime}
</script>
</body>
</html>
`;
}
