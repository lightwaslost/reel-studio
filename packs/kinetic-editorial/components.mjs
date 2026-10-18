// kinetic-editorial components. Each storyboard row type has a planner: plan(row, chapter, ctx) adds elements
// (HTML + keyframe tracks) through ctx.el / ctx.sub, and timed <video> tags through ctx.video. compose.mjs owns
// the page; `components` (below) only exists so build.mjs can validate row types (it renders nothing itself).
//
// Track props (runtime.js applies them): x y (px offsets) · s sx sy (scale) · r rx ry (deg) · o (opacity) ·
// b (blur px) · g (glitch 0–1) · L T W H (frame rect, px) · d (svg draw 0–1) · any other name → CSS var --name.
// Ease codes: h hold · l linear · o out (quart) · i in (quad) · io in-out (cubic) · s sine in-out · b back-out ·
// e elastic settle.

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const r3 = (x) => Math.round(x * 1000) / 1000;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
const seedOf = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100003, 7);

const K = (e, p, t, v, ez = "o") => { (e.keys[p] ||= []).push([r3(t), r3(v), ez]); return e; };
const rect = (r) => `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;`;

// ---------- moves ----------
// Every enter hides the element before t; every exit hides it after. base = {r: resting rotation}.
export function enter(e, how, t, base = {}, ctx = null) {
  const r0 = base.r || 0;
  K(e, "o", 0, 0, "h");
  K(e, "r", 0, r0, "h");
  switch (how) {
    case "cut":
      K(e, "o", t, 1, "h");
      break;
    case "rise":
      K(e, "o", t, 0, "h"); K(e, "o", t + 0.12, 1, "l");
      K(e, "y", t, 140, "h"); K(e, "y", t + 0.55, 0, "o");
      K(e, "b", t, 14, "h"); K(e, "b", t + 0.3, 0, "o");
      break;
    case "whipL": case "whipR": {
      const d = how === "whipL" ? -1 : 1;
      K(e, "o", t, 1, "h");
      K(e, "x", t, 1500 * d, "h"); K(e, "x", t + 0.3, 0, "o");
      K(e, "b", t, 26, "h"); K(e, "b", t + 0.26, 0, "o");
      K(e, "r", t, r0 + 9 * d, "h"); K(e, "r", t + 0.45, r0, "o");
      break;
    }
    case "swing":
      K(e, "o", t, 0, "h"); K(e, "o", t + 0.1, 1, "l");
      K(e, "x", t, -520, "h"); K(e, "x", t + 0.55, 0, "o");
      K(e, "ry", t, 70, "h"); K(e, "ry", t + 0.7, 0, "o");
      K(e, "r", t, r0 - 16, "h"); K(e, "r", t + 0.6, r0, "o");
      break;
    case "slam":
      K(e, "o", t, 0, "h"); K(e, "o", t + 0.04, 1, "l");
      K(e, "s", t, 2.4, "h"); K(e, "s", t + 0.13, 1, "i"); K(e, "s", t + 0.2, 1.05, "o"); K(e, "s", t + 0.32, 0.985, "s"); K(e, "s", t + 0.45, 1, "s");
      K(e, "b", t, 10, "h"); K(e, "b", t + 0.13, 0, "l");
      if (ctx) ctx.hits.push({ at: r3(t + 0.13), amp: base.amp ?? 18 });
      break;
    case "slap":
      K(e, "o", t, 0, "h"); K(e, "o", t + 0.04, 1, "l");
      K(e, "s", t, 1.5, "h"); K(e, "s", t + 0.12, 1, "i"); K(e, "s", t + 0.2, 1.03, "o"); K(e, "s", t + 0.32, 1, "s");
      K(e, "r", t, r0 + 10, "h"); K(e, "r", t + 0.14, r0, "o");
      if (ctx) ctx.hits.push({ at: r3(t + 0.12), amp: base.amp ?? 9 });
      break;
    case "pop":
      K(e, "o", t, 0, "h"); K(e, "o", t + 0.06, 1, "l");
      K(e, "s", t, 0.2, "h"); K(e, "s", t + 0.42, 1, "b");
      break;
    case "drop":
      K(e, "o", t, 1, "h");
      K(e, "y", t, -1500, "h"); K(e, "y", t + 0.3, 0, "i"); K(e, "y", t + 0.42, -24, "o"); K(e, "y", t + 0.56, 0, "i");
      K(e, "sy", t + 0.3, 0.9, "h"); K(e, "sy", t + 0.45, 1, "o");
      if (ctx) ctx.hits.push({ at: r3(t + 0.3), amp: base.amp ?? 14 });
      break;
    case "flipY":
      K(e, "o", t, 1, "h");
      K(e, "ry", t, -90, "h"); K(e, "ry", t + 0.22, 0, "o");
      break;
    case "flipX":
      K(e, "o", t, 1, "h");
      K(e, "rx", t, -90, "h"); K(e, "rx", t + 0.2, 0, "o");
      break;
    case "blurin":
      K(e, "o", t, 0, "h"); K(e, "o", t + 0.4, 1, "l");
      K(e, "b", t, 36, "h"); K(e, "b", t + 0.55, 0, "o");
      K(e, "s", t, 1.25, "h"); K(e, "s", t + 0.6, 1, "o");
      break;
    case "zoom":
      K(e, "o", t, 0, "h"); K(e, "o", t + 0.1, 1, "l");
      K(e, "s", t, 0.55, "h"); K(e, "s", t + 0.5, 1, "o");
      K(e, "b", t, 12, "h"); K(e, "b", t + 0.3, 0, "o");
      break;
    case "crtOn":
      K(e, "o", t, 1, "h");
      K(e, "sy", t, 0.006, "h"); K(e, "sy", t + 0.16, 1, "o");
      K(e, "sx", t, 0.04, "h"); K(e, "sx", t + 0.08, 1, "o");
      K(e, "--glow", t, 1, "h"); K(e, "--glow", t + 0.3, 0, "l");
      break;
    default:
      throw new Error(`unknown enter "${how}"`);
  }
}

