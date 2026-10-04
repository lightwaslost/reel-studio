// pixel-diorama composition (pipeline/build.mjs compose hook).
// Layers, back to front:
//   #gl-back   Three.js: room, wall, shelf, laptop lid + screen plane, sofa set
//   #screen    HTML UI, perspective-mapped onto the 3D screen plane every frame (matrix3d)
//   #gl-front  Three.js: desk, keyboard, creature, pet (so they occlude the screen UI naturally)
//   #panel     HTML floating panel for the sofa / wide sets
//   #titles    taped paper title strip per chapter
//   #caps      word-by-word orange sticker captions in their own band
// Faceless: the talking-head video is never shown; only its audio plays.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CAMS = { desk: ["medium", "close", "low"], sofa: ["sofa", "sofaClose"], wide: ["wide", "medium"] };

export async function compose(api) {
  const { sb, pack, words, D, out, warnings, ctx, components, sfxHtml, esc, norm, round, readPackFile } = api;
  const T = pack.theme;
  const L = pack.layout;

  // ---------- vendor + fonts ----------
  for (const f of ["three.module.js", "three.core.js", "RoundedBoxGeometry.js"]) fs.copyFileSync(path.join(HERE, "vendor", f), path.join(out, "assets", f));
  const faces = [];
  for (const role of Object.values(pack.fonts)) {
    for (const [w, f] of Object.entries(role.files)) {
      const name = path.basename(f);
      fs.copyFileSync(path.join(HERE, f), path.join(out, "assets", "fonts", name));
      faces.push(`@font-face{font-family:"${role.family}";font-weight:${w};font-style:normal;src:url("assets/fonts/${name}") format("woff2");}`);
    }
  }

  // ---------- chapters: set, camera shots ----------
  const chapters = [...sb.chapters].sort((a, b) => a.start - b.start);
  const sentenceEnds = words.filter((w) => /[.?!,]$/.test(w.text)).map((w) => w.end);
  const [minShot, maxShot] = pack.pacing.shotEverySeconds;
  const shots = [];
  for (const ch of chapters) {
    const set = ch.set || "desk";
    const cams = ch.cams || CAMS[set];
    let k = 0;
    let t = ch.start;
    shots.push({ at: ch.start, set, cam: cams[0], chapter: ch.id });
    // Cut to the next angle at a phrase boundary once the shot has run minShot seconds.
    while (true) {
      const cut = sentenceEnds.find((e) => e >= t + minShot && e <= Math.min(t + maxShot, ch.end - minShot * 0.6));
      const next = cut ?? (t + maxShot < ch.end - minShot * 0.6 ? t + maxShot : null);
      if (next === null) break;
      k++;
      t = next + 0.04;
      shots.push({ at: round(t, 3), set, cam: cams[k % cams.length], chapter: ch.id });
    }
  }

  // ---------- rows → screen / panel HTML ----------
  const screenHtml = [];
  const panelHtml = [];
  for (const ch of chapters) {
    const dur = round(ch.end - ch.start, 3);
    const rows = ch.rows.map((row) => ({ slot: row.slot || (ch.set && ch.set !== "desk" ? "panel" : "screen"), html: components[row.type](row, ctx) }));
    const scr = rows.filter((r) => r.slot === "screen").map((r) => r.html);
    const pnl = rows.filter((r) => r.slot === "panel").map((r) => r.html);
    if (scr.length)
      screenHtml.push(`<div class="scr-ch clip" id="scr-${ch.id}" data-start="${ch.start}" data-duration="${dur}" data-track-index="2"><div class="scr-top"><span class="scr-dots"><i></i><i></i><i></i></span><span class="scr-app">${esc(ch.app || "supply-chain")}</span></div><div class="scr-body">${scr.join("\n")}</div></div>`);
    if (pnl.length) panelHtml.push(`<div class="pnl-ch clip" id="pnl-${ch.id}" data-start="${ch.start}" data-duration="${dur}" data-track-index="2" style="${ch.panel ? `left:${ch.panel.x}px;top:${ch.panel.y}px;width:${ch.panel.w}px` : ""}">${pnl.join("\n")}</div>`);
  }
  let uiHtml = screenHtml.join("\n") + "\n<!--PANEL-->\n" + panelHtml.join("\n");
  for (const a of sb.actions || []) {
    const attr = { strike: "data-strike-at", dim: "data-dim-at", break: "data-break-at" }[a.type];
    const needle = `id="${a.target}"`;
    if (!attr || !uiHtml.includes(needle)) {
      warnings.push(`action ${a.type} → ${a.target}: target not found`);
      continue;
    }
    uiHtml = uiHtml.replace(needle, `${needle} ${attr}="${a.at}"`);
  }
  const [screenPart, panelPart] = uiHtml.split("\n<!--PANEL-->\n");

  // ---------- titles ----------
  const titlesHtml = chapters
    .filter((ch) => ch.title)
    .map((ch) => `<div class="title clip" id="ttl-${ch.id}" data-start="${ch.start}" data-duration="${round(ch.end - ch.start, 3)}" data-track-index="5"><div class="title-strip" data-in="${ch.start}" data-anim="drop"><i class="tape l"></i><span>${esc(ch.title)}</span><i class="tape r"></i></div></div>`)
    .join("\n");

  // ---------- captions: ≤3 words per group, each word its own sticker tile ----------
  const maxWords = pack.pacing.captionMaxWords;
  const maxSec = pack.pacing.captionMaxSeconds;
  const accent = new Set((sb.emphasis || []).map(norm));
  const groups = [];
  let cur = [];
  const shotAt = (t) => shots.filter((s) => s.at <= t + 1e-6).length;
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    cur.push(w);
    const nxt = words[k + 1];
    const stop =
      !nxt ||
      cur.length >= maxWords ||
      /[.?!,;:]$/.test(w.text) ||
      nxt.end - cur[0].start > maxSec ||
      nxt.start - w.end > 0.4 ||
      shotAt(nxt.start) !== shotAt(cur[0].start);
    if (stop) {
      groups.push(cur);
      cur = [];
    }
  }
  const capsHtml = groups
    .map((g, k) => {
      const start = g[0].start;
      const next = groups[k + 1]?.[0].start ?? D;
      const end = Math.min(next, g.at(-1).end + 0.3, D);
      const tiles = g
        .map((w, j) => {
          const txt = w.text.replace(/[.,!?;:]+$/, "");
          const rot = [-2.5, 1.8, -1.2, 2.2][(k + j) % 4];
          return `<span class="tile${accent.has(norm(w.text)) ? " hot" : ""}" data-in="${round(w.start, 3)}" data-anim="tile" style="--r:${rot}deg">${esc(txt)}</span>`;
        })
        .join("");
      return `<div class="cap clip" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="3">${tiles}</div>`;
    })
    .join("\n");

  const tokens = Object.entries(T)
    .map(([k, v]) => `--${k}:${v};`)
    .join("");
  const reel = {
    duration: D,
    motion: pack.motion,
    theme: T,
    screen: L.screen,
    chapters: chapters.map((c) => ({ id: c.id, start: c.start, end: c.end, set: c.set || "desk", tint: c.tint || null, pet: c.pet || "notch", mood: c.mood || "idle" })),
    shots,
  };
  warnings.push(`${shots.length} camera shots across ${chapters.length} scenes`);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${pack.canvas.width}, height=${pack.canvas.height}" />
