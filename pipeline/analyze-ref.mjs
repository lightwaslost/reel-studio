// Read a reference (or our own render) in numbers before designing from it: where it moves and where it rests,
// how it moves (stepped stop-motion vs smooth), its palette, and contact sheets to look at.
//
//   node pipeline/analyze-ref.mjs <video> [--out dir] [--crop w:h:x:y] [--no-sheets]
//
// Writes into --out (default <video dir>/<name>.ana/):
//   energy.txt    one character per 1/12 s (" .:-=+*#%@", still → hard cut), rows of 4 s
//   summary.json  duration, fps, stillness / low ratios, cuts, bursts, longest rest, cadence, palette
//   sheet_NN.jpg  contact sheets at 4 fps, 24 frames each (6 × 4)
//
// Energy = mean absolute luma difference between consecutive frames, 320 px wide, 0–255. Thresholds:
// still < 0.5, low < 2, a big change > 8, a cut > 18; a burst is ≥ 3 big changes inside 1.5 s.
// Cadence measures the rate at which the picture actually changes while something is moving: a 12 fps
// stop-motion clip in a 30 fps file changes ~12 times a second, a smooth render ~30. --crop restricts the
// analysis to a region (e.g. a talking-head reel's graphics zone, so the always-moving face doesn't count).
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ffprobeJson, parseArgs, run, writeJson } from "./lib/util.mjs";

export const CHARS = " .:-=+*#%@";
export const T = { still: 0.5, low: 2, big: 8, cut: 18, burstWindow: 1.5, burstCount: 3 };

// Decode a video to raw frames through ffmpeg; calls onFrame(Uint8Array) per frame. Returns a promise.
export function decodeFrames(video, { fps = null, width = 320, crop = null, gray = true, start = null, duration = null, onFrame }) {
  const probe = ffprobeJson(video).streams.find((s) => s.codec_type === "video");
  const [cw, ch] = crop ? crop.split(":").slice(0, 2).map(Number) : [probe.width, probe.height];
  const w = Math.min(width, cw) & ~1;
  const h = Math.max(2, Math.round((ch * w) / cw / 2) * 2);
  const vf = [crop ? `crop=${crop}` : null, fps ? `fps=${fps}` : null, `scale=${w}:${h}`, `format=${gray ? "gray" : "rgb24"}`].filter(Boolean).join(",");
  const args = ["-v", "error", ...(start != null ? ["-ss", String(start)] : []), "-i", video, ...(duration != null ? ["-t", String(duration)] : []), "-vf", vf, "-f", "rawvideo", "-"];
  const size = w * h * (gray ? 1 : 3);
  return new Promise((resolve, reject) => {
    const p = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let buf = Buffer.alloc(0);
    let err = "";
    let n = 0;
    p.stdout.on("data", (d) => {
      buf = buf.length ? Buffer.concat([buf, d]) : d;
      while (buf.length >= size) {
        onFrame(new Uint8Array(buf.subarray(0, size)), n++);
        buf = buf.subarray(size);
      }
    });
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => (code === 0 ? resolve({ frames: n, w, h }) : reject(new Error(`ffmpeg ${code}: ${err.slice(-400)}`))));
  });
}

// Mean absolute difference between consecutive frames → array (first = 0).
export async function energySeries(video, { fps = 12, width = 320, crop = null, start, duration } = {}) {
  let prev = null;
  const d = [];
  await decodeFrames(video, {
    fps, width, crop, start, duration,
    onFrame: (f) => {
      if (!prev) d.push(0);
      else {
        let s = 0;
        for (let i = 0; i < f.length; i++) s += Math.abs(f[i] - prev[i]);
        d.push(s / f.length);
      }
      prev = f;
    },
  });
  return d;
}

export function energyMap(d, fps = 12, rowSeconds = 4) {
  const per = fps * rowSeconds;
  const lines = [];
  for (let r = 0; r < d.length; r += per) {
    const row = d.slice(r, r + per).map((v) => CHARS[Math.min(9, Math.floor(v / 3))]).join("");
    lines.push(`${(r / fps).toFixed(1).padStart(6)}s |${row.padEnd(per)}|`);
  }
  return lines.join("\n");
}

