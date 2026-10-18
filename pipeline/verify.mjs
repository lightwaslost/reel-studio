// Acceptance oracle for a rendered talking-head reel: the measured checks that catch a slideshow, a reel that
// never rests, beats that replace each other, repeated moves, bad levels, strobing moves and broken scenes —
// before a human has to watch it.
//
//   node pipeline/verify.mjs <slug> [--json-only]
//   node pipeline/verify.mjs --safe-packs        (the `safe` leg over every pack in packs/)
//
// Reads projects/<slug>/{storyboard.json, audio.json, out/final.mp4} and the pack's layout geometry.
// Writes projects/<slug>/review/verify.json and prints one line per leg: PASS / WARN / FAIL.
//
// Legs (ideas from onetake's oracle, re-implemented for talking-head reels):
//   rhythm    beat lengths (chapters and the face-only gaps between them) vary: CV ≥ 0.25 passes, < 0.2 fails;
//             a run of ≥ 4 beats all within ±15 % of their mean is a metronome (warn).
//   rest      graphics rest: face-only layout time ≥ 10 % with one stretch ≥ 1.5 s, and the graphics zone is
//             measurably still sometimes (stillness ≥ 0.05 at 12 fps) — warn only.
//   variety   the same entrance move on two consecutive beats (rows' enter / move fields) — warn.
//   carry     chapter boundaries: carried (a declared `carry`), anchored (the layout changes, so the face is what
//             survives), bare (graphics replaced by graphics). score = (carried + anchored/2) / considered;
//             < 0.5 warns (packs are only starting to declare carries).
//   audio     integrated −14 ±1 LUFS, true peak ≤ −1 dBTP, no clipping; SFX vs music bed level in each SFX
//             window (before ducking) — SFX more than 6 dB under the bed in over half the events warns.
//   speed     peak on-screen travel of graphics (block matching on the most active frames): > 80 px/frame at
//             30 fps strobes without motion blur (warn; render has no shutter yet — see pipeline/shutter.mjs).
//   scenes    no magenta (MG scene error) frame in the final.
//   safe      the pack's layout geometry (zones, caption bands as built from styles.css, face prints) sits inside
//             the platform safe box x 60–940, y 220–1480 (lib/safe-area.mjs) and no caption overlaps the face or a
//             zone — FAIL otherwise. `node pipeline/verify.mjs --safe-packs` runs this leg over every pack.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decodeFrames, energySeries, rhythmStats } from "./analyze-ref.mjs";
import { layoutTimeline } from "./lib/compose-kit.mjs";
import { magentaShare } from "./lib/mg-gate.mjs";
import { checkPack, fmtRect } from "./lib/safe-area.mjs";
import { ffprobeJson, loadPack, PACKS, parseArgs, projectDir, readJson, writeJson } from "./lib/util.mjs";

const r2 = (x) => Math.round(x * 100) / 100;

// ---------- pure scoring (unit-tested) ----------

// Beats: each chapter, plus each face-only gap ≥ 0.3 s between chapters (and before the first / after the last).
export function beatsOf(chapters, D) {
  const ch = [...chapters].sort((a, b) => a.start - b.start);
  const beats = [];
  let t = 0;
  for (const c of ch) {
    if (c.start - t >= 0.3) beats.push({ kind: "face", start: t, end: c.start });
    beats.push({ kind: "chapter", id: c.id, start: c.start, end: c.end });
    t = Math.max(t, c.end);
  }
  if (D - t >= 0.3) beats.push({ kind: "face", start: t, end: D });
  return beats.map((b) => ({ ...b, dur: r2(b.end - b.start) }));
}

export function cv(xs) {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
  return m ? sd / m : 0;
}

// Runs of ≥ minRun consecutive durations all within ±tol of the run's mean → [{from, to, mean}] (indices).
export function metronomeRuns(durs, { minRun = 4, tol = 0.15 } = {}) {
  const runs = [];
  let i = 0;
  while (i < durs.length) {
    let j = i + 1;
    while (j < durs.length) {
      const seg = durs.slice(i, j + 1);
      const m = seg.reduce((a, b) => a + b, 0) / seg.length;
      if (seg.every((x) => Math.abs(x - m) <= tol * m)) j++;
      else break;
    }
    if (j - i >= minRun) {
      const seg = durs.slice(i, j);
      runs.push({ from: i, to: j - 1, mean: r2(seg.reduce((a, b) => a + b, 0) / seg.length) });
      i = j;
    } else i++;
  }
  return runs;
}

