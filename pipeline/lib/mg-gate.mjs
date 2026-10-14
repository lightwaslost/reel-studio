// Engine-pack render gate. hyperframes check does not see errors thrown inside hf-seek handlers, so a broken
// MG scene would render as a magenta panel (mg-engine.js paints its error fill #ff00ff). Snapshot just inside and
// in the middle of every .mg window and fail if any frame holds a visible patch of that magenta.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { run } from "./util.mjs";

const HF = "hyperframes@0.8.124";

// [{scene, start, end}] from the built page (data-mg-* attributes, any order).
export function mgWindows(html) {
  const out = [];
  for (const m of html.matchAll(/<(?:canvas|svg)\b[^>]*\bclass="[^"]*\bmg\b[^"]*"[^>]*>/g)) {
    const a = (k) => m[0].match(new RegExp(`data-mg-${k}="([^"]*)"`))?.[1];
    if (a("scene") && a("start") !== undefined) out.push({ scene: a("scene"), start: +a("start"), end: +a("end") });
  }
  return out;
}

// Sample times: 0.1 s in and the midpoint of each window, de-duplicated, sorted.
export function gateTimes(windows) {
  const ts = windows.flatMap((w) => [w.start + Math.min(0.1, (w.end - w.start) / 4), (w.start + w.end) / 2]);
  return [...new Set(ts.map((t) => Math.round(t * 1000) / 1000))].sort((a, b) => a - b);
}

// Share of pixels that are error-magenta in an RGB24 buffer.
export function magentaShare(buf) {
  let n = 0;
  for (let i = 0; i < buf.length; i += 3) if (buf[i] > 235 && buf[i + 1] < 25 && buf[i + 2] > 235) n++;
  return n / (buf.length / 3);
}

// Throws listing the failing times. Returns the number of frames checked (0 for non-engine builds).
export function mgGate(buildDir) {
  const html = fs.readFileSync(path.join(buildDir, "index.html"), "utf8");
  const windows = mgWindows(html);
  if (!windows.length) return 0;
  const times = gateTimes(windows);
  const snap = fs.mkdtempSync(path.join(os.tmpdir(), "mg-gate-"));
  run("npx", ["--yes", HF, "snapshot", "--at", times.join(","), "--no-end", "-o", snap, "--describe", "false"], { cwd: buildDir });
  const bad = [];
  for (const f of fs.readdirSync(snap).filter((f) => /^frame-\d+-at-.*\.png$/.test(f))) {
    const raw = path.join(snap, f + ".rgb");
    run("ffmpeg", ["-v", "error", "-y", "-i", path.join(snap, f), "-vf", "scale=108:192", "-f", "rawvideo", "-pix_fmt", "rgb24", raw]);
    const share = magentaShare(fs.readFileSync(raw));
    if (share > 0.005) bad.push(`${f.match(/at-(.*)s\.png/)[1]}s (${(share * 100).toFixed(1)}% magenta)`);
  }
  fs.rmSync(snap, { recursive: true, force: true });
  if (bad.length) throw new Error(`MG scene error (magenta panel) at ${bad.join(", ")} — open the build and check the console for MG_ERROR`);
  return times.length;
}