// Rhythm numbers from an energy series sampled at `fps`.
export function rhythmStats(d, fps = 12) {
  const n = d.length || 1;
  const r2 = (x) => Math.round(x * 100) / 100;
  // A cut is an isolated spike: over the cut threshold and ≥ 2.5× the median of its ±3 neighbours (a fast
  // move is high for several frames running and is not a cut). Spikes within 0.25 s merge into one.
  const cuts = [];
  for (let i = 1; i < d.length; i++) {
    if (d[i] <= T.cut) continue;
    const nb = [];
    for (let j = Math.max(1, i - 3); j <= Math.min(d.length - 1, i + 3); j++) if (j !== i) nb.push(d[j]);
    nb.sort((a, b) => a - b);
    const med = nb.length ? nb[Math.floor(nb.length / 2)] : 0;
    if (d[i] < 2.5 * med) continue;
    if (cuts.length && i / fps - cuts[cuts.length - 1] < 0.25) continue;
    cuts.push(r2(i / fps));
  }
  const big = [];
  for (let i = 1; i < d.length; i++) if (d[i] > T.big) big.push(i);
  const bursts = [];
  const win = Math.round(T.burstWindow * fps);
  for (const i of big) {
    const inWin = big.filter((j) => j >= i && j < i + win);
    if (inWin.length >= T.burstCount && (!bursts.length || i / fps > bursts[bursts.length - 1][1])) bursts.push([r2(i / fps), r2(inWin[inWin.length - 1] / fps)]);
  }
  let best = 0, bestAt = 0, cur = 0;
  for (let i = 0; i < d.length; i++) {
    cur = d[i] < T.low ? cur + 1 : 0;
    if (cur > best) { best = cur; bestAt = i - cur + 1; }
  }
  return {
    stillRatio: r2(d.filter((v) => v < T.still).length / n),
    lowRatio: r2(d.filter((v) => v < T.low).length / n),
    cuts,
    bursts,
    longestRest: { at: r2(bestAt / fps), seconds: r2(best / fps) },
    meanEnergy: r2(d.reduce((a, b) => a + b, 0) / n),
  };
}

// How often the picture changes while it is moving. d = per-frame energy at the file's own rate.
// A frame is "moving context" when anything within ±3 frames changed by more than `active`; inside it a frame
// that barely differs from the previous (< `held`) is a held (repeated) frame. changesPerSecond = fps × share of
// changed frames. Stepped animation shows up as ~12 (or 8, 6) changes/s in a 24–30 fps file.
export function cadence(d, fps, { active = 1.0, held = 0.12 } = {}) {
  let ctx = 0, changed = 0;
  for (let i = 1; i < d.length; i++) {
    let near = 0;
    for (let j = Math.max(1, i - 3); j <= Math.min(d.length - 1, i + 3); j++) near = Math.max(near, d[j]);
    if (near < active) continue;
    ctx++;
    if (d[i] >= held) changed++;
  }
  if (ctx < fps) return { changesPerSecond: null, kind: "still", movingSeconds: Math.round((ctx / fps) * 10) / 10 };
  const cps = Math.round(fps * (changed / ctx) * 10) / 10;
  // Named by the effective rate, whatever the file's rate: a 12 fps file and a 30 fps file on twos both read ~12.
  const kind = cps >= 20 ? "smooth (~24–30 fps)" : cps >= 13 ? "mixed (smooth and stepped)" : cps >= 9 ? "stepped ~12 fps (on twos)" : cps >= 5.5 ? "stepped ~8 fps (on threes)" : "stepped ≤ 6 fps";
  return { changesPerSecond: cps, fileFps: Math.round(fps * 100) / 100, kind, movingSeconds: Math.round((ctx / fps) * 10) / 10 };
}

// Deterministic k-means over RGB pixels → [{hex, share}], largest first.
export function kmeansPalette(pixels, k = 6, iters = 12) {
  const n = pixels.length / 3;
  if (!n) return [];
  const pick = (i) => [pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]];
  // k-means++ seeding with a fixed LCG so the palette is reproducible.
  let seed = 12345;
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const cents = [pick(Math.floor(rand() * n))];
  const dist2 = (p, c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
  const step = Math.max(1, Math.floor(n / 4000));
  while (cents.length < k) {
    let total = 0;
    const ds = [];
    for (let i = 0; i < n; i += step) {
      const p = pick(i);
      const m = Math.min(...cents.map((c) => dist2(p, c)));
      ds.push([i, m]);
      total += m;
    }
    let r = rand() * total;
    let chosen = ds[ds.length - 1][0];
    for (const [i, m] of ds) if ((r -= m) <= 0) { chosen = i; break; }
    cents.push(pick(chosen));
  }
  let counts = new Array(k).fill(0);
  for (let it = 0; it < iters; it++) {
    const sums = cents.map(() => [0, 0, 0]);
    counts = new Array(k).fill(0);
    for (let i = 0; i < n; i += step) {
      const p = pick(i);
      let bi = 0, bd = Infinity;
      for (let c = 0; c < k; c++) { const dd = dist2(p, cents[c]); if (dd < bd) { bd = dd; bi = c; } }
      sums[bi][0] += p[0]; sums[bi][1] += p[1]; sums[bi][2] += p[2]; counts[bi]++;
    }
    for (let c = 0; c < k; c++) if (counts[c]) cents[c] = sums[c].map((s) => s / counts[c]);
  }
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  const hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  return cents.map((c, i) => ({ hex: hex(c), share: Math.round((counts[i] / total) * 1000) / 1000 })).filter((x) => x.share > 0.005).sort((a, b) => b.share - a.share);
}