// Chapter boundaries → carried / anchored / bare. layoutAt(t) gives the layout name; a boundary where the layout
// differs on either side (or a face gap sits between) is anchored by the face. The last `endExempt` s are exempt.
export function carryScore(chapters, layoutAt, D, { endExempt = 1.2 } = {}) {
  const ch = [...chapters].sort((a, b) => a.start - b.start);
  const out = [];
  for (let k = 1; k < ch.length; k++) {
    const a = ch[k - 1], b = ch[k];
    const t = b.start;
    if (t > D - endExempt) continue;
    let kind;
    // `carry` on a chapter (or one of its rows) names what carries INTO it from the previous chapter;
    // `carryOut` on the earlier chapter says the same from the other side.
    if (b.carry || a.carryOut || (b.rows || []).some((r) => r.carry)) kind = "carried";
    else if (b.start - a.end >= 0.3 || layoutAt(t - 0.05) !== layoutAt(t + 0.05)) kind = "anchored";
    else kind = "bare";
    out.push({ at: r2(t), from: a.id, to: b.id, kind });
  }
  const n = out.length;
  const c = out.filter((x) => x.kind === "carried").length;
  const an = out.filter((x) => x.kind === "anchored").length;
  return { boundaries: out, carried: c, anchored: an, bare: n - c - an, score: n ? r2((c + an / 2) / n) : 1 };
}

// Entrance moves of consecutive beats: rows' enter / move / entrance (first row of each chapter, then items).
export function varietyRepeats(chapters) {
  const seq = [];
  for (const c of [...chapters].sort((a, b) => a.start - b.start))
    for (const r of c.rows || []) {
      const m = r.enter || r.move || r.entrance;
      if (m) seq.push({ at: r.at ?? c.start, chapter: c.id, move: m });
    }
  const rep = [];
  for (let i = 1; i < seq.length; i++) if (seq[i].move === seq[i - 1].move) rep.push({ at: r2(seq[i].at), move: seq[i].move, chapters: [seq[i - 1].chapter, seq[i].chapter] });
  return { moves: seq.length, repeats: rep };
}

// Block matching between two gray frames (w × h) → median displacement (px, at this scale) over blocks that
// (1) changed, (2) have texture, (3) found a match far better than "no move" and (4) unambiguous: the best match
// outside ±2 px of it is ≥ 1.3× worse — a repeating texture (graph paper, pixel grids) matches at its period and
// is rejected. Needs ≥ 4 such blocks, else null (nothing measurably travelled: things appeared, vanished or boiled).
export function blockSpeed(a, b, w, h, { block = 8, search = 12, minDiff = 12 } = {}) {
  const ds = [];
  const n = block * block;
  for (let by = search; by + block <= h - search; by += block)
    for (let bx = search; bx + block <= w - search; bx += block) {
      let sad0 = 0, mean = 0, varA = 0;
      for (let y = 0; y < block; y++) for (let x = 0; x < block; x++) { const i = (by + y) * w + bx + x; sad0 += Math.abs(b[i] - a[i]); mean += b[i]; }
      if (sad0 / n < minDiff) continue;
      mean /= n;
      for (let y = 0; y < block; y++) for (let x = 0; x < block; x++) varA += (b[(by + y) * w + bx + x] - mean) ** 2;
      if (varA / n < 60) continue; // flat block: any shift matches
      const sads = [];
      let best = Infinity, bdx = 0, bdy = 0;
      for (let dy = -search; dy <= search; dy++)
        for (let dx = -search; dx <= search; dx++) {
          let sad = 0;
          for (let y = 0; y < block; y++) for (let x = 0; x < block; x++) sad += Math.abs(b[(by + y) * w + bx + x] - a[(by + y + dy) * w + bx + x + dx]);
          sads.push([sad, dx, dy]);
          if (sad < best) { best = sad; bdx = dx; bdy = dy; }
        }
      if (best >= 0.35 * sad0) continue;
      let second = Infinity;
      for (const [sad, dx, dy] of sads) if ((Math.abs(dx - bdx) > 2 || Math.abs(dy - bdy) > 2) && sad < second) second = sad;
      if (second < 1.3 * Math.max(best, n)) continue;
      ds.push(Math.hypot(bdx, bdy));
    }
  if (ds.length < 4) return null;
  ds.sort((x, y) => x - y);
  const med = ds[Math.floor(ds.length / 2)];
  // Travel is coherent: at least 40 % of the matched blocks agree with the median within 3 px.
  if (ds.filter((d) => Math.abs(d - med) <= 3).length < 0.4 * ds.length) return null;
  return med;
}

