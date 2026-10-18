// float-screens composition. The speaker is a big 3D face card on a dark stage; screens (phones, X posts, windows,
// notifications, words, badges, stamps) float around it. Everything is planned HERE as keyframes (pure numbers),
// and runtime.js only tweens between them on one paused GSAP timeline, so every frame is seek-safe.
//
// Z order: #bg (stage + spot) < #world { back-slot screens < #face < main screens < pop items } < #flash < #caps.
// Screens live OUTSIDE the chapter clips (a timed wrapper around a <video> breaks HyperFrames' frame extraction);
// their visibility is opacity keyframes, their footage a <video> with its own data-start / data-media-start.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { captionsHtml, chunkCaptions, layoutTimeline, packFontFaces } from "../../pipeline/lib/compose-kit.mjs";
import { mediaHtml } from "./components.mjs";

const MAIN = new Set(["phone", "window", "xpost", "photo"]);
const POP = new Set(["word", "badge", "stamp", "notif"]);
const r3 = (x) => Math.round(x * 1000) / 1000;
const r1 = (x) => Math.round(x * 10) / 10;

// mulberry32 — seeded, so the same storyboard always floats the same way
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function probe(file) {
  try {
    const j = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", file], { encoding: "utf8" }));
    return { w: j.streams[0].width, h: j.streams[0].height, dur: Number(j.format.duration) || null };
  } catch {
    return { w: 16, h: 9, dur: null };
  }
}

// contain-fit a w/h aspect into a slot, centred
function fit(slot, aspect) {
  let w = slot.w, h = w / aspect;
  if (h > slot.h) { h = slot.h; w = h * aspect; }
  return { x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2, w, h };
}
const center = (r) => ({ cx: r.x + r.w / 2, cy: r.y + r.h / 2 });