export function exit(e, how, t) {
  switch (how) {
    case "cut": K(e, "o", t, 0, "h"); break;
    case "fade": K(e, "o", t, 1, "h"); K(e, "o", t + 0.22, 0, "l"); break;
    case "whipL": case "whipR": {
      const d = how === "whipL" ? -1 : 1;
      K(e, "x", t, 0, "h"); K(e, "x", t + 0.24, 1500 * d, "i");
      K(e, "b", t, 0, "h"); K(e, "b", t + 0.22, 26, "i");
      K(e, "o", t + 0.26, 0, "h");
      break;
    }
    case "up":
      K(e, "y", t, 0, "h"); K(e, "y", t + 0.3, -1600, "i"); K(e, "b", t, 0, "h"); K(e, "b", t + 0.28, 20, "i"); K(e, "o", t + 0.32, 0, "h");
      break;
    case "down":
      K(e, "y", t, 0, "h"); K(e, "y", t + 0.3, 1700, "i"); K(e, "o", t + 0.32, 0, "h");
      break;
    case "blur":
      K(e, "b", t, 0, "h"); K(e, "b", t + 0.5, 34, "o"); K(e, "o", t, 1, "h"); K(e, "o", t + 0.5, 0, "l"); K(e, "s", t, 1, "h"); K(e, "s", t + 0.5, 1.15, "o");
      break;
    case "back":
      // recedes into the background: smaller, blurred, dim
      K(e, "s", t, 1, "h"); K(e, "s", t + 0.4, 0.82, "o"); K(e, "b", t, 0, "h"); K(e, "b", t + 0.4, 8, "o"); K(e, "o", t, 1, "h"); K(e, "o", t + 0.4, 0.35, "o");
      break;
    case "crtOff":
      K(e, "sy", t, 1, "h"); K(e, "sy", t + 0.12, 0.006, "i");
      K(e, "sx", t + 0.12, 1, "h"); K(e, "sx", t + 0.24, 0.02, "i");
      K(e, "--glow", t, 0, "h"); K(e, "--glow", t + 0.1, 1, "l");
      K(e, "o", t + 0.27, 0, "h");
      break;
    case "flipOut":
      K(e, "rx", t, 0, "h"); K(e, "rx", t + 0.13, 90, "i"); K(e, "o", t + 0.13, 0, "h");
      break;
    case "zoomOut":
      K(e, "s", t, 1, "h"); K(e, "s", t + 0.28, 3.2, "i"); K(e, "o", t, 1, "h"); K(e, "o", t + 0.28, 0, "i"); K(e, "b", t, 0, "h"); K(e, "b", t + 0.28, 18, "i");
      break;
    default:
      throw new Error(`unknown exit "${how}"`);
  }
}

// A slow float while an element holds (finite, keyed: seek-safe).
function floatKeys(e, t0, t1, { amp = 10, ry = 6, period = 1.6, seed = 1 } = {}) {
  const ph = hash(seed) > 0.5 ? 1 : -1;
  let k = 0;
  for (let t = t0; t < t1; t += period / 2, k++) {
    K(e, "y", t, (k % 2 ? amp : -amp) * ph, "s");
    K(e, "ry", t, (k % 2 ? -ry : ry) * ph, "s");
  }
}

// glitch envelope: hard spikes that decay (g is read by runtime as RGB split + slice jitter)
function glitchKeys(e, t, { dur = 0.6, peak = 1, spikes = [] } = {}) {
  K(e, "g", t - 0.001, 0, "h"); K(e, "g", t, peak, "h"); K(e, "g", t + dur, 0, "o");
  for (const s of spikes) { K(e, "g", s - 0.001, 0, "h"); K(e, "g", s, peak * 0.8, "h"); K(e, "g", s + 0.18, 0, "o"); }
}