export function leg(name, state, detail, data = {}) {
  return { name, state, detail, ...data };
}

// ---------- measurements ----------

async function loudness(video) {
  const { spawnSync } = await import("node:child_process");
  const p = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", video, "-vn", "-af", "ebur128=peak=true:framelog=quiet,astats=measure_overall=Peak_level+Number_of_samples:measure_perchannel=none", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 26 });
  const e = p.stderr;
  const num = (re) => { const m = e.match(re); return m ? Number(m[1]) : null; };
  const integrated = num(/Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/);
  const truePeak = num(/True peak:\s+Peak:\s+(-?[\d.]+) dBFS/);
  const peak = num(/Peak level dB:\s+(-?[\d.inf]+)/);
  return { integrated, truePeak, samplePeak: peak };
}

// Mono float32 PCM at 16 kHz of a file (or a window of it).
async function pcm(file, { start = null, duration = null, rate = 16000 } = {}) {
  const { spawnSync } = await import("node:child_process");
  const p = spawnSync("ffmpeg", ["-v", "error", ...(start != null ? ["-ss", String(start)] : []), "-i", file, ...(duration != null ? ["-t", String(duration)] : []), "-ac", "1", "-ar", String(rate), "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  const b = p.stdout;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
}
const rmsDb = (x, a = 0, b = x.length) => {
  let s = 0;
  for (let i = a; i < b; i++) s += x[i] * x[i];
  const r = Math.sqrt(s / Math.max(1, b - a));
  return r > 0 ? 20 * Math.log10(r) : -120;
};

async function quietShare(video) {
  const x = await pcm(video, { rate: 8000 });
  const win = 800; // 100 ms
  let q = 0, n = 0;
  for (let i = 0; i + win <= x.length; i += win, n++) if (rmsDb(x, i, i + win) < -45) q++;
  return n ? r2(q / n) : 0;
}

async function sfxVsBed(dir, audio) {
  if (!audio?.music?.path || !audio.sfx?.length) return null;
  const bedFile = path.resolve(dir, audio.music.path);
  if (!fs.existsSync(bedFile)) return null;
  const bed = await pcm(bedFile);
  const cache = new Map();
  const rows = [];
  for (const s of audio.sfx) {
    const f = path.resolve(dir, s.path);
    if (!fs.existsSync(f)) continue;
    if (!cache.has(f)) cache.set(f, await pcm(f));
    const x = cache.get(f);
    const dur = Math.min(s.duration || x.length / 16000, 0.6);
    const n = Math.max(1, Math.floor(dur * 16000));
    const sfxDb = rmsDb(x, 0, Math.min(n, x.length)) + (s.gainDb ?? -12);
    const a = Math.floor(s.at * 16000);
    const bedDb = rmsDb(bed, a, Math.min(bed.length, a + n)) + (audio.music.gainDb ?? 0);
    rows.push({ at: s.at, key: s.key, sfxDb: r2(sfxDb), bedDb: r2(bedDb), margin: r2(sfxDb - bedDb) });
  }
  const margins = rows.map((r) => r.margin).sort((a, b) => a - b);
  return { events: rows.length, medianMargin: margins.length ? margins[Math.floor(margins.length / 2)] : null, under6: rows.filter((r) => r.margin < -6).length, worst: rows.sort((a, b) => a.margin - b.margin).slice(0, 5) };
}

// Peak graphics speed: block-match the most active frames (by 30 fps energy) in the graphics zone at 1/4 scale.
// Only frames inside graphics windows, ≥ 3 frames from a layout switch, and not a cut (a scene change is not travel).
async function graphicsSpeed(video, crop, windows, { scale = 6, search = 18, maxFrames = 120 } = {}) {
  const [cw] = crop.split(":").map(Number);
  const width = Math.round(cw / scale / 2) * 2;
  const d = await energySeries(video, { fps: 30, width: 160, crop });
  const inside = (i) => windows.some((w) => i / 30 >= w.start + 0.1 && i / 30 < w.end - 0.1);
  const isCut = (i) => d[i] > 18 && d[i] >= 2.5 * Math.max(d[i - 1] ?? 0, d[i + 1] ?? 0, 1);
  const idx = d.map((v, i) => [v, i]).filter(([v, i]) => v > 4 && inside(i) && !isCut(i)).sort((a, b) => b[0] - a[0]).slice(0, maxFrames).map(([, i]) => i).sort((a, b) => a - b);
  const want = new Set(idx.flatMap((i) => [i - 1, i]));
  const frames = new Map();
  const dims = await decodeFrames(video, { fps: 30, width, crop, onFrame: (f, k) => { if (want.has(k)) frames.set(k, f); } });
  const scaleFull = cw / dims.w;
  let peak = 0, peakAt = 0, over = 0;
  for (const i of idx) {
    const a = frames.get(i - 1), b = frames.get(i);
    if (!a || !b) continue;
    const s = blockSpeed(a, b, dims.w, dims.h, { search });
    if (s == null) continue;
    const px = s * scaleFull;
    if (px > 80) over++;
    if (px > peak) { peak = px; peakAt = i / 30; }
  }
  // Reach of the search: anything at the edge may be faster than measured.
  const reach = Math.round(search * scaleFull);
  return { peakPxPerFrame: Math.round(peak), peakAt: r2(peakAt), framesOver80: over, sampled: idx.length, reach, saturated: peak >= reach * 0.95 };
}

async function magentaFrames(video) {
  const bad = [];
  await decodeFrames(video, { fps: 2, width: 270, gray: false, onFrame: (f, k) => { const s = magentaShare(f); if (s > 0.005) bad.push({ at: k / 2, share: r2(s * 100) }); } });
  return bad;
}

// ---------- main ----------
export async function verify(slug) {
  const dir = projectDir(slug);
  const sb = readJson(path.join(dir, "storyboard.json"));
  const state = fs.existsSync(path.join(dir, "state.json")) ? readJson(path.join(dir, "state.json")) : {};
  const pack = loadPack(sb.pack || state.pack);
  const final = path.join(dir, "out", "final.mp4");
  if (!fs.existsSync(final)) throw new Error(`no ${final} — render first`);
  const D = Number(ffprobeJson(final).format.duration);
  const audio = fs.existsSync(path.join(dir, "audio.json")) ? readJson(path.join(dir, "audio.json")) : null;
  const legs = [];

  // rhythm
  const beats = beatsOf(sb.chapters, D);
  const durs = beats.map((b) => b.dur);
  const c = r2(cv(durs));
  const metro = metronomeRuns(durs);
  legs.push(leg("rhythm", c < 0.2 ? "FAIL" : c < 0.25 || metro.length ? "WARN" : "PASS", `${beats.length} beats ${Math.min(...durs)}–${Math.max(...durs)} s, CV ${c}${metro.length ? `; metronome runs at ${metro.map((m) => `${beats[m.from].start.toFixed(1)}s (${m.to - m.from + 1}×~${m.mean}s)`).join(", ")}` : ""}`, { cv: c, metronome: metro }));

  // rest: face-only layout time + measured stillness of the graphics zone
  const { layouts, layoutAt } = layoutTimeline({ sb, D }, pack.layoutDefaults);
  const segs = layouts.map((l, k) => ({ layout: l.layout, start: l.at, end: layouts[k + 1]?.at ?? D }));
  const faceSegs = segs.filter((s) => s.layout === "face");
  const faceShare = r2(faceSegs.reduce((a, s) => a + s.end - s.start, 0) / D);
  const longestFace = r2(Math.max(0, ...faceSegs.map((s) => s.end - s.start)));
  const zone = pack.layout?.layouts?.split?.zone || { x: 60, y: 150, w: 960, h: 830 };
  const crop = `${zone.w}:${zone.h}:${zone.x}:${zone.y}`;
  const graphicsWindows = segs.filter((s) => s.layout !== "face");
  let zoneStill = null;
  if (graphicsWindows.length) {
    const d = await energySeries(final, { fps: 12, crop });
    const inG = d.filter((_, i) => graphicsWindows.some((s) => i / 12 >= s.start && i / 12 < s.end));
    zoneStill = rhythmStats(inG, 12).stillRatio;
  }
  const restOk = faceShare >= 0.1 && longestFace >= 1.5 && (zoneStill == null || zoneStill >= 0.05);
  legs.push(leg("rest", restOk ? "PASS" : "WARN", `face-only ${Math.round(faceShare * 100)}% (longest ${longestFace}s); graphics zone still ${zoneStill ?? "—"} of the time`, { faceShare, longestFace, zoneStill }));

  // variety
  const v = varietyRepeats(sb.chapters);
  legs.push(leg("variety", v.moves === 0 ? "WARN" : v.repeats.length ? "WARN" : "PASS", v.moves === 0 ? "no enter / move fields on rows — can't check" : `${v.moves} entrances, ${v.repeats.length} repeated back-to-back${v.repeats.length ? `: ${v.repeats.slice(0, 6).map((r) => `${r.move}@${r.at}s`).join(", ")}` : ""}`, v));

  // carry
  const cs = carryScore(sb.chapters, layoutAt, D);
  const bare = cs.boundaries.filter((b) => b.kind === "bare");
  legs.push(leg("carry", cs.score < 0.5 ? "WARN" : "PASS", `score ${cs.score} (${cs.carried} carried · ${cs.anchored} anchored by the face · ${cs.bare} bare)${bare.length ? `; bare at ${bare.slice(0, 8).map((b) => `${b.at}s ${b.from}→${b.to}`).join(", ")}` : ""}`, cs));

  // audio
  const L = await loudness(final);
  const quiet = await quietShare(final);
  const sb2 = await sfxVsBed(dir, audio);
  const aBad = L.integrated == null || Math.abs(L.integrated + 14) > 1 || L.truePeak > -1 || (L.samplePeak != null && L.samplePeak >= -0.1);
  const sfxWeak = sb2 && sb2.under6 > sb2.events / 2;
  legs.push(leg("audio", aBad ? "FAIL" : sfxWeak ? "WARN" : "PASS", `${L.integrated} LUFS, true peak ${L.truePeak} dBTP, quiet ${Math.round(quiet * 100)}%${sb2 ? `; SFX vs bed median ${sb2.medianMargin >= 0 ? "+" : ""}${sb2.medianMargin} dB, ${sb2.under6}/${sb2.events} SFX > 6 dB under the bed (before ducking)` : ""}`, { ...L, quiet, sfx: sb2 }));

  // speed
  const sp = await graphicsSpeed(final, crop, graphicsWindows);
  // Approximate (block matching): warn only when several frames agree, and look at the frames it names.
  legs.push(leg("speed", sp.framesOver80 >= 3 ? "WARN" : "PASS", `peak graphics travel ~${sp.peakPxPerFrame}${sp.saturated ? "+" : ""} px/frame @${sp.peakAt}s (search reach ${sp.reach}), ${sp.framesOver80} of ${sp.sampled} active frames over 80 (no shutter blur in render)`, sp));

  // scenes
  const mag = await magentaFrames(final);
  legs.push(leg("scenes", mag.length ? "FAIL" : "PASS", mag.length ? `magenta (MG scene error) at ${mag.slice(0, 8).map((m) => `${m.at}s`).join(", ")}` : "no magenta frames", { magenta: mag }));

  // safe: platform UI covers the edges (creator rule 2026-10-18)
  const sf = checkPack(path.join(PACKS, sb.pack || state.pack));
  legs.push(leg("safe", sf.violations.length ? "FAIL" : "PASS", sf.violations.length ? sf.violations.slice(0, 6).map((v) => `${v.layout} ${v.kind} ${fmtRect(v.rect)}: ${v.why}`).join("; ") : `${sf.rects.length} zones / caption bands / face prints inside x 60–940, y 220–1480, captions clear`, { violations: sf.violations }));

  const verdict = legs.some((l) => l.state === "FAIL") ? "FAIL" : legs.some((l) => l.state === "WARN") ? "WARN" : "PASS";
  const report = { slug, pack: sb.pack || state.pack, duration: r2(D), verdict, legs, at: new Date().toISOString() };
  writeJson(path.join(dir, "review", "verify.json"), report);
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs();
  const slug = args._[0];
  if (args["safe-packs"]) {
    let bad = 0;
    for (const p of fs.readdirSync(PACKS).filter((d) => fs.existsSync(path.join(PACKS, d, "pack.json"))).sort()) {
      const r = checkPack(path.join(PACKS, p));
      if (r.violations.length) bad++;
      console.log(`${r.violations.length ? "FAIL" : "PASS"}  ${p}${r.violations.length ? ` (${r.violations.length})` : ""}`);
      for (const v of r.violations) console.log(`      ${v.layout} ${v.kind} ${fmtRect(v.rect)}: ${v.why}${v.approx ? " (caption x not found in styles.css: full width assumed)" : ""}`);
    }
    process.exit(bad ? 1 : 0);
  }
  if (!slug) {
    console.log("usage: node pipeline/verify.mjs <slug>   |   node pipeline/verify.mjs --safe-packs");
    process.exit(1);
  }
  const rep = await verify(slug);
  if (!args["json-only"]) {
    console.log(`verify ${slug} (${rep.pack}, ${rep.duration}s)`);
    for (const l of rep.legs) console.log(`  ${l.state.padEnd(4)}  ${l.name.padEnd(8)} ${l.detail}`);
    console.log(`  → ${rep.verdict}   (projects/${slug}/review/verify.json)`);
  }
}
