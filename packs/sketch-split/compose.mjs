// sketch-split composition: paper panel over a low-framed speaker, one serif word of caption between them.
// Called by pipeline/build.mjs (compose hook). Layout follows the chapters: while a chapter (panel) is on
// screen the layout is `split`; between chapters it is `full`. sb.layouts overrides that if given.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHORT = /^(a|an|the|of|to|in|on|or|and|for|at|by|is|it|its|as|be|we|so|but|do)$/i;

export async function compose(api) {
  const { sb, pack, words, D, out, warnings, chaptersHtml, sfxHtml, fontFaces, esc, norm, round, readPackFile } = api;
  const T = pack.theme;
  const L = pack.layout;
  const P = L.panel;

  // ---------- fonts: brand Poppins (already in fontFaces) + pack caption/stamp faces ----------
  const faces = [fontFaces];
  for (const role of Object.values(pack.fonts)) {
    for (const [w, f] of Object.entries(role.files)) {
      const name = path.basename(f);
      fs.copyFileSync(path.join(HERE, f), path.join(out, "assets", "fonts", name));
      faces.push(`@font-face{font-family:"${role.family}";font-weight:${w};font-style:normal;src:url("assets/fonts/${name}") format("woff2");}`);
    }
  }

  // ---------- layout timeline ----------
  let layouts = sb.layouts;
  if (!layouts) {
    layouts = [];
    const chs = [...sb.chapters].sort((a, b) => a.start - b.start);
    let t = 0;
    for (const ch of chs) {
      if (ch.start > t + 0.05) layouts.push({ at: t, layout: "full" });
      layouts.push({ at: ch.start, layout: "split" });
      t = ch.end;
    }
    if (t < D - 0.05) layouts.push({ at: t, layout: "full" });
    // Merge consecutive duplicates.
    layouts = layouts.filter((l, k) => k === 0 || l.layout !== layouts[k - 1].layout);
    if (!layouts.length || layouts[0].at > 0.01) layouts.unshift({ at: 0, layout: "full" });
  }
  const layoutAt = (t) => {
    let cur = layouts[0].layout;
    for (const l of layouts) if (l.at <= t + 1e-6) cur = l.layout;
    return cur;
  };

  // ---------- captions: one word at a time; short function words ride with the next word ----------
  const maxWords = pack.pacing.captionMaxWords;
  const maxSec = pack.pacing.captionMaxSeconds;
  const accent = new Set((sb.emphasis || []).map(norm));
  const chunks = [];
  let cur = [];
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    cur.push(w);
    const nxt = words[k + 1];
    const glue = nxt && SHORT.test(w.text) && !/[.?!,;:]$/.test(w.text) && cur.length < maxWords && nxt.start - w.end < 0.25;
    const stop =
      !nxt ||
      !glue ||
      cur.length >= maxWords ||
      nxt.end - cur[0].start > maxSec ||
      layoutAt(nxt.start) !== layoutAt(cur[0].start);
    if (stop) {
      chunks.push(cur);
      cur = [];
    }
  }
  const capsHtml = chunks
    .map((c, k) => {
      const start = c[0].start;
      const next = chunks[k + 1]?.[0].start ?? D;
      const end = Math.min(next, c.at(-1).end + 0.35, D);
      const text = c.map((w) => (accent.has(norm(w.text)) ? `<em>${esc(w.text)}</em>` : esc(w.text))).join(" ");
      return `<div class="cap clip" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="3">${text}</div>`;
    })
    .join("\n");

  // Build.mjs stamps data-start on chapters; runtime reads data-duration too.
  const tokens = Object.entries(T)
    .map(([k, v]) => `--${k}:${v};`)
    .join("");
  const first = L.layouts[layouts[0].layout];
  const reel = { duration: D, motion: pack.motion, geometry: L.layouts, layouts };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${pack.canvas.width}, height=${pack.canvas.height}" />
<title>${esc(sb.title || api.slug)}</title>
<script src="assets/gsap.min.js"></script>
<style>
${faces.join("\n")}
:root{${tokens}--faceObj:${sb.face?.objectPosition || L.faceObjectPosition};--panelH:${P.h}px;--feather:${P.feather}px;--padX:${P.padX}px;--padTop:${P.padTop}px;--padBottom:${P.padBottom}px;--capX:${L.captionBox.x}px;--capW:${L.captionBox.w}px;}
body{margin:0;background:${T.bg};}
.cap em{font-style:italic;}
${readPackFile("styles.css")}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <filter id="ss-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="4.5"/></filter>
  <filter id="ss-grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
</svg>
<div id="root" data-composition-id="reel" data-start="0" data-width="${pack.canvas.width}" data-height="${pack.canvas.height}" data-duration="${D}" data-fps="${pack.canvas.fps}">
<div id="face">
<div id="faceShift" data-layout-allow-overflow>
<video id="aroll" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="0" muted playsinline></video>
</div>
</div>
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfxHtml}
<div id="panel" style="opacity:${first.panel}">
<div class="paper"></div>
<svg class="grain" aria-hidden="true"><rect width="100%" height="100%" filter="url(#ss-grain)"/></svg>
${chaptersHtml}
</div>
<div id="caps" style="top:${first.capY}px">
${capsHtml}
</div>
</div>
<script>window.REEL=${JSON.stringify(reel)};</script>
<script>
${readPackFile("runtime.js")}
</script>
</body>
</html>
`;
}
