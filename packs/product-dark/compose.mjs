// product-dark composition: dark grid stage + three alternating layouts (split / fullFace / graphicOnly).
// Called by pipeline/build.mjs (compose hook) with everything build already computed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

export async function compose(api) {
  const { sb, pack, words, D, out, warnings, chaptersHtml, sfxHtml, esc, norm, round, readPackFile } = api;
  const T = pack.theme;
  const L = pack.layout;

  // ---------- fonts (pack-owned, copied into the build) ----------
  const faces = [];
  for (const role of Object.values(pack.fonts)) {
    for (const [w, f] of Object.entries(role.files)) {
      const name = path.basename(f);
      fs.copyFileSync(path.join(HERE, f), path.join(out, "assets", "fonts", name));
      faces.push(`@font-face{font-family:"${role.family}";font-weight:${w};font-style:${role.style || "normal"};src:url("assets/fonts/${name}") format("woff2");}`);
    }
  }

  // ---------- layout timeline ----------
  const layouts = [...(sb.layouts || [{ at: 0, layout: "split" }])].sort((a, b) => a.at - b.at);
  if (layouts[0].at > 0.01) warnings.push(`layouts: first layout starts at ${layouts[0].at}s — treated as 0`);
  for (const l of layouts) if (!L.layouts[l.layout]) throw new Error(`unknown layout "${l.layout}" at ${l.at}`);
  const layoutAt = (t) => {
    let cur = layouts[0].layout;
    for (const l of layouts) if (l.at <= t + 1e-6) cur = l.layout;
    return cur;
  };
  // Graphics landing while the stage is hidden would never be seen.
  for (const ch of sb.chapters)
    for (const row of ch.rows) {
      const times = [row.at, ...(row.items || row.countries || []).map((i) => i.at)].filter((t) => t !== undefined);
      for (const t of times) if (layoutAt(t) === "fullFace") warnings.push(`${row.id}: lands at ${t}s during a fullFace layout (invisible)`);
    }
  for (let k = 1; k < layouts.length; k++) {
    const len = layouts[k].at - layouts[k - 1].at;
    if (len < 0.9) warnings.push(`layout at ${layouts[k - 1].at}s lasts only ${round(len, 2)}s`);
  }

  // ---------- captions: 1–3 words, hard swaps ----------
  const maxWords = pack.pacing.captionMaxWords;
  const maxSec = pack.pacing.captionMaxSeconds;
  const serif = new Set((sb.emphasis || []).map(norm));
  const lime = new Set((sb.accentWords || []).map(norm));
  const chunks = [];
  let cur = [];
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    cur.push(w);
    const nxt = words[k + 1];
    const stop =
      !nxt ||
      cur.length >= maxWords ||
      /[.?!,;:]$/.test(w.text) ||
      nxt.start - w.end > 0.3 ||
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
      const end = Math.min(next, c.at(-1).end + 0.45, D);
      const text = c
        .map((w) => {
          const t = esc(w.text.replace(/[,;:]$/, ""));
          const n = norm(w.text);
          return lime.has(n) ? `<b>${t}</b>` : serif.has(n) ? `<em>${t}</em>` : t;
        })
        .join(" ");
      return `<div class="cap clip" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="3"><span class="pill">${text}</span></div>`;
    })
    .join("\n");

  const tokens = Object.entries(T)
    .map(([k, v]) => `--${k}:${v};`)
    .join("");
  const first = L.layouts[layouts[0].layout];
  const reel = {
    duration: D,
    motion: pack.motion,
    colors: T,
    geometry: L.layouts,
    layouts,
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${pack.canvas.width}, height=${pack.canvas.height}" />
<title>${esc(sb.title || api.slug)}</title>
<script src="assets/gsap.min.js"></script>
<style>
${faces.join("\n")}
:root{${tokens}--capBg:rgba(0,0,0,0);--faceObj:${sb.face?.objectPosition || L.faceObjectPosition};--zoomOrigin:${sb.face?.zoomOrigin || L.faceZoomOrigin};}
body{margin:0;background:${T.bg};}
#caps{left:${L.captionBox.x}px;width:${L.captionBox.w}px;top:${first.cap.y}px;}
${readPackFile("styles.css")}
</style>
</head>
<body>
<div id="root" data-composition-id="reel" data-start="0" data-width="${pack.canvas.width}" data-height="${pack.canvas.height}" data-duration="${D}" data-fps="${pack.canvas.fps}">
<div class="bg-grid"></div>
<div class="bg-vignette"></div>
<div id="face" style="left:${first.face.x}px;top:${first.face.y}px;width:${first.face.w}px;height:${first.face.h}px">
<div id="faceZoom" data-layout-allow-overflow>
<video id="aroll" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="0" muted playsinline></video>
</div>
</div>
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfxHtml}
<div id="stage" style="left:${first.stage.x}px;top:${first.stage.y}px;width:${first.stage.w}px;height:${first.stage.h}px">
${chaptersHtml}
</div>
<div id="caps">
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