// ---------- planners ----------
const FONTS = { display: "f-display", serif: "f-serif", mono: "f-mono", text: "f-text" };
const LETTER_FX = new Set(["stamp", "jitter", "type", "shatter"]);

export const planners = {
  // Kinetic words: lines of words, each word lands on its spoken onset with its own move.
  // row: {y, x?, w?, align?, layer?, lines: [[{t, at, f, size, color?, fx?, out?: {at, how}}]], exit?: {at, how}}
  words(row, ch, ctx) {
    const x = row.x ?? 60, w = row.w ?? 880, align = row.align || "center";
    const until = row.until ?? ch.end;
    let wi = 0;
    const subs = [];
    const lines = row.lines.map((line) => `<div class="kw-line" style="justify-content:${align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center"};${line.gap != null ? `gap:0 ${line.gap}px;` : ""}">${(Array.isArray(line) ? line : line.words).map((wd) => {
      const id = `${row.id}-w${wi++}`;
      const fx = wd.fx || "rise";
      const cls = `w ${FONTS[wd.f || "display"]} c-${wd.color || "paper"}`;
      const style = `font-size:${wd.size || 120}px;${wd.ls != null ? `letter-spacing:${wd.ls}em;` : ""}`;
      const letters = LETTER_FX.has(fx) || wd.out?.how === "shatter" || row.exit?.how === "shatter";
      const inner = letters ? [...wd.t].map((c, j) => `<span class="ch" id="${id}-c${j}" data-layout-allow-overlap>${c === " " ? "&nbsp;" : esc(c)}</span>`).join("") : esc(wd.t);
      subs.push({ id, wd, fx, letters });
      return `<span class="${cls}" id="${id}" style="${style}" data-text="${esc(wd.t)}" data-layout-allow-overlap>${inner}</span>`;
    }).join("")}</div>`).join("");
    const blk = ctx.el(row.id, row.layer || "mid", lines, `left:${x}px;top:${row.y}px;width:${w}px;`, `kw-block ${row.cls || ""}`);
    // the block (and its plate, if any) lives from the first word to the row's exit / until
    const t0 = Math.min(...row.lines.flatMap((l) => (Array.isArray(l) ? l : l.words).map((w) => w.at)));
    K(blk, "o", 0, 0, "h"); K(blk, "o", t0, 1, "h");
    const blockExit = row.exit && row.exit.how !== "shatter";
    if (blockExit) exit(blk, row.exit.how, row.exit.at);
    else K(blk, "o", until + (row.exit?.how === "shatter" ? 0.6 : 0), 0, "h");
    if (row.drift) { K(blk, "x", ch.start, 0, "h"); K(blk, "x", until, row.drift, "l"); }
    for (const { id, wd, fx, letters } of subs) {
      const e = ctx.sub(id), t = wd.at;
      const seed = seedOf(id);
      const letterEnter = LETTER_FX.has(fx);
      if (!letterEnter) {
        enter(e, fx === "rise" ? "rise" : fx === "glitch" ? "slam" : fx, t, { amp: wd.amp }, ctx);
      }
      if (letters) {
        const n = [...wd.t].length;
        if (letterEnter) K(e, "o", 0, 1, "h");
        [...wd.t].forEach((_, j) => {
          const c = ctx.sub(`${id}-c${j}`);
          const tj = t + j * (fx === "type" ? 0.055 : fx === "jitter" ? 0.05 : 0.035);
          if (!letterEnter) { /* the word itself enters */ }
          else if (fx === "type") { K(c, "o", 0, 0, "h"); K(c, "o", tj, 1, "h"); }
          else if (fx === "stamp" || fx === "shatter") {
            K(c, "o", 0, 0, "h"); K(c, "o", tj, 1, "h");
            K(c, "s", tj, 1.45, "h"); K(c, "s", tj + 0.12, 1, "i"); K(c, "s", tj + 0.22, 1.04, "o"); K(c, "s", tj + 0.34, 1, "s");
            K(c, "r", tj, (hash(seed + j) - 0.5) * 30, "h"); K(c, "r", tj + 0.2, (hash(seed + j + 9) - 0.5) * 5, "o");
          } else if (fx === "jitter") {
            K(c, "o", 0, 0, "h"); K(c, "o", tj, 1, "h");
            K(c, "s", tj, 0.2, "h"); K(c, "s", tj + 0.3, 1, "b");
            // stepped wobble at 12 fps until the word leaves: the letters can't sit still ("crazy")
            const end = wd.out?.at ?? row.exit?.at ?? until;
            for (let q = tj + 0.3, z = 0; q < end; q += 1 / 12, z++) {
              K(c, "r", q, (hash(seed + j * 31 + z) - 0.5) * 16, "h");
              K(c, "y", q, (hash(seed + j * 17 + z + 5) - 0.5) * 18, "h");
            }
          }
          const out = wd.out || row.exit;
          if (out?.how === "shatter") {
            const a = hash(seed + j * 7) * Math.PI * 2;
            const dist = 500 + hash(seed + j * 3) * 600;
            K(c, "x", out.at, 0, "h"); K(c, "x", out.at + 0.5, Math.cos(a) * dist, "o");
            K(c, "y", out.at, 0, "h"); K(c, "y", out.at + 0.5, Math.sin(a) * dist + 200, "o");
            K(c, "r", out.at, 0, "h"); K(c, "r", out.at + 0.5, (hash(seed + j) - 0.5) * 540, "o");
            K(c, "b", out.at, 0, "h"); K(c, "b", out.at + 0.4, 12, "l");
            K(c, "o", out.at + 0.2, 1, "h"); K(c, "o", out.at + 0.5, 0, "l");
          }
          void n;
        });
      }
      if (fx === "glitch") glitchKeys(e, t + 0.13, { dur: wd.gdur ?? 0.7, spikes: wd.spikes || [] });
      if (wd.flash) ctx.flashes.push({ at: r3(t + 0.13), peak: wd.flash });
      const out = wd.out || (blockExit ? null : row.exit);
      if (out && out.how !== "shatter") exit(e, out.how, out.at);
      else if (!out && !blockExit) exit(e, "cut", until);
      if (out?.how === "shatter") K(e, "o", out.at + 0.55, 0, "h");
    }
  },

  // Real footage: a frame (card / phone / bleed) that plays a trimmed clip, pushes in, can morph to a new rect.
  // row: {src, from, dur?, at, until?, rect, rot?, frame?, focus?: [x%, y%], push?: [{at, s, ease?}], enter?, exit?,
  //       morph?: [{at, rect, rot?, dur?}], dim?: [{at, o, b}], tag?: {text, at}}
  footage(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const m = ctx.manifest.rows[row.id];
    if (!m) { ctx.warnings.push(`${row.id}: footage not prepared (prepare.mjs)`); return; }
    const file = ctx.media(m.file);
    const R = row.rect, fr = row.frame || "card";
    const fx = row.focus || [50, 50];
    const lead = 0.05, start = Math.max(0, row.at - lead);
    const vid = ctx.video(`${row.id}-v`, file, start, Math.min(m.dur - 0.05, until + 0.5 - start), ` style="object-position:${fx[0]}% ${fx[1]}%"`);
    const html = `<div class="media" id="${row.id}-m" style="transform-origin:${fx[0]}% ${fx[1]}%">${vid}</div>${fr === "bleed" ? '<i class="scrim"></i>' : ""}<i class="glare"></i>${row.tag ? `<span class="tag" id="${row.id}-tag"><b></b>${esc(row.tag.text)}</span>` : ""}`;
    const e = ctx.el(row.id, row.layer || "mid", html, rect(R), `frame fr-${fr}`);
    enter(e, row.enter || "zoom", row.at, { r: row.rot || 0 }, ctx);
    for (const mo of row.morph || []) {
      const d = mo.dur ?? 0.55;
      for (const [p, a, b] of [["L", R.x, mo.rect.x], ["T", R.y, mo.rect.y], ["W", R.w, mo.rect.w], ["H", R.h, mo.rect.h]]) { K(e, p, mo.at, a, "h"); K(e, p, mo.at + d, b, "io"); }
      if (mo.rot != null) { K(e, "r", mo.at, row.rot || 0, "h"); K(e, "r", mo.at + d, mo.rot, "io"); }
      if (mo.radius != null) { K(e, "--rad", mo.at, row.radius ?? 0, "h"); K(e, "--rad", mo.at + d * 0.6, mo.radius, "io"); }
    }
    if (row.radius != null) K(e, "--rad", 0, row.radius, "h");
    const med = ctx.sub(`${row.id}-m`);
    const push = row.push || [{ at: row.at, s: 1 }, { at: until, s: 1.12, ease: "l" }];
    K(med, "s", 0, push[0].s, "h");
    for (const p of push) K(med, "s", p.at, p.s, p.ease || "o");
    for (const d of row.dim || []) { K(e, "o", d.at, 1, "h"); K(e, "o", d.at + 0.35, d.o ?? 0.35, "o"); if (d.b != null) { K(e, "b", d.at, 0, "h"); K(e, "b", d.at + 0.35, d.b, "o"); } }
    if (row.glitch) glitchKeys(e, row.glitch.at, row.glitch);
    if (row.tag) { const tg = ctx.sub(`${row.id}-tag`); enter(tg, "pop", row.tag.at); if (row.tag.until) exit(tg, "fade", row.tag.until); }
    exit(e, row.exit || "cut", until);
  },

  // A still or a cut-out object. row: {file, matte?, rect, rot?, at, until?, enter?, exit?, float?, crack?: {at, x, y},
  //   shards?: {at, flyAt}, fling?: {at, dx, dy, r}, flingIn?: {at, dx, dy, r}, dim?, frame?: "none"|"card", glow?}
  image(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const src = row.matte ? ctx.media(ctx.manifest.rows[row.id]?.file) : ctx.media(row.file);
    if (!src) { ctx.warnings.push(`${row.id}: image missing`); return; }
    const R = row.rect, id = row.id;
    const img = `<img src="${src}" alt="">`;
    let inner = `<div class="img" id="${id}-base">${img}</div>`;
    if (row.shards) {
      const polys = row.shards.polys || ["0 0,64% 0,46% 44%,0 62%", "64% 0,100% 0,100% 58%,46% 44%", "0 62%,46% 44%,100% 58%,100% 100%,0 100%"];
      inner += polys.map((p, j) => `<div class="img shard" id="${id}-s${j}" style="clip-path:polygon(${p})">${img}</div>`).join("");
    }
    if (row.crack) inner += crackSvg(id, row.crack);
    const e = ctx.el(id, row.layer || "mid", `<div class="inner" id="${id}-i">${inner}</div>`, rect(R), `image ${row.frame === "card" ? "card" : "cutout"} ${row.cls || ""}`);
    if (row.flingIn) {
      const f = row.flingIn, t = f.at;
      K(e, "o", 0, 0, "h"); K(e, "o", t - 0.28, 1, "h"); K(e, "r", 0, row.rot || 0, "h");
      K(e, "x", t - 0.28, f.dx, "h"); K(e, "x", t, 0, "i");
      K(e, "y", t - 0.28, f.dy, "h"); K(e, "y", t, 0, "i");
      K(e, "r", t - 0.28, (row.rot || 0) + (f.r || 0), "h"); K(e, "r", t, row.rot || 0, "i");
      K(e, "b", t - 0.28, 18, "h"); K(e, "b", t, 0, "i");
      K(e, "s", t, 1.12, "h"); K(e, "s", t + 0.16, 1, "o");
      ctx.hits.push({ at: r3(t), amp: f.amp ?? 16 });
    } else enter(e, row.enter || "pop", row.at, { r: row.rot || 0, amp: row.amp }, ctx);
    const inn = ctx.sub(`${id}-i`);
    if (row.float !== false) floatKeys(inn, row.at + 0.5, until, { seed: seedOf(id), amp: row.float?.amp ?? 9, ry: row.float?.ry ?? 7 });
    if (row.crack) {
      const c = ctx.sub(`${id}-crack`);
      K(c, "o", 0, 0, "h"); K(c, "o", row.crack.at, 1, "h");
      K(c, "d", 0, 0, "h"); K(c, "d", row.crack.at, 0, "h"); K(c, "d", row.crack.at + 0.16, 1, "o");
      glitchKeys(e, row.crack.at, { dur: 0.45, peak: 0.9 });
      ctx.hits.push({ at: r3(row.crack.at), amp: row.crack.amp ?? 22 });
      if (row.crack.flash) ctx.flashes.push({ at: row.crack.at, peak: row.crack.flash });
    }
    if (row.shards) {
      const base = ctx.sub(`${id}-base`), sh = row.shards;
      K(base, "o", 0, 1, "h"); K(base, "o", sh.at, 0, "h");
      (sh.polys || [0, 1, 2]).forEach((_, j) => {
        const s = ctx.sub(`${id}-s${j}`), dir = [[-1, -0.6], [1, -0.4], [0.2, 1]][j] || [0, 1];
        K(s, "o", 0, 0, "h"); K(s, "o", sh.at, 1, "h");
        K(s, "x", sh.at, 0, "h"); K(s, "x", sh.at + 0.2, dir[0] * 22, "o");
        K(s, "y", sh.at, 0, "h"); K(s, "y", sh.at + 0.2, dir[1] * 18, "o");
        K(s, "r", sh.at, 0, "h"); K(s, "r", sh.at + 0.2, dir[0] * 3, "o");
        if (sh.flyAt) {
          K(s, "x", sh.flyAt, dir[0] * 22, "h"); K(s, "x", sh.flyAt + 0.45, dir[0] * 1300, "i");
          K(s, "y", sh.flyAt, dir[1] * 18, "h"); K(s, "y", sh.flyAt + 0.45, dir[1] * 1400 + 300, "i");
          K(s, "r", sh.flyAt, dir[0] * 3, "h"); K(s, "r", sh.flyAt + 0.45, dir[0] * 160, "i");
        }
      });
      if (sh.flyAt) { const c = ctx.sub(`${id}-crack`); K(c, "o", sh.flyAt, 0, "h"); }
    }
    if (row.fling) {
      const f = row.fling;
      K(e, "x", f.at, 0, "h"); K(e, "x", f.at + 0.42, f.dx, "i");
      K(e, "y", f.at, 0, "h"); K(e, "y", f.at + 0.42, f.dy, "i");
      K(e, "r", f.at, row.rot || 0, "h"); K(e, "r", f.at + 0.42, (row.rot || 0) + (f.r || 360), "i");
      K(e, "b", f.at, 0, "h"); K(e, "b", f.at + 0.35, 16, "i");
      K(e, "o", f.at + 0.44, 0, "h");
    }
    for (const j of row.jolts || []) { K(e, "s", j - 0.001, 1, "h"); K(e, "s", j, 0.92, "h"); K(e, "s", j + 0.3, 1, "e"); ctx.hits.push({ at: j, amp: 8 }); }
    for (const d of row.dim || []) { K(e, "o", d.at, 1, "h"); K(e, "o", d.at + 0.35, d.o ?? 0.35, "o"); if (d.b != null) { K(e, "b", d.at, 0, "h"); K(e, "b", d.at + 0.35, d.b, "o"); } if (d.s != null) { K(e, "s", d.at, 1, "h"); K(e, "s", d.at + 0.4, d.s, "o"); } }
    if (row.glitch) glitchKeys(e, row.glitch.at, row.glitch);
    if (!row.fling) exit(e, row.exit || "cut", until);
  },

  // Caution tape whipped across the frame. row: {at, until?, y, angle, dir?, text, from?}
  tape(row, ch, ctx) {
    const until = row.until ?? ch.end, text = Array(14).fill(esc(row.text)).join(' <i data-layout-allow-overlap>●</i> ');
    const e = ctx.el(row.id, row.layer || "front", `<div class="tape-in" data-layout-allow-overlap>${text}</div>`, `left:${500 - 1100}px;top:${row.y - 52}px;width:2200px;height:104px;`, "tape");
    K(e, "o", 0, 0, "h"); K(e, "o", row.at, 1, "h"); K(e, "r", 0, row.angle, "h");
    const d = row.dir || 1;
    K(e, "x", row.at, -2300 * d, "h"); K(e, "x", row.at + 0.22, 0, "o");
    K(e, "b", row.at, 18, "h"); K(e, "b", row.at + 0.2, 0, "o"); // motion smear on the whip
    K(e, "s", row.at + 0.22, 1, "h");
    ctx.hits.push({ at: r3(row.at + 0.18), amp: 10 });
    exit(e, row.exitHow || "cut", until);
  },

  // A badge that draws a tick. row: {at, rect, color?, until?}
  check(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const e = ctx.el(row.id, row.layer || "front", `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><path id="${row.id}-p" d="M27 52 L44 68 L74 35" pathLength="1"/></svg>`, rect(row.rect), `check c-${row.color || "green"}`);
    enter(e, "pop", row.at);
    const p = ctx.sub(`${row.id}-p`);
    K(p, "d", 0, 0, "h"); K(p, "d", row.at + 0.12, 0, "h"); K(p, "d", row.at + 0.4, 1, "o");
    exit(e, row.exit || "cut", until);
  },

  // A label chip (only for what isn't spoken: a name, a place, a date). row: {text, at, until?, rect: {x, y}, dot?}
  chip(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const e = ctx.el(row.id, row.layer || "front", `${row.dot !== false ? "<b></b>" : ""}${esc(row.text)}`, `left:${row.rect.x}px;top:${row.rect.y}px;`, `chip ${row.cls || ""}`);
    enter(e, "pop", row.at, { r: row.rot || 0 });
    exit(e, row.exit || "fade", until);
  },

  // A file icon (PDF) that pops, then hops into a target. row: {at, rect, hopAt?, hopTo?: {x, y, s}, until?, label?}
  fileicon(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const e = ctx.el(row.id, row.layer || "front", `<div class="page"><i class="fold"></i><span class="band">${esc(row.label || "PDF")}</span><i class="ln"></i><i class="ln"></i><i class="ln s"></i></div>`, rect(row.rect), "fileicon");
    enter(e, "pop", row.at, { r: row.rot ?? -6 });
    floatKeys(e, row.at + 0.45, row.hopAt ?? until, { amp: 8, ry: 0, seed: 5 });
    if (row.hopAt) {
      const h = row.hopTo;
      K(e, "x", row.hopAt, 0, "h"); K(e, "x", row.hopAt + 0.4, h.x, "io");
      K(e, "y", row.hopAt, 0, "h"); K(e, "y", row.hopAt + 0.2, -120, "o"); K(e, "y", row.hopAt + 0.4, h.y, "i");
      K(e, "s", row.hopAt, 1, "h"); K(e, "s", row.hopAt + 0.4, h.s ?? 0.3, "io");
      K(e, "o", row.hopAt + 0.36, 1, "h"); K(e, "o", row.hopAt + 0.44, 0, "l");
    } else exit(e, row.exit || "cut", until);
  },

  // An app / brand mark in a tile with a ring pulse. row: {file, at, rect, until?}
  logo(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const src = ctx.media(row.file);
    const e = ctx.el(row.id, row.layer || "front", `<i class="pulse" id="${row.id}-pulse"></i><img src="${src}" alt="">`, rect(row.rect), "logo");
    enter(e, "pop", row.at, { r: row.rot || 0 });
    const p = ctx.sub(`${row.id}-pulse`);
    K(p, "o", 0, 0, "h"); K(p, "o", row.at + 0.15, 0.9, "h"); K(p, "o", row.at + 0.75, 0, "l");
    K(p, "s", row.at + 0.15, 1, "h"); K(p, "s", row.at + 0.75, 1.9, "o");
    floatKeys(e, row.at + 0.45, until, { amp: 7, ry: 0, seed: 9 });
    exit(e, row.exit || "cut", until);
  },

  // Chat bubbles (no readable text) flying from one point to a stack, then on to `away`.
  // row: {at, n, from: {x, y}, to: {x, y}, awayAt?, away?: {x, y}, until?}
  bubbles(row, ch, ctx) {
    const until = row.until ?? ch.end, n = row.n || 3;
    for (let j = 0; j < n; j++) {
      const id = `${row.id}-${j}`, w = [300, 240, 280][j % 3];
      const tx = row.to.x + (j % 2 ? 40 : 0), ty = row.to.y + j * 112;
      const e = ctx.el(id, row.layer || "front", `<i class="ln"></i><i class="ln s"></i>`, `left:${tx}px;top:${ty}px;width:${w}px;height:92px;`, `bubble ${j % 2 ? "grey" : "blue"}`);
      const t = row.at + j * 0.12;
      K(e, "o", 0, 0, "h"); K(e, "o", t, 1, "h");
      K(e, "x", t, row.from.x - tx, "h"); K(e, "x", t + 0.45, 0, "o");
      K(e, "y", t, row.from.y - ty, "h"); K(e, "y", t + 0.45, 0, "o");
      K(e, "s", t, 0.2, "h"); K(e, "s", t + 0.45, 1, "b");
      if (row.awayAt) {
        const ta = row.awayAt + j * 0.06;
        K(e, "x", ta, 0, "h"); K(e, "x", ta + 0.4, row.away.x - tx, "i");
        K(e, "y", ta, 0, "h"); K(e, "y", ta + 0.4, row.away.y - ty, "i");
        K(e, "s", ta, 1, "h"); K(e, "s", ta + 0.4, 0.3, "i");
        K(e, "o", ta + 0.38, 1, "h"); K(e, "o", ta + 0.42, 0, "l");
      } else exit(e, "cut", until);
    }
  },

  // A document whose lines get blacked out (secret / not shared). row: {at, rect, rot?, barsAt, lockAt?, until?}
  redact(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const widths = [0.92, 0.7, 0.84, 0.6, 0.88, 0.76, 0.5, 0.82, 0.66];
    const lines = widths.map((w, j) => `<div class="rl"><i class="txt" style="width:${w * 100}%"></i><i class="bar" id="${row.id}-b${j}" style="width:${Math.min(100, w * 100 + 4)}%"></i></div>`).join("");
    const e = ctx.el(row.id, row.layer || "mid", `<div class="doc-h"><i></i><i></i><i></i></div>${lines}${row.lockAt ? `<div class="lock" id="${row.id}-lock"><svg viewBox="0 0 100 100"><rect x="20" y="44" width="60" height="46" rx="8"/><path d="M32 44 V32 a18 18 0 0 1 36 0 V44" fill="none"/></svg></div>` : ""}`, rect(row.rect), "redact");
    enter(e, row.enter || "rise", row.at, { r: row.rot || 0 });
    widths.forEach((_, j) => {
      const b = ctx.sub(`${row.id}-b${j}`), t = row.barsAt + j * 0.07;
      K(b, "sx", 0, 0, "h"); K(b, "sx", t, 0, "h"); K(b, "sx", t + 0.16, 1, "o");
    });
    if (row.lockAt) { const l = ctx.sub(`${row.id}-lock`); enter(l, "slam", row.lockAt, { amp: 8 }, ctx); }
    exit(e, row.exit || "cut", until);
  },

  // A fake download site (scam warning). row: {at, rect, url, title, sub, button, cursorAt?, clickAt?, shakeAt?, until?}
  browser(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const html = `<div class="bar"><i></i><i></i><i></i><span class="url">${esc(row.url)}</span></div>
<div class="body" data-layout-allow-overlap><div class="logo-x" data-layout-allow-overlap>⬇</div><div class="ttl" data-layout-allow-overlap>${esc(row.title)}</div><div class="sub" data-layout-allow-overlap>${esc(row.sub)}</div>
<div class="btn" id="${row.id}-btn" data-layout-allow-overlap>${esc(row.button)}</div><div class="stars" data-layout-allow-overlap>★★★★★</div></div>
<svg class="cursor" id="${row.id}-cur" viewBox="0 0 24 24"><path d="M3 2 L3 20 L8 15 L11.5 22 L14.5 20.6 L11 13.8 L18 13.8 Z"/></svg>`;
    const e = ctx.el(row.id, row.layer || "mid", html, rect(row.rect), `browser ${row.cls || ""}`);
    enter(e, row.enter || "whipR", row.at, { r: row.rot || 0 });
    const btn = ctx.sub(`${row.id}-btn`);
    if (row.pulseAt) { K(btn, "s", row.pulseAt, 1, "h"); K(btn, "s", row.pulseAt + 0.18, 1.1, "o"); K(btn, "s", row.pulseAt + 0.4, 1, "s"); }
    const cur = ctx.sub(`${row.id}-cur`);
    K(cur, "o", 0, 0, "h");
    if (row.cursorAt) {
      K(cur, "o", row.cursorAt, 1, "h");
      K(cur, "x", row.cursorAt, 220, "h"); K(cur, "x", row.clickAt - 0.05, 0, "io");
      K(cur, "y", row.cursorAt, 260, "h"); K(cur, "y", row.clickAt - 0.05, 0, "io");
      K(cur, "s", row.clickAt - 0.05, 1, "h"); K(cur, "s", row.clickAt, 0.8, "o"); K(cur, "s", row.clickAt + 0.15, 1, "o");
      K(btn, "s", row.clickAt, 0.94, "h"); K(btn, "s", row.clickAt + 0.18, 1, "o");
      K(btn, "--hot", row.clickAt, 1, "h");
    }
    if (row.shakeAt) {
      for (let q = 0; q < 6; q++) K(e, "x", row.shakeAt + q * 0.045, q % 2 ? -14 : 14, "h");
      K(e, "x", row.shakeAt + 0.3, 0, "o");
      K(e, "--gray", row.shakeAt, 0, "h"); K(e, "--gray", row.shakeAt + 0.4, 1, "o");
    }
    exit(e, row.exit || "cut", until);
  },

  // The comment bar typed inside the phone (CTA). row: {at, keyword, typeAt, sendAt?, rect, placeholder?, until?}
  comment(row, ch, ctx) {
    const until = row.until ?? ch.end;
    const letters = [...row.keyword].map((c, j) => `<span id="${row.id}-k${j}">${esc(c)}</span>`).join("");
    const e = ctx.el(row.id, row.layer || "top", `<span class="ph" id="${row.id}-ph">${esc(row.placeholder || "Add a comment…")}</span><span class="typed">${letters}<i class="caret" id="${row.id}-caret"></i></span><span class="send" id="${row.id}-send">↑</span>`, rect(row.rect), "comment");
    enter(e, "rise", row.at);
    const ph = ctx.sub(`${row.id}-ph`);
    K(ph, "o", 0, 1, "h"); K(ph, "o", row.typeAt, 0, "h");
    [...row.keyword].forEach((_, j) => { const l = ctx.sub(`${row.id}-k${j}`); K(l, "o", 0, 0, "h"); K(l, "o", row.typeAt + j * 0.07, 1, "h"); K(l, "s", row.typeAt + j * 0.07, 1.6, "h"); K(l, "s", row.typeAt + j * 0.07 + 0.12, 1, "o"); });
    const caret = ctx.sub(`${row.id}-caret`);
    for (let q = row.at; q < until; q += 0.5) { K(caret, "o", q, 1, "h"); K(caret, "o", q + 0.25, 0, "h"); }
    if (row.sendAt) { const s = ctx.sub(`${row.id}-send`); K(s, "s", 0, 0, "h"); K(s, "s", row.sendAt, 0, "h"); K(s, "s", row.sendAt + 0.35, 1, "b"); }
    exit(e, row.exit || "cut", until);
  },
};

