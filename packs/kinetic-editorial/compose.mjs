// kinetic-editorial composition (called by pipeline/build.mjs).
//
// Everything that moves is planned HERE as keyframe tracks (pure numbers) and runtime.js evaluates them for the
// seeked time t, so every frame is a pure function of t (seek-safe; no clocks, no randomness at render time).
//
// Z order (bottom → top): #bgA/#bgB colour fields · #rays (burst) · layer "back" (big background words, depth
//   +0.55) · layer "cut" (the matted speaker) · layer "mid" (footage, objects, words) · layer "front" (pops,
//   badges, tape) · #face (card / bubble / phone screen) · #phoneFrame · #flash · #grain/#vig · #caps.
// The camera (a slow push + drift per chapter, plus decaying shakes on hits) moves the three world layers with
// parallax; the face, flash and captions sit outside it, so they never leave the platform safe box.
import fs from "node:fs";
import path from "node:path";
import { chunkCaptions, layoutTimeline, packFontFaces } from "../../pipeline/lib/compose-kit.mjs";
import { plan } from "./components.mjs";

const r3 = (x) => Math.round(x * 1000) / 1000;

export async function compose(api) {
  const { sb, pack, words, D, out, dir, esc, warnings, sfxHtml } = api;
  const L = pack.layout, FF = L.faceFrames, S = L.source, M = pack.motion;
  const chapters = [...sb.chapters].sort((a, b) => a.start - b.start);
  const kinDir = path.join(dir, "media", "kin");
  const manifest = fs.existsSync(path.join(kinDir, "manifest.json")) ? JSON.parse(fs.readFileSync(path.join(kinDir, "manifest.json"), "utf8")) : { rows: {}, cut: [] };
  fs.mkdirSync(path.join(out, "assets", "kin"), { recursive: true });

  // ---------- media: copy a project / library file into the build once ----------
  const copied = new Map();
  const media = (rel) => {
    if (!rel) return null;
    const abs = path.isAbsolute(rel) ? rel : fs.existsSync(path.join(kinDir, rel)) ? path.join(kinDir, rel) : path.resolve(dir, rel);
    if (!fs.existsSync(abs)) { warnings.push(`media ${rel} not found`); return null; }
    if (!copied.has(abs)) {
      const name = `${copied.size}-${path.basename(abs)}`;
      fs.copyFileSync(abs, path.join(out, "assets", "kin", name));
      copied.set(abs, `assets/kin/${name}`);
    }
    return copied.get(abs);
  };
  fs.copyFileSync(path.join(api.packDir, "grain.png"), path.join(out, "assets", "kin", "grain.png"));

  // ---------- elements ----------
  const els = [];
  const videos = [];
  let track = 20;
  const ctx = {
    D, pack, sb, esc, warnings, media, manifest,
    el(id, layer, html, style, cls = "") {
      const e = { id, layer, html, style, cls, keys: {} };
      els.push(e);
      return e;
    },
    // a keyed element that lives inside another element's html (a word, a letter, a shard, a frame's media)
    sub(id) {
      const e = { id, layer: null, keys: {} };
      els.push(e);
      return e;
    },
    video(id, file, start, dur, extra = "") {
      const st = Math.max(0, r3(start));
      const d = r3(Math.max(0.1, Math.min(dur, D - st)));
      videos.push(id);
      return `<video id="${id}" src="${file}" data-start="${st}" data-duration="${d}" data-track-index="${track++}" muted playsinline${extra}></video>`;
    },
    hits: [],
    flashes: [],
  };
  for (const ch of chapters) for (const row of ch.rows) {
    try { plan(row, ch, ctx); } catch (e) { throw new Error(`${row.id}: ${e.message}`); }
  }

  // ---------- face: card / bubble / phone screen (the a-roll), cut-out (matted a-roll) ----------
  const { layouts, layoutAt } = layoutTimeline(api, pack.layoutDefaults);
  const face = { keys: {} }, cut = { keys: {} };
  const K = (o, p, t, v, e = "o") => (o.keys[p] ||= []).push([r3(t), r3(v), e]);
  const geo = (mode) => {
    const f = FF[mode];
    if (!f) return null;
    const scr = mode === "phone" ? f.screen : 0;
    return { L: f.x + scr, T: f.y + scr, W: f.w - 2 * scr, H: f.h - 2 * scr, rad: (f.radius ?? 0) - scr * 0.6, k: f.k, fx: f.fx, fy: f.fy };
  };
  // every face / cut-out track starts from rest (a track holds its first key's value before it)
  for (const [p, v] of [["x", 0], ["ry", 0], ["s", 1], ["o", 0]]) K(face, p, 0, v, "h");
  for (const [p, v] of [["x", 0], ["y", 0], ["s", 1], ["o", 0]]) K(cut, p, 0, v, "h");
  let prevMode = null;
  const dur = M.layout.duration;
  for (const [i, l] of layouts.entries()) {
    const t = l.at, mode = l.layout, g = geo(mode), next = layouts[i + 1]?.at ?? D;
    const ch = chapters.find((c) => c.start <= t + 1e-3 && c.end > t + 1e-3);
    if (mode === "bubble" || mode === "face" || mode === "phone") {
      const from = prevMode && geo(prevMode) && prevMode !== "cut" ? geo(prevMode) : null;
      if (from && !ch?.faceIn) {
        for (const p of ["L", "T", "W", "H", "rad", "k", "fx", "fy"]) { K(face, p, t, from[p], "h"); K(face, p, t + dur, g[p], "o"); }
        K(face, "o", t, 1, "h"); K(face, "s", t, 1, "h");
      } else {
        for (const p of ["L", "T", "W", "H", "rad", "k", "fx", "fy"]) K(face, p, t, g[p], "h");
        K(face, "o", t, 1, "h");
        if (mode === "bubble") { K(face, "s", t, 0.2, "h"); K(face, "s", t + 0.45, 1, "b"); }
        else if (mode === "face" && ch?.faceIn === "swing") { K(face, "s", t, 1, "h"); K(face, "ry", t, -38, "h"); K(face, "ry", t + 0.6, 0, "o"); K(face, "x", t, 260, "h"); K(face, "x", t + 0.5, 0, "o"); }
        else { K(face, "s", t, mode === "phone" ? 1.25 : 1.06, "h"); K(face, "s", t + 0.5, 1, "o"); }
      }
      // a slow push on the face while it holds (never in a rest chapter), cut by punch-ins: hard cuts to a
      // tighter crop on key words
      if (mode !== "bubble") {
        const pf = FF[mode].punch || { k: g.k * 1.25, fy: g.fy };
        const punches = (ch?.punch || []).filter((p) => p.at > t + dur && p.at < next);
        const segs = [{ at: t + dur, k: g.k, fy: g.fy }, ...punches.map((p) => ({ at: p.at, k: p.k ?? pf.k, fy: p.fy ?? pf.fy }))];
        segs.forEach((s, j) => {
          const end = (segs[j + 1]?.at ?? next) - 0.002;
          K(face, "k", s.at, s.k, "h"); K(face, "fy", s.at, s.fy, "h");
          K(face, "k", end, ch?.rest ? s.k : s.k * 1.045, "l");
        });
      }
    } else {
      K(face, "o", t, 0, "h");
    }
    // the matted speaker
    if (mode === "cut") {
      K(cut, "o", t, 0, "h"); K(cut, "o", t + 0.12, 1, "l");
      K(cut, "x", t, 0, "h"); K(cut, "y", t, 340, "h"); K(cut, "y", t + 0.6, 0, "o");
      K(cut, "s", t + 0.6, 1, "h"); K(cut, "s", next, 1.05, "s");
    } else if (prevMode === "cut") {
      // the cut-out shrinks toward the bubble corner as the next framing takes over
      K(cut, "o", t, 1, "h"); K(cut, "o", t + 0.22, 0, "l");
      K(cut, "s", t, 1.05, "h"); K(cut, "s", t + 0.25, mode === "bubble" ? 0.4 : 1.2, "i");
      K(cut, "x", t, 0, "h"); K(cut, "x", t + 0.25, mode === "bubble" ? 300 : 0, "i");
      K(cut, "y", t, 0, "h"); K(cut, "y", t + 0.25, mode === "bubble" ? -500 : 0, "i");
    }
    prevMode = mode;
  }
  const cf = FF.cut;
  const cutVideos = manifest.cut.map((c, k) => ctx.video(`cutv-${k}`, media(c.file), c.start, c.duration)).join("");

  // phone device frame for the "phone" layout
  const phone = { keys: {} };
  for (const l of layouts) {
    if (l.layout === "phone") { K(phone, "o", l.at, 1, "h"); K(phone, "s", l.at, 1.25, "h"); K(phone, "s", l.at + 0.5, 1, "o"); }
    else K(phone, "o", l.at, 0, "h");
  }

  // ---------- camera, backgrounds, flashes ----------
  const cam = chapters.map((c, i) => ({ start: c.start, end: c.end, zoom: c.cam?.zoom ?? (c.rest ? [1, 1] : [1, M.camera.maxZoom]), dx: c.cam?.dx ?? (i % 2 ? -1 : 1) * M.camera.drift, dy: c.cam?.dy ?? -6, still: !!c.rest }));
  const bgs = [];
  for (const c of chapters) {
    bgs.push({ at: c.start, bg: c.bg || "dark", in: c.in || "cut", ox: c.inAt?.[0] ?? 500, oy: c.inAt?.[1] ?? 745 });
    for (const f of c.bgFlips || []) bgs.push({ at: f.at, bg: f.bg, in: f.in || "cut", ox: f.ox ?? 500, oy: f.oy ?? 745 });
    if (c.in === "flash") ctx.flashes.push({ at: c.start, peak: 0.45 });
  }
  bgs.sort((a, b) => a.at - b.at);

  // ---------- captions (word by word); words inside kinetic windows are said on screen instead ----------
  const kin = chapters.flatMap((c) => (c.kinetic || []).map(([a, b]) => [a, b])).concat(sb.kinetic || []);
  const inKin = (w) => kin.some(([a, b]) => w.start >= a - 1e-3 && w.start < b);
  const winOf = (t) => kin.findIndex(([a, b]) => t >= a && t < b);
  const capWords = words.filter((w) => !inKin(w));
  // chunk boundaries: chapter edges, kinetic windows, layout switches
  const segAt = (t) => `${chapters.findIndex((c) => t >= c.start - 1e-3 && t < c.end)}|${kin.filter(([a]) => a <= t).length}|${layoutAt(t)}`;
  const chunks = chunkCaptions(capWords, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, layoutAt: segAt, glueShort: true });
  const bgAt = (t) => { let b = bgs[0].bg; for (const x of bgs) if (x.at <= t + 1e-3) b = x.bg; return b; };
  const emph = new Set((sb.emphasis || []).map(api.norm));
  const capWordList = [];
  const caps = chunks.map((c, k) => {
    const start = c[0].start;
    let end = Math.min(chunks[k + 1]?.[0].start ?? D, c.at(-1).end + 0.45, D);
    const kw = kin.find(([a]) => a > start + 0.01);
    if (kw) end = Math.min(end, kw[0]);
    const tone = /^light/.test(bgAt(start + 0.05)) ? "ink" : "paper";
    const spans = c.map((w, j) => {
      const id = `cw-${k}-${j}`;
      capWordList.push([id, r3(w.start)]);
      return `<span id="${id}" class="${emph.has(api.norm(w.text)) ? "em" : ""}">${esc(w.text)}</span>`;
    }).join(" ");
    return `<div class="cap clip ${tone}" id="cap-${k}" data-start="${r3(start)}" data-duration="${r3(Math.max(0.1, end - start))}" data-track-index="3">${spans}</div>`;
  }).join("\n");
  void winOf;

  // ---------- page ----------
  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const layerHtml = (name) => els.filter((e) => e.layer === name).map((e) => `<div class="el ${e.cls}" id="${e.id}" style="${e.style}" data-layout-allow-overlap>${e.html}</div>`).join("\n");
  const css = `${api.fontFaces}\n${packFontFaces(api)}\n:root{${tokens}}\nbody{margin:0;background:${pack.theme.dark};}\n#cut{left:${cf.x}px;top:${cf.y}px;width:${cf.w}px;height:${cf.h}px;}`;
  const { width, height, fps } = pack.canvas;
  const reel = {
    duration: D, src: S, cam, bgs, layers: { back: 0.55, cut: 0, mid: 0, front: -0.18 }, origin: [500, 745],
    els: els.filter((e) => Object.keys(e.keys).length).map((e) => ({ id: e.id, k: sortKeys(e.keys) })),
    face: sortKeys(face.keys), cut: sortKeys(cut.keys), phone: sortKeys(phone.keys),
    hits: ctx.hits.sort((a, b) => a.at - b.at), flashes: ctx.flashes.sort((a, b) => a.at - b.at),
    capWords: capWordList, float: M.camera.float,
  };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${width}, height=${height}" />
