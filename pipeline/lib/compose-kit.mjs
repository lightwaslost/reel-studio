// Shared building blocks for packs that own their composition (packs/<pack>/compose.mjs).
// Every pack so far re-implemented these; new packs should import them instead:
//   import { packFontFaces, layoutTimeline, chunkCaptions, captionsHtml, page } from "../../pipeline/lib/compose-kit.mjs";
import fs from "node:fs";
import path from "node:path";

// @font-face rules for pack.fonts = { role: { family, files: { "400": "fonts/X-400.woff2" } } },
// copying each file into the build. Brand fonts arrive separately as api.fontFaces.
export function packFontFaces(api) {
  const out = [];
  for (const role of Object.values(api.pack.fonts || {})) {
    for (const [w, f] of Object.entries(role.files || {})) {
      const name = path.basename(f);
      fs.copyFileSync(path.join(api.packDir, f), path.join(api.out, "assets", "fonts", name));
      out.push(`@font-face{font-family:"${role.family}";font-weight:${w};font-style:${role.style || "normal"};src:url("assets/fonts/${name}") format("woff2");}`);
    }
  }
  return out.join("\n");
}

// Layout timeline [{ at, layout }]. Precedence: sb.layouts (explicit) → chapter.layout → defaults:
// `inChapter` while a chapter is on screen, `between` in gaps. Consecutive duplicates are merged.
export function layoutTimeline({ sb, D }, { inChapter = "split", between = "full" } = {}) {
  let layouts = sb.layouts;
  if (!layouts) {
    layouts = [];
    let t = 0;
    for (const ch of [...sb.chapters].sort((a, b) => a.start - b.start)) {
      if (ch.start > t + 0.05) layouts.push({ at: t, layout: between });
      layouts.push({ at: ch.start, layout: ch.layout || inChapter });
      t = ch.end;
    }
    if (t < D - 0.05) layouts.push({ at: t, layout: between });
  }
  layouts = [...layouts].sort((a, b) => a.at - b.at).filter((l, k, a) => k === 0 || l.layout !== a[k - 1].layout);
  if (!layouts.length || layouts[0].at > 0.01) layouts.unshift({ at: 0, layout: between });
  const layoutAt = (t) => {
    let cur = layouts[0].layout;
    for (const l of layouts) if (l.at <= t + 1e-6) cur = l.layout;
    return cur;
  };
  return { layouts, layoutAt };
}

const SHORT = /^(a|an|the|of|to|in|on|or|and|for|at|by|is|it|its|as|be|we|so|but|do)$/i;

// Caption chunks: break on sentence end, clause end (≥ minClause words), pauses, max words / seconds,
// and whenever the layout changes (a caption never straddles a layout switch, so it never lands
// where the new layout puts a graphic or the face). glueShort keeps "the/of/and…" with the next word.
export function chunkCaptions(words, { maxWords = 6, maxSec = 2.6, minClause = 4, gap = 0.35, layoutAt = null, glueShort = false } = {}) {
  const chunks = [];
  let cur = [];
  for (let k = 0; k < words.length; k++) {
    const w = words[k];
    cur.push(w);
    const nxt = words[k + 1];
    if (!nxt) break;
    const sentenceEnd = /[.?!]$/.test(w.text);
    const clauseEnd = /[,;:]$/.test(w.text) && cur.length >= minClause;
    const glue = glueShort && SHORT.test(w.text) && !/[.?!,;:]$/.test(w.text);
    const stop =
      sentenceEnd ||
      clauseEnd ||
      cur.length >= maxWords ||
      nxt.start - w.end > gap ||
      nxt.end - cur[0].start > maxSec ||
      (layoutAt && layoutAt(nxt.start) !== layoutAt(cur[0].start));
    if (stop && !(glue && cur.length < maxWords)) {
      chunks.push(cur);
      cur = [];
    }
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

// Timed caption divs. Each chunk holds until the next starts (max `tail` s after its last word).
// `cls(chunk)` may add per-chunk classes (e.g. the layout name, so CSS can position it per layout).
// `cuts` (layout switch times, e.g. layoutTimeline().layouts.map(l => l.at)) stop a caption from holding past a
// layout switch into a layout where its band sits on the face or a graphic.
export function captionsHtml(chunks, api, { tail = 0.4, emphasis = api.sb.emphasis || [], cls = () => "", cuts = [] } = {}) {
  const { D, esc, norm, round } = api;
  const accent = new Set(emphasis.map(norm));
  return chunks
    .map((c, k) => {
      const start = c[0].start;
      const cut = cuts.find((t) => t > start + 0.05) ?? D;
      const end = Math.min(chunks[k + 1]?.[0].start ?? D, c.at(-1).end + tail, D, cut);
      const text = c.map((w) => (accent.has(norm(w.text)) ? `<em>${esc(w.text)}</em>` : esc(w.text))).join(" ");
      return `<div class="cap clip ${cls(c)}" id="cap-${k}" data-start="${round(start, 3)}" data-duration="${round(end - start, 3)}" data-track-index="3">${text}</div>`;
    })
    .join("\n");
}

// Engine packs ("engine": true): copy the shim, packs/<p>/engine/*.js (file-name order) and engine/assets/**
// into build/assets/mg/ and return the <script> tags for <head>. page() calls this itself; packs that write
// their own page include the returned string in their <head>.
export function mgEngine(api) {
  const dest = path.join(api.out, "assets", "mg");
  fs.mkdirSync(dest, { recursive: true });
  fs.copyFileSync(new URL("./mg-engine.js", import.meta.url), path.join(dest, "mg-engine.js"));
  // The shared move library (window.MOV: springs, carries, camera/parallax) loads before every pack engine.
  fs.copyFileSync(new URL("./motion.js", import.meta.url), path.join(dest, "motion.js"));
  const eng = path.join(api.packDir, "engine");
  const files = fs.existsSync(eng) ? fs.readdirSync(eng).filter((f) => f.endsWith(".js")).sort() : [];
  for (const f of files) fs.copyFileSync(path.join(eng, f), path.join(dest, f));
  if (fs.existsSync(path.join(eng, "assets"))) fs.cpSync(path.join(eng, "assets"), dest, { recursive: true });
  return ["mg-engine.js", "motion.js", ...files].map((f) => `<script src="assets/mg/${f}"></script>`).join("\n");
}

// The HyperFrames page: root sized from pack.canvas, the cut footage (muted video inside an untimed
// #face wrapper the runtime animates) + its audio, SFX, the pack's body HTML, REEL config and runtime.
// Pass faceless: true for packs that never show the footage (voice only).
export function page(api, { css = "", body = "", reel = {}, faceless = false, head = "" }) {
  const { sb, pack, D, sfxHtml, esc, slug, readPackFile } = api;
  const { width, height, fps } = pack.canvas;
  const face = faceless
    ? ""
    : `<div id="face"><video id="aroll" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="0" muted playsinline></video></div>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${width}, height=${height}" />
<title>${esc(sb.title || slug)}</title>
<script src="assets/gsap.min.js"></script>
${pack.engine ? mgEngine(api) : ""}
${head}
<style>
${css}
${readPackFile("styles.css")}
</style>
</head>
<body>
<div id="root" data-composition-id="reel" data-start="0" data-width="${width}" data-height="${height}" data-duration="${D}" data-fps="${fps}">
${face}
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfxHtml}
${body}
</div>
<script>window.REEL=${JSON.stringify({ duration: D, motion: pack.motion, ...reel })};</script>
<script>
${readPackFile("runtime.js")}
</script>
</body>
</html>
`;
}