export async function compose(api) {
  const { sb, pack, words, D, out, dir, esc, warnings } = api;
  const L = pack.layout, G = L.layouts, M = pack.motion;
  const W = pack.canvas.width, H = pack.canvas.height;
  const { layouts: chapterLayouts } = layoutTimeline(api, pack.layoutDefaults);
  const chapters = [...sb.chapters].sort((a, b) => a.start - b.start);
  const focus = sb.face?.focus || [L.source.fx, L.source.fy];

  // ---------- media ----------
  const mediaDir = path.join(out, "assets", "media");
  fs.mkdirSync(mediaDir, { recursive: true });
  const copied = new Map();
  const media = (src) => {
    if (!src) return null;
    const abs = path.resolve(dir, src);
    if (!fs.existsSync(abs)) { warnings.push(`media ${src} not found`); return null; }
    if (!copied.has(abs)) {
      const name = `${copied.size}-${path.basename(abs)}`;
      fs.copyFileSync(abs, path.join(mediaDir, name));
      copied.set(abs, { url: `assets/media/${name}`, video: /\.(mp4|mov|webm|m4v)$/i.test(abs), ...probe(abs) });
    }
    return copied.get(abs);
  };

  // ---------- screens: one entry per row (except punch) ----------
  const rows = [];
  for (const ch of chapters) for (const row of ch.rows) rows.push({ row, ch });
  const screens = [];
  let track = 10;
  for (const { row, ch } of rows) {
    if (row.type === "punch") continue;
    const kind = MAIN.has(row.type) ? "main" : "pop";
    const s = { id: row.id, type: row.type, kind, ch, row, at: row.at ?? ch.start, slot: row.slot || kind };
    screens.push(s);
  }
  // lifetimes: a main screen lives to its chapter's end (or `until`, which may carry it into later chapters);
  // the next main screen in the same chapter pushes it to the back slot; the one after that sends it away.
  // Pop items live until the next pop (or `until`, default ~1.6 s).
  for (const s of screens) {
    const later = screens.filter((o) => o !== s && o.at > s.at);
    if (s.kind === "main") {
      s.until = s.row.until ?? s.ch.end;
      const nexts = later.filter((o) => o.kind === "main" && o.slot === s.slot && o.at < s.until);
      if (s.row.back !== false && nexts[0]) s.backAt = nexts[0].at;
      if (nexts[1] && s.row.until === undefined) s.until = nexts[1].at;
      if (s.row.back === false && nexts[0] && s.row.until === undefined) s.until = nexts[0].at;
    } else {
      const nextPop = later.find((o) => o.kind === "pop" && o.slot === s.slot);
      s.until = s.row.until ?? Math.min(nextPop ? nextPop.at : Infinity, s.at + (s.type === "stamp" ? 1.4 : 1.7), s.ch.end);
    }
    s.until = Math.min(s.until, D);
  }

  // ---------- face layout timeline (chapters + mini during full-frame moments) ----------
  const fulls = screens.filter((s) => s.row.full).map((s) => ({ s, at: s.row.full.at ?? s.at + 0.6, until: s.row.full.until ?? Math.min(s.until, (s.row.full.at ?? s.at + 0.6) + 1.4) }));
  const layoutAt0 = (t) => { let cur = chapterLayouts[0].layout; for (const l of chapterLayouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };
  const faceKeys = [];
  for (const l of chapterLayouts) faceKeys.push({ at: l.at, layout: l.layout });
  for (const f of fulls) {
    if (G[layoutAt0(f.at + 0.01)].faceVisible === false) { f.faceFree = true; continue; } // face-free beat: no bubble
    faceKeys.push({ at: f.at, layout: "mini", full: true });
    if (f.until < D - 0.1) faceKeys.push({ at: f.until, layout: layoutAt0(f.until), full: true });
  }
  faceKeys.sort((a, b) => a.at - b.at);
  const faceLayouts = faceKeys.filter((k, i, a) => {
    // inside a full window the face stays mini even if a chapter starts there
    const inFull = fulls.some((f) => !f.faceFree && k.at > f.at + 1e-3 && k.at < f.until - 1e-3);
    return !(inFull && !k.full);
  }).filter((k, i, a) => i === 0 || k.layout !== a[i - 1].layout);
  const layoutAt = (t) => { let cur = faceLayouts[0].layout; for (const l of faceLayouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };

  // face card geometry per layout: card rect, tilt, and the inner crop (translate + scale of the 1920×1080 a-roll)
  const SRC = L.source;
  const tiltOf = { face: { ry: 0, rx: 0 }, "side-r": { ry: -7, rx: 0 }, "side-l": { ry: 7, rx: 0 }, low: { ry: 0, rx: 6 }, mini: { ry: 0, rx: 0 }, cutout: { ry: 0, rx: 0 }, none: { ry: 0, rx: 0 }, inphone: { ry: -8, rx: 0 } };
  const faceGeo = {};
  for (const [name, g] of Object.entries(G)) {
    const f = g.face, s = g.crop.s, cy = focus[1] + (g.crop.fy - SRC.fy);
    faceGeo[name] = {
      left: f.x, top: f.y, width: f.w, height: f.h, radius: f.radius ?? 44, cutout: !!g.cutout, o: f.hide ? 0 : 1, phone: g.phone ? 1 : 0, rz: name === "side-l" || name === "low" ? -(f.rot || 0) : f.rot || 0, ...tiltOf[name] || { ry: 0, rx: 0 },
      ix: r1(f.w / 2 - focus[0] * s), iy: r1(f.h / 2 - cy * s), is: s, punchMax: g.punchMax ?? 1.15,
    };
  }

  // ---------- face push (slow push-in per hold, punch-ins as hard cuts) ----------
  const punches = rows.filter(({ row }) => row.type === "punch").map(({ row, ch }) => ({ at: row.at ?? ch.start, until: row.until, zoom: row.zoom ?? 1.2 }));
  const cutsAt = faceLayouts.map((l) => l.at).concat([D]);
  const pushKeys = []; // [{t, v, cut}] piecewise: consecutive keys tween unless the later one is a cut
  for (let k = 0; k < faceLayouts.length; k++) {
    const a = faceLayouts[k].at, b = cutsAt[k + 1];
    const lay = faceLayouts[k].layout;
    const P = punches.filter((p) => p.at >= a && p.at < b);
    const base = (t) => 1 + M.facePush * ((t - a) / Math.max(0.1, b - a));
    pushKeys.push({ t: a, v: 1, cut: true });
    for (const p of P) {
      const z = Math.min(p.zoom, faceGeo[lay].punchMax);
      const pu = Math.min(p.until ?? p.at + 1.6, b);
      if (z <= 1.01) continue;
      pushKeys.push({ t: p.at, v: r3(base(p.at)), cut: false });
      pushKeys.push({ t: p.at, v: r3(z), cut: true });
      pushKeys.push({ t: pu, v: r3(z * 1.02), cut: false });
      if (pu < b - 0.05) pushKeys.push({ t: pu, v: r3(base(pu)), cut: true });
    }
    pushKeys.push({ t: b - 0.001, v: r3(base(b)), cut: false });
  }
  const flashes = punches.map((p) => p.at);

  // ---------- screen keyframes ----------
  const zOf = { back: 12, main: 34, pop: 46, side: 40 };
  const R = rng(7);
  const enterCycle = { main: ["swing", "rise", "flip", "drop", "zoom"], pop: ["pop", "rise", "pop", "drop"] };
  let cyc = { main: 0, pop: 0 };
  const plan = [];
  const html = [];
  for (const s of screens) {
    const row = s.row;
    const lay0 = layoutAt(s.at + 0.01);
    const g0 = G[lay0];
    const slotName = g0.slots[s.slot] ? s.slot : g0.slots.main && s.kind === "main" ? "main" : "pop";
    if (!g0.slots[s.slot]) warnings.push(`${s.id}: layout "${lay0}" has no "${s.slot}" slot — using ${slotName}`);
    // kinetic words and stamps replace the caption, so they take the caption band (never over a screen or the face)
    const kinetic = s.type === "word" || s.type === "stamp";
    const slotRect = kinetic && !row.slot ? L.band : g0.slots[slotName] || g0.slots.pop;
    // media + base rect
    const m = media(row.src);
    let aspect = 1;
    if (s.type === "phone") aspect = 0.49;
    else if (s.type === "window") aspect = m ? m.w / (m.h + (m.w / 840) * 52) : 1.6;
    else if (s.type === "photo") aspect = m ? m.w / m.h : 1.33;
    else if (s.type === "xpost") {
      const mw = 600, mh = m ? Math.min(mw * (m.h / m.w), mw * 1.55) : 0;
      const textH = row.text ? Math.ceil(row.text.length / 34) * 40 + 18 : 0;
      aspect = mw / (110 + textH + mh);
    }
    if (row.aspect) aspect = row.aspect;
    const base = s.kind === "main" ? fit(slotRect, aspect) : { ...slotRect };
    if (s.kind === "pop" && (row.dx || row.dy)) { base.x += row.dx || 0; base.y += row.dy || 0; }
    s.base = base;
    // video window: shows a little before the screen lands, ends after it leaves
    if (m) {
      const exitEnd = Math.min(D, s.until + M.exit.duration + 0.05);
      const start = Math.max(0, s.at - 0.6);
      const ms = Math.max(0, (row.mediaStart ?? 0) - (s.at - start));
      let dur = exitEnd - start;
      if (m.dur && m.video) dur = Math.min(dur, m.dur - ms - 0.05);
      row.media = { ...m, start: r3(start), dur: r3(dur), mediaStart: r3(ms), track: track++ };
      if (m.video && m.dur && m.dur - ms < exitEnd - start) warnings.push(`${s.id}: clip runs out ${r1(exitEnd - start - (m.dur - ms))}s early (mediaStart ${row.mediaStart ?? 0})`);
    }
    if (row.avatar) row.avatarMedia = media(row.avatar)?.url;
    let body = api.components[row.type](row, api.ctx);
    // pop items: estimate the text width and scale the body down to fit its slot (fonts are fixed px)
    if (s.kind === "pop") {
      const em = { word: row.style === "serif" || !row.style ? 0.46 * 128 : 0.74 * 92, stamp: 0.76 * 104, badge: 0.62 * 34, notif: 0 }[s.type];
      const txt = String(row.text || "");
      const estW = s.type === "notif" ? 640 : txt.length * em + (s.type === "badge" ? 110 : s.type === "word" && row.style !== "serif" && row.style ? 60 : s.type === "stamp" ? 90 : 80);
      const rot = s.type === "stamp" ? 1.12 : 1;
      const estH = s.type === "word" ? (row.lead ? 46 : 0) + (row.style === "serif" || !row.style ? 122 + 40 : 104) : s.type === "stamp" ? 150 * rot : s.type === "badge" ? 66 : 150;
      const fitS = Math.min(1, (base.w * 0.94) / (estW * rot), (base.h * 0.98) / estH, s.type === "notif" ? base.w / 640 : 1);
      if (fitS < 0.999) body = `<div class="fs-fit" style="transform:scale(${r3(fitS)})">${body}</div>`;
    }

    // keyframes: state = {t, dur, ease, x, y, s, rx, ry, rz, o, dim, z, w?, h?} relative to `base` (x/y = centre offset)
    const side = center(base).cx < W / 2 ? -1 : 1; // which half of the frame it sits in
    const tilt = row.tilt ?? (s.kind === "main" ? (lay0 === "side-r" ? 14 : lay0 === "side-l" ? -14 : side * 8) : 0);
    const rz0 = row.rz ?? (s.kind === "main" ? r1((R() - 0.5) * 4) : s.type === "stamp" ? -8 : r1((R() - 0.5) * 5));
    const rest = { x: 0, y: 0, s: 1, rx: 0, ry: tilt, rz: rz0, o: 1, dim: 0 };
    let enter = row.enter;
    if (!enter) { enter = enterCycle[s.kind][cyc[s.kind] % enterCycle[s.kind].length]; cyc[s.kind]++; }
    if (s.type === "stamp" && !row.enter) enter = "slam";
    row.enter = enter; // recorded so verify's variety leg can read it
    const from = {
      swing: { x: side * 260, ry: side * -60, s: 0.88, o: 0 },
      rise: { y: 340, rx: -38, s: 0.9, o: 0 },
      drop: { y: -300, rx: 34, s: 0.9, o: 0 },
      flip: { ry: tilt - 100 * side, s: 0.94, o: 0 },
      zoom: { s: 0.3, rz: rz0 - 10, o: 0 },
      slide: { x: side * 620, rz: rz0 + side * 6, o: 1 },
      pop: { s: 0.4, o: 0 },
      slam: { s: 2.6, o: 0 },
    }[enter] || { s: 0.4, o: 0 };
    const enterDur = enter === "slam" ? 0.2 : s.kind === "pop" ? M.pop.duration : M.enter.duration;
    const enterEase = enter === "slam" ? "power4.in" : s.kind === "pop" ? M.pop.ease : M.enter.ease;
    // in the cutout framing, main screens pass BEHIND the speaker (z below the matte, above the stage)
    const zFor = (lay, name) => (G[lay].cutout && name !== "pop" ? 16 : zOf[name] || 30);
    const keys = [{ t: s.at, ...rest, ...from, z: zFor(lay0, slotName), set: true }];
    keys.push({ t: s.at, dur: enterDur, ease: enterEase, ...rest });
    // move to the back slot when the next main screen arrives
    let state = rest, curSlot = slotName;
    const toSlot = (t, lay, name, extra = {}) => {
      const g = G[lay];
      const target = g.slots[name] || g.slots.main || g.slots.pop;
      const tr = name === "main" || s.kind === "pop" ? fit(target, base.w / base.h) : fit(target, base.w / base.h);
      const sc = Math.min(tr.w / base.w, tr.h / base.h);
      const c0 = center(base), c1 = center(tr);
      const sd = c1.cx < W / 2 ? -1 : 1;
      state = { ...state, x: r1(c1.cx - c0.cx), y: r1(c1.cy - c0.cy), s: r3(sc), ry: name === "back" ? sd * 22 : lay === "side-r" ? 14 : lay === "side-l" ? -14 : sd * 8, dim: name === "back" ? 0.5 : 0, ...extra };
      keys.push({ t, dur: M.back.duration, ease: M.back.ease, ...state, z: zFor(lay, name) });
      curSlot = name;
    };
    if (s.backAt !== undefined) toSlot(s.backAt, layoutAt(s.backAt + 0.01), "back");
    // carried across a layout change: follow into the new layout's matching slot
    for (const l of faceLayouts) {
      if (l.at <= s.at + 0.05 || l.at >= s.until - 0.05) continue;
      if (fulls.some((f) => f.s === s && Math.abs(f.at - l.at) < 0.01)) continue; // its own blow-up
      if (fulls.some((f) => f.s === s && Math.abs(f.until - l.at) < 0.01)) continue;
      if (fulls.some((f) => l.at > f.at - 0.01 && l.at < f.until + 0.01)) continue; // someone else's blow-up
      const next = screens.find((o) => o !== s && o.kind === "main" && Math.abs(o.at - l.at) < 0.4);
      if (kinetic) continue; // the band doesn't move with the face
      toSlot(l.at, l.layout, s.kind === "pop" ? "pop" : next ? "back" : curSlot);
    }
    // full-frame moment
    for (const f of fulls.filter((f) => f.s === s)) {
      const FR = L.full;
      // width/height grow from the top-left corner, so the offset is corner to corner
      keys.push({ t: f.at, dur: M.full.duration, ease: M.full.ease, x: r1(FR.x - base.x), y: r1(FR.y - base.y), s: 1, rx: 0, ry: 0, rz: 0, o: 1, dim: 0, w: FR.w, h: FR.h, full: 1, z: 30 });
      if (f.until < s.until - 0.05) keys.push({ t: f.until, dur: M.full.duration, ease: M.full.ease, ...state, w: base.w, h: base.h, full: 0, z: zOf[curSlot] || 30 });
    }
    // exit
    const ex = kinetic ? { s: 0.92, o: 0, dur: 0.15 } : s.kind === "pop" ? { s: 0.6, o: 0, y: state.y - 40 } : { x: state.x + side * 300, ry: side * 70, s: state.s * 0.9, o: 0 };
    if (s.until < D - 0.02) keys.push({ t: s.until, dur: M.exit.duration, ease: M.exit.ease, ...state, ...ex });
    // float (finite yoyo, seeded)
    const per = M.float.period[0] + R() * (M.float.period[1] - M.float.period[0]);
    const life = Math.min(D, s.until + 0.5) - s.at;
    const fl = { start: r3(s.at), per: r3(per), n: Math.max(1, Math.ceil(life / per)), y: r1((s.kind === "pop" ? 0.6 : 1) * M.float.amp * (R() > 0.5 ? 1 : -1)), rz: r1(M.float.rot * (R() > 0.5 ? 1 : -1)), ry: r1(M.float.tilt * (R() > 0.5 ? 1 : -1)) };
    plan.push({ id: s.id, type: s.type, base: { x: r1(base.x), y: r1(base.y), w: r1(base.w), h: r1(base.h) }, keys: keys.map((k) => ({ ...k, t: r3(k.t) })), float: fl, sheen: MAIN.has(s.type) ? r3(s.at + 0.12) : null, shake: s.type === "stamp" ? r3(s.at + 0.2) : null });
    html.push(`<div class="scr ${s.kind} t-${s.type}" id="scr-${s.id}" style="left:${r1(base.x)}px;top:${r1(base.y)}px;width:${r1(base.w)}px;height:${r1(base.h)}px;opacity:0"><div class="flt" id="flt-${s.id}"><div class="fs-body">${body}<i class="fs-dim"></i></div></div></div>`);
  }

  // ---------- face nudges: the card leans away as a main screen lands (not on layout moves) ----------
  const nudges = screens.filter((x) => x.kind === "main" && !faceLayouts.some((l) => Math.abs(l.at - x.at) < 0.35) && !["mini", "cutout"].includes(layoutAt(x.at + 0.01)))
    .map((x) => { const dir = center(x.base).cx < W / 2 ? 1 : -1; return { t: r3(x.at), dir, ry: faceGeo[layoutAt(x.at + 0.01)].ry + dir * 7 }; });

  // ---------- cutout framing: the matted speaker (prepare.mjs) replaces the card; screens pass behind ----------
  const cutFile = path.join(dir, "media", "subject", "cutout.json");
  const cutSegs = fs.existsSync(cutFile) ? JSON.parse(fs.readFileSync(cutFile, "utf8")) : [];
  const cutWins = faceLayouts.map((l, k) => ({ at: l.at, until: faceLayouts[k + 1]?.at ?? D, layout: l.layout })).filter((w) => G[w.layout].cutout).map((w) => ({ ...w, nextO: faceLayouts.find((l) => l.at >= w.until - 1e-3) ? faceGeo[faceLayouts.find((l) => l.at >= w.until - 1e-3).layout].o : 1 }));
  if (cutWins.length && !cutSegs.length) warnings.push("cutout chapters but no matte — prepare.mjs did not run");
  fs.mkdirSync(path.join(out, "assets", "subject"), { recursive: true });
  const cutVideos = cutSegs.map((sg, k) => {
    fs.copyFileSync(path.join(dir, "media", "subject", sg.file), path.join(out, "assets", "subject", sg.file));
    return `<video id="cutv-${k}" src="assets/subject/${sg.file}" data-start="${sg.start}" data-duration="${sg.duration}" data-track-index="${track++}" muted playsinline></video>`;
  }).join("");
  const cg = G.cutout?.face;

  // ---------- camera (world drift between chapter keys; rests hold still) ----------
  const C = M.camera;
  const camR = rng(11);
  const camKeys = [];
  const camTimes = [0, ...chapters.map((c) => c.start), ...chapters.map((c) => c.end), D].filter((t, i, a) => t <= D && a.indexOf(t) === i).sort((a, b) => a - b);
  for (const t of camTimes) {
    const ch = chapters.find((c) => t >= c.start && t < c.end);
    camKeys.push({ t: r3(t), rx: r1((camR() - 0.5) * 2 * C.rotX), ry: r1((camR() - 0.5) * 2 * C.rotY), x: r1((camR() - 0.5) * 2 * C.move), y: r1((camR() - 0.5) * 2 * C.move), s: r3(1 + camR() * C.push), rest: !!ch?.rest });
  }

  // ---------- captions (own band under everything, never on the face or a screen) ----------
  // A kinetic word or stamp REPLACES the caption for its beat (creator rule 2026-10-18: never the same words twice
  // on screen). Chunks are split at those windows' edges and the ones inside are dropped.
  const kin = screens.filter((x) => x.type === "word" || x.type === "stamp").map((x) => [x.at - 0.12, x.until + 0.15]);
  const segOf = (t) => { const k = kin.findIndex(([a, b]) => t >= a && t < b); return k >= 0 ? `k${k}` : `g${kin.filter(([a]) => a <= t).length}`; };
  const allChunks = chunkCaptions(words, { maxWords: pack.pacing.captionMaxWords, maxSec: pack.pacing.captionMaxSeconds, glueShort: true, layoutAt: segOf });
  const chunks = allChunks.filter((c) => !segOf(c[0].start).startsWith("k"));
  const caps = captionsHtml(chunks, api, { tail: 0.3, cuts: kin.map(([a]) => a) }).replace(/(<div class="cap[^"]*"[^>]*>)([\s\S]*?)(<\/div>)/g, "$1<span>$2</span>$3");
  const capTop = G.face.capTop;

  // ---------- page ----------
  const tokens = Object.entries(pack.theme).map(([k, v]) => `--${k}:${v};`).join("");
  const g0 = faceGeo[faceLayouts[0].layout];
  const css = `${api.fontFaces}
${packFontFaces(api)}
:root{${tokens}}
body{margin:0;background:${pack.theme.bg};}
.cap{top:${capTop}px;}
#face{left:${g0.left}px;top:${g0.top}px;width:${g0.width}px;height:${g0.height}px;}
#facePush{transform-origin:${focus[0]}px ${focus[1]}px;}`;
  const sfx = api.sfxHtml;
  const htmlPage = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}" />
<title>${esc(sb.title || api.slug)}</title>
<script src="assets/gsap.min.js"></script>
<style>
${css}
${api.readPackFile("styles.css")}
</style>
</head>
<body>
<div id="root" data-composition-id="reel" data-start="0" data-width="${W}" data-height="${H}" data-duration="${D}" data-fps="${pack.canvas.fps}">
<div id="bg"><i id="spot"></i><i id="glow"></i><i id="dots"></i></div>
<div id="world">
<div id="face"><div id="faceInner"><div id="facePush"><video id="aroll" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="0" muted playsinline></video></div></div><i class="face-rim"></i><i id="faceBezel"><b></b></i><i class="fs-sheen" id="faceSheen"></i></div>
${cg ? `<div id="cutWrap" style="left:${cg.x}px;top:${cg.y}px;width:${cg.w}px;height:${cg.h}px;opacity:0"><div id="cutPush" style="transform-origin:50% ${r1((focus[1] - (G.cutout.crop.fy - cg.h / 2 / G.cutout.crop.s)) * G.cutout.crop.s)}px">${cutVideos}</div></div>` : ""}
${html.join("\n")}
</div>
<i id="flash"></i>
<audio id="voice" src="assets/cut.mp4" data-start="0" data-duration="${D}" data-track-index="1"></audio>
${sfx}
<div id="caps">
${caps}
</div>
</div>
<script>window.REEL=${JSON.stringify({ duration: D, motion: M, perspective: M.perspective, face: { layouts: faceLayouts, geo: faceGeo }, push: pushKeys, flashes, nudges, cutWins, screens: plan, cam: camKeys, W, H })};</script>
<script>
${api.readPackFile("runtime.js")}
</script>
</body>
</html>
`;
  return htmlPage;
}