<title>${esc(sb.title || api.slug)}</title>
<script src="assets/gsap.min.js"></script>
<style>
${css}
${api.readPackFile("styles.css")}
</style>
</head>
<body>
<div id="root" data-composition-id="reel" data-start="0" data-width="${width}" data-height="${height}" data-duration="${D}" data-fps="${fps}">
<div id="bgA" class="bg"></div><div id="bgB" class="bg"></div>
<svg id="rays" viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice">${rays()}</svg>
<div id="world">
<div class="layer" id="L-back">${layerHtml("back")}</div>
<div class="layer" id="L-cut"><div id="cut">${cutVideos}</div>${layerHtml("cut")}</div>
<div class="layer" id="L-mid">${layerHtml("mid")}</div>
<div class="layer" id="L-front">${layerHtml("front")}</div>
</div>
<div id="face"><video id="aroll" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="0" muted playsinline></video><i class="ring"></i></div>
<div id="phoneFrame" style="left:${FF.phone.x}px;top:${FF.phone.y}px;width:${FF.phone.w}px;height:${FF.phone.h}px"><i class="island"></i></div>
<div class="layer" id="L-top">${layerHtml("top")}</div>
<div id="flash"></div>
<div id="grain"></div><div id="vig"></div>
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfxHtml}
<div id="caps">
${caps}
</div>
</div>
<script>window.REEL=${JSON.stringify(reel)};</script>
<script>
${api.readPackFile("runtime.js")}
</script>
</body>
</html>
`;
}

// keys per prop, stably sorted by time (equal times keep insertion order, so a later "h" key wins at a cut)
function sortKeys(keys) {
  const out = {};
  for (const [p, arr] of Object.entries(keys)) out[p] = arr.map((k, i) => [...k, i]).sort((x, y) => x[0] - y[0] || x[3] - y[3]).map((k) => k.slice(0, 3));
  return out;
}

function rays() {
  const n = 14, out = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n / 2;
    out.push(`<path d="M0 0 L${(Math.cos(a0) * 300).toFixed(1)} ${(Math.sin(a0) * 300).toFixed(1)} L${(Math.cos(a1) * 300).toFixed(1)} ${(Math.sin(a1) * 300).toFixed(1)} Z"/>`);
  }
  return out.join("");
}