<title>${esc(sb.title || api.slug)}</title>
<script src="assets/gsap.min.js"></script>
<script type="importmap">{ "imports": { "three": "./assets/three.module.js" } }</script>
<style>
${faces.join("\n")}
:root{${tokens}--titleY:${L.title.y}px;--titleW:${L.title.w}px;--capY:${L.captionBand.y}px;--capH:${L.captionBand.h}px;--scrW:${L.screen.w}px;--scrH:${L.screen.h}px;--pnlX:${L.panel.x}px;--pnlY:${L.panel.y}px;--pnlW:${L.panel.w}px;}
body{margin:0;background:${T.wallDeep};}
${readPackFile("styles.css")}
</style>
</head>
<body>
<div id="root" data-composition-id="reel" data-start="0" data-width="${pack.canvas.width}" data-height="${pack.canvas.height}" data-duration="${D}" data-fps="${pack.canvas.fps}">
<canvas id="gl-back" width="${pack.canvas.width}" height="${pack.canvas.height}"></canvas>
<div id="screen" data-layout-allow-overflow>
${screenPart}
</div>
<canvas id="gl-front" width="${pack.canvas.width}" height="${pack.canvas.height}"></canvas>
<div id="panel">
${panelPart}
</div>
<div id="titles">
${titlesHtml}
</div>
<div id="caps">
${capsHtml}
</div>
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfxHtml}
</div>
<script>window.REEL=${JSON.stringify(reel)};</script>
<script>
${readPackFile("runtime.js")}
</script>
<script type="module">
${readPackFile("runtime-three.js")}
</script>
</body>
</html>
`;
}
