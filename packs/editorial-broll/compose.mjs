// editorial-broll composition (pipeline/build.mjs compose hook).
// Every chapter declares `layout`: face | split | cover | paper (default paper). The speaker video sits under
// all chapters; face/split chapters are transparent so it shows (split frames it low under a B-roll panel),
// cover/paper chapters paint the whole frame. Captions are 1–3 word mono pills whose band moves per layout.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHORT = /^(a|an|the|of|to|in|on|or|and|for|at|by|is|it|its|as|be|we|so|but|do|you|your|i|i'll|my)$/i;

export async function compose(api) {
  const { sb, pack, words, D, out, warnings, sfxHtml, esc, norm, round, readPackFile } = api;
  const T = pack.theme;
  const L = pack.layout;
  const G = L.layouts;

  // ---------- fonts (pack-owned; brand Poppins is not used by this look) ----------
  const faces = [];
  for (const role of Object.values(pack.fonts)) {
    for (const [w, f] of Object.entries(role.files)) {
      const name = path.basename(f);
      fs.copyFileSync(path.join(HERE, f), path.join(out, "assets", "fonts", name));
      faces.push(`@font-face{font-family:"${role.family}";font-weight:${w};font-style:normal;src:url("assets/fonts/${name}") format("woff2");}`);
    }
  }

  // ---------- layout timeline from chapters ----------
  const chs = [...sb.chapters].sort((a, b) => a.start - b.start);
  const layoutOf = (ch) => (G[ch.layout] ? ch.layout : "paper");
  const layouts = [];
  for (const ch of chs) layouts.push({ at: ch.start, layout: layoutOf(ch) });
  if (!layouts.length || layouts[0].at > 0.01) layouts.unshift({ at: 0, layout: "face" });
  for (let k = 1; k < chs.length; k++)
    if (Math.abs(chs[k].start - chs[k - 1].end) > 0.02) warnings.push(`gap/overlap between chapters ${chs[k - 1].id} and ${chs[k].id}`);
  const layoutAt = (t) => {
    let cur = layouts[0].layout;
    for (const l of layouts) if (l.at <= t + 1e-6) cur = l.layout;
    return cur;
  };

  // Tag each chapter layer with its layout class.
  let chaptersHtml = api.chaptersHtml;
  for (const ch of chs) chaptersHtml = chaptersHtml.replace(`class="chapter clip" id="${ch.id}"`, `class="chapter clip ly-${layoutOf(ch)}" id="${ch.id}"`);

  // ---------- captions: 1–3 word mono pills; function words ride with the next word ----------
  const maxWords = pack.pacing.captionMaxWords;
  const maxSec = pack.pacing.captionMaxSeconds;
  const accent = new Set((sb.emphasis || []).map(norm));
  const chunks = [];
  let cur = [];
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    cur.push(w);
    const nxt = words[k + 1];
    const stop =
      !nxt ||
      cur.length >= maxWords ||
      /[.?!]$/.test(w.text) ||
      (/[,;:]$/.test(w.text) && cur.length >= 2) ||
      nxt.start - w.end > 0.3 ||
      nxt.end - cur[0].start > maxSec ||
      layoutAt(nxt.start) !== layoutAt(cur[0].start) ||
      // Two content words make a pill; a third only rides along when one of them is a function word.
      (cur.length === 2 && !SHORT.test(cur[0].text) && !SHORT.test(w.text) && !SHORT.test(nxt.text));
    if (stop) {
      chunks.push(cur);
      cur = [];
    }
  }
  const capsHtml = chunks
    .map((c, k) => {
      const start = c[0].start;
      const next = chunks[k + 1]?.[0].start ?? D;
      const end = Math.min(next, c.at(-1).end + 0.3, D);
      const text = c.map((w) => (accent.has(norm(w.text)) ? `<em>${esc(w.text)}</em>` : esc(w.text))).join(" ");
      return `<div class="cap clip" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="3"><span>${text}</span></div>`;
    })
    .join("\n");

  const tokens = Object.entries(T)
    .map(([k, v]) => `--${k}:${v};`)
    .join("");
  const first = G[layouts[0].layout];
  const reel = { duration: D, motion: pack.motion, geometry: G, layouts, colors: T };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${pack.canvas.width}, height=${pack.canvas.height}" />
<title>${esc(sb.title || api.slug)}</title>
<script src="assets/gsap.min.js"></script>
<style>
${faces.join("\n")}
:root{${tokens}--faceObj:${sb.face?.objectPosition || L.faceObjectPosition};--panelH:${G.split.panelH}px;--frameY:${L.brollFrame.y}px;}
body{margin:0;background:${T.night};}
${readPackFile("styles.css")}
</style>
</head>
<body>
<div id="root" data-composition-id="reel" data-start="0" data-width="${pack.canvas.width}" data-height="${pack.canvas.height}" data-duration="${D}" data-fps="${pack.canvas.fps}">
<div id="face">
<div id="faceShift" data-layout-allow-overflow>
<video id="aroll" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="0" muted playsinline></video>
</div>
</div>
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfxHtml}
<div id="stage">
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