function crackSvg(id, c) {
  // radiating cracks from (c.x, c.y) in % of the image box; drawn with --d (0 → 1) via stroke-dashoffset
  const cx = c.x ?? 50, cy = c.y ?? 45, n = c.n ?? 9, seed = seedOf(id);
  const paths = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash(seed + i) * 0.5;
    let x = cx, y = cy, d = `M${cx} ${cy}`;
    const len = (c.len ?? 14) + hash(seed + i * 3) * (c.len ?? 14);
    for (let s = 1; s <= 4; s++) {
      const aa = a + (hash(seed + i * 7 + s) - 0.5) * 0.7;
      x += Math.cos(aa) * len / 4; y += Math.sin(aa) * len / 4 * 1.4;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    paths.push(`<path d="${d}" pathLength="1"/>`);
  }
  // a ring of small chips around the impact point
  const ring = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; const r = 6 + hash(seed + i) * 3; return `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r * 1.4).toFixed(1)}`; });
  return `<svg class="crack" id="${id}-crack" viewBox="0 0 100 100" preserveAspectRatio="none">${paths.join("")}<path d="M${ring.join(" L")} Z" pathLength="1"/></svg>`;
}

export function plan(row, ch, ctx) {
  const p = planners[row.type];
  if (!p) throw new Error(`no planner for ${row.type}`);
  p(row, ch, ctx);
}

// build.mjs validates row types against this object; compose.mjs does the real work (returns "" here).
export const components = Object.fromEntries(Object.keys(planners).map((k) => [k, () => ""]));
