// Platform safe box: Reels, TikTok and Shorts draw their own UI over the edges of a 9:16 video. On the
// 1080 × 1920 canvas, the top 220 px (header, tabs), the bottom 440 px (username, caption, audio, nav bar), the
// right 140 px (like / comment / share column) and the left 60 px are covered. Captions, zones, labels and the face
// print stay inside x 60–940, y 220–1480; only paper, texture and background bleed to the edges.
// Creator rule, 2026-10-18. Used by verify.mjs (leg `safe`) and `node pipeline/verify.mjs --safe-packs`.
import fs from "node:fs";
import path from "node:path";

export const SAFE = { x: 60, y: 220, w: 880, h: 1260 };

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const isRect = (r) => r && [r.x, r.y, r.w, r.h].every((v) => num(v) != null);

// Bounding box of a rect rotated by rot degrees about its centre.
export function rotBox(r, rot = r.rot || 0) {
  const a = (Math.abs(rot) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const hw = (r.w * c + r.h * s) / 2, hh = (r.h * c + r.w * s) / 2, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  return { x: cx - hw, y: cy - hh, w: hw * 2, h: hh * 2 };
}

// How far a rect pokes out of the box, per side (px, 0 when inside).
export function overflow(r, box = SAFE) {
  return {
    left: Math.max(0, box.x - r.x),
    top: Math.max(0, box.y - r.y),
    right: Math.max(0, r.x + r.w - (box.x + box.w)),
    bottom: Math.max(0, r.y + r.h - (box.y + box.h)),
  };
}

export function intersects(a, b, pad = 0) {
  return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
}

// Caption geometry from the pack's styles.css `.cap` rule: horizontal extent and the height of one line.
// pack.layout.caption {left, right, lineH} wins when the pack declares it.
export function captionMetrics(pack, css = "", W = 1080) {
  const decl = pack.layout?.caption;
  const rule = (css.match(/(?:^|\n)\s*\.cap\s*\{([^}]*)\}/) || [])[1] || "";
  const px = (re) => { const m = rule.match(re); return m ? parseFloat(m[1]) : null; };
  let x0 = px(/(?:^|;)\s*left:\s*([\d.]+)px/), right = px(/(?:^|;)\s*right:\s*([\d.]+)px/);
  const maxW = px(/max-width:\s*([\d.]+)px/) ?? px(/(?:^|;)\s*width:\s*([\d.]+)px/);
  let x1 = right != null ? W - right : null;
  if ((x0 == null || /left:\s*50%/.test(rule)) && maxW != null) { x0 = (W - maxW) / 2; x1 = x0 + maxW; }
  const spanRule = (css.match(/\.cap\s+span\s*\{([^}]*)\}/) || [])[1] || "";
  const fontOf = (r) => { const m = r.match(/font:\s*[^;]*?([\d.]+)px(?:\/([\d.]+))?/) || r.match(/font-size:\s*([\d.]+)px/); return m ? { size: +m[1], lh: m[2] ? +m[2] : null } : null; };
  const f = fontOf(spanRule) || fontOf(rule) || { size: 50, lh: null };
  const lhm = (rule + ";" + spanRule).match(/line-height:\s*([\d.]+)(px)?/);
  const lh = lhm ? (lhm[2] ? +lhm[1] / f.size : +lhm[1]) : f.lh ?? 1.2;
  const pad = (() => { const m = rule.match(/padding:\s*([\d.]+)px(?:\s+[\d.]+px)?(?:\s+([\d.]+)px)?/); return m ? +m[1] + +(m[2] ?? m[1]) : 0; })();
  return {
    x0: decl?.left ?? x0 ?? 0,
    x1: decl?.right != null ? W - decl.right : x1 ?? W,
    lineH: decl?.lineH ?? Math.round(f.size * lh),
    pad: decl?.lineH ? 0 : pad,
    known: decl != null || (x0 != null && x1 != null),
  };
}