export async function analyze(video, { out, crop = null, sheets = true } = {}) {
  const meta = ffprobeJson(video);
  const vs = meta.streams.find((s) => s.codec_type === "video");
  const [a, b] = (vs.r_frame_rate || "30/1").split("/").map(Number);
  const fileFps = b ? a / b : 30;
  const duration = Number(meta.format.duration) || 0;
  fs.mkdirSync(out, { recursive: true });

  const d12 = await energySeries(video, { fps: 12, crop });
  const map = energyMap(d12, 12);
  const stats = rhythmStats(d12, 12);
  // Cadence at the file's own rate (capped at 60), small frames: enough to see repeats.
  const nat = Math.min(60, fileFps);
  const dNat = await energySeries(video, { fps: Math.abs(nat - fileFps) < 0.01 ? null : nat, width: 192, crop });
  const cad = cadence(dNat, nat);

  // Palette from 9 frames spread over the clip.
  const px = [];
  for (let i = 0; i < 9; i++) {
    const t = ((i + 0.5) / 9) * duration;
    await decodeFrames(video, { start: t, duration: 0.05, width: 64, crop, gray: false, onFrame: (f, k) => { if (k === 0) for (const v of f) px.push(v); } });
  }
  const palette = kmeansPalette(Uint8Array.from(px), 6);

  if (sheets) {
    for (const f of fs.readdirSync(out)) if (/^sheet_\d+\.jpg$/.test(f)) fs.rmSync(path.join(out, f));
    run("ffmpeg", ["-v", "error", "-y", "-i", video, "-vf", `${crop ? `crop=${crop},` : ""}fps=4,scale=180:-2,tile=6x4`, "-q:v", "4", path.join(out, "sheet_%02d.jpg")]);
  }
  const summary = { video: path.resolve(video), duration: Math.round(duration * 100) / 100, fileFps: Math.round(fileFps * 100) / 100, width: vs.width, height: vs.height, crop, ...stats, cadence: cad, palette };
  fs.writeFileSync(path.join(out, "energy.txt"), `${map}\nstill (<${T.still}): ${stats.stillRatio}   low (<${T.low}): ${stats.lowRatio}   cuts: ${stats.cuts.join(" ") || "—"}\n`);
  writeJson(path.join(out, "summary.json"), summary);
  return { summary, map };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs();
  const video = args._[0];
  if (!video) {
    console.log("usage: node pipeline/analyze-ref.mjs <video> [--out dir] [--crop w:h:x:y] [--no-sheets]");
    process.exit(1);
  }
  const out = args.out || path.join(path.dirname(video), `${path.basename(video).replace(/\.\w+$/, "")}.ana`);
  const { summary, map } = await analyze(video, { out, crop: args.crop || null, sheets: !args["no-sheets"] });
  console.log(map);
  console.log(`\nduration ${summary.duration}s  file ${summary.fileFps} fps  ${summary.width}×${summary.height}${summary.crop ? `  crop ${summary.crop}` : ""}`);
  console.log(`still ${summary.stillRatio}  low ${summary.lowRatio}  mean energy ${summary.meanEnergy}  longest rest ${summary.longestRest.seconds}s @${summary.longestRest.at}s`);
  console.log(`cuts ${summary.cuts.length}: ${summary.cuts.slice(0, 20).join(" ")}${summary.cuts.length > 20 ? " …" : ""}`);
  console.log(`bursts ${summary.bursts.length}: ${summary.bursts.map(([a, b]) => `${a}–${b}`).join("  ")}`);
  console.log(`cadence: ${summary.cadence.changesPerSecond ?? "—"} changes/s while moving → ${summary.cadence.kind}`);
  console.log(`palette: ${summary.palette.map((p) => `${p.hex} ${(p.share * 100).toFixed(0)}%`).join("  ")}`);
  console.log(`→ ${out}`);
}