// Every content rect the pack's layout geometry places: [{layout, kind: zone|face|caption|…, rect}].
// Handles the shapes packs use today (layout.layouts.<name>.{zone, face, capTop|capY|cap.y|caption}, and
// top-level layout.{zone, face, captionBand, captionHook, paperBox}). A face that fills the canvas is footage
// as background (it may bleed); a face print is content.
export function packRects(pack, css = "") {
  const W = pack.canvas?.width || 1080, H = pack.canvas?.height || 1920;
  const L = pack.layout || {}, cap = captionMetrics(pack, css, W), out = [];
  const bleed = (r) => r.w >= W * 0.9 && r.h >= H * 0.9;
  const face = (layout, f) => {
    if (!isRect(f) || f.hide || f.opacity === 0 || f.o === 0 || bleed(f)) return;
    out.push({ layout, kind: "face", rect: rotBox(f) });
  };
  const caption = (layout, top, lines = 2, x = null, w = null) => {
    if (num(top) == null) return;
    const x0 = x ?? cap.x0, x1 = w != null ? x0 + w : cap.x1;
    out.push({ layout, kind: "caption", rect: { x: x0, y: top, w: x1 - x0, h: lines * cap.lineH + cap.pad }, approx: !cap.known && x == null });
  };
  for (const [name, g] of Object.entries(L.layouts || {})) {
    if (!g || typeof g !== "object") continue;
    if (g.faceVisible !== false) face(name, g.face);
    if (isRect(g.zone)) out.push({ layout: name, kind: "zone", rect: g.zone });
    if (isRect(g.stage) && g.stage.o !== 0) out.push({ layout: name, kind: "zone", rect: g.stage });
    const lines = g.capLines ?? 2;
    if (g.caption && typeof g.caption === "object") caption(name, g.caption.top ?? g.caption.y, lines, num(g.caption.x), num(g.caption.w));
    else caption(name, g.capTop ?? g.capY ?? g.cap?.y, lines);
  }
  if (isRect(L.zone)) out.push({ layout: "*", kind: "zone", rect: L.zone });
  face("*", L.face);
  if (isRect(L.paperBox)) out.push({ layout: "*", kind: "zone", rect: L.paperBox });
  for (const k of ["captionBand", "captionHook"]) {
    const b = L[k];
    if (b && num(b.y) != null) caption(k, b.y, b.h ? 1 : 2, num(b.x), num(b.w));
    if (b?.h && out.at(-1)?.layout === k) out.at(-1).rect.h = b.h;
  }
  return out;
}

// Violations: anything outside the safe box, and a caption that overlaps the face or a zone in its layout.
export function safeViolations(rects, box = SAFE, tol = 0.5) {
  const v = [];
  for (const r of rects) {
    const o = overflow(r.rect, box);
    const sides = Object.entries(o).filter(([, d]) => d > tol).map(([s, d]) => `${s} ${Math.round(d)}px`);
    if (sides.length) v.push({ ...r, why: `outside the safe box: ${sides.join(", ")}` });
  }
  for (const c of rects.filter((r) => r.kind === "caption" && r.layout !== "captionHook")) {
    for (const o of rects.filter((r) => r.kind !== "caption" && (r.layout === c.layout || r.layout === "*" || c.layout === "*"))) {
      if (intersects(c.rect, o.rect)) v.push({ ...c, why: `caption overlaps the ${o.kind}` + (o.layout !== c.layout ? ` (${o.layout})` : "") });
    }
  }
  return v;
}

export function checkPack(packDir) {
  const pack = JSON.parse(fs.readFileSync(path.join(packDir, "pack.json"), "utf8"));
  const cssFile = path.join(packDir, "styles.css");
  const css = fs.existsSync(cssFile) ? fs.readFileSync(cssFile, "utf8") : "";
  const rects = packRects(pack, css);
  return { pack: pack.name || path.basename(packDir), rects, violations: safeViolations(rects) };
}

export const fmtRect = (r) => `x ${Math.round(r.x)}–${Math.round(r.x + r.w)}, y ${Math.round(r.y)}–${Math.round(r.y + r.h)}`;
