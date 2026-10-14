// Real motion blur for a HyperFrames build: render at `sub`× the frame rate, then average the subframes that fall
// inside a 180° shutter (the first half of each 1/30 s) in linear light. Fast moves smear along their path instead
// of strobing into copies; held frames are unchanged (identical subframes average to themselves).
//
//   node pipeline/shutter.mjs <buildDir> --out <file.mp4> [--fps 30] [--sub 4] [--angle 180] [--keep]
//
// Cost: the page is rendered `sub` times as many frames (4× → ~4× render time) plus one ffmpeg pass.
//
// Don't use it on stepped stop-motion packs (12 fps on twos — cel-boil, paper/grid-collage, pixel-quest): their
// look is crisp held frames, and a step that lands inside the open shutter becomes a double exposure. It suits
// smooth packs (shape-morph, cyber-hud, editorial, cinematic) and fast whips / slams / parallax pushes.
//
// render.mjs integration (owner: render.mjs): when pack.json has "shutter": true (or --shutter), replace the
// `hyperframes render --fps 30 --output raw` call with `node pipeline/shutter.mjs <build> --out raw` and keep the
// rest of the mix unchanged — shutter.mjs keeps the render's audio track.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, run } from "./lib/util.mjs";

const HF = "hyperframes@0.8.124";

// ffmpeg filter: frames at fps × sub → one output frame per `sub` input frames, averaging the first `open`.
export function shutterFilter({ fps = 30, sub = 4, angle = 180 } = {}) {
  const open = Math.max(1, Math.round((sub * angle) / 360));
  // tmix=frames=open averages the current frame with the open−1 before it, so the frame at index sub·k + open − 1
  // holds subframes sub·k … sub·k + open − 1: the shutter's open half of output frame k.
  const pick = open - 1;
  return [
    // YUV → float RGB first (zscale can only linearise RGB), then gamma → linear light.
    "zscale=min=bt709:rin=tv:r=full",
    "format=gbrpf32le",
    "zscale=tin=bt709:t=linear:npl=100",
    open > 1 ? `tmix=frames=${open}` : null,
    `select='eq(mod(n\\,${sub})\\,${pick})'`,
    `setpts=N/(${fps}*TB)`,
    "zscale=tin=linear:t=bt709:npl=100",
    "zscale=m=bt709:r=tv",
    "format=yuv420p",
  ].filter(Boolean).join(",");
}

export function renderWithShutter(buildDir, out, { fps = 30, sub = 4, angle = 180, quality = "delivery", keep = false } = {}) {
  const hi = path.join(path.dirname(path.resolve(out)), `.shutter-${path.basename(out, ".mp4")}-${fps * sub}fps.mp4`);
  const t0 = Date.now();
  run("npx", ["--yes", HF, "render", "--quality", quality, "--fps", String(fps * sub), "--output", hi, "--quiet"], { cwd: buildDir });
  const tRender = (Date.now() - t0) / 1000;
  run("ffmpeg", ["-v", "error", "-y", "-i", hi, "-vf", shutterFilter({ fps, sub, angle }), "-r", String(fps), "-c:v", "libx264", "-crf", "14", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out]);
  const tTotal = (Date.now() - t0) / 1000;
  if (!keep) fs.rmSync(hi, { force: true });
  return { out, renderSeconds: Math.round(tRender), totalSeconds: Math.round(tTotal) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs();
  const build = args._[0];
  if (!build || !args.out) {
    console.log("usage: node pipeline/shutter.mjs <buildDir> --out <file.mp4> [--fps 30] [--sub 4] [--angle 180] [--keep]");
    process.exit(1);
  }
  const r = renderWithShutter(path.resolve(build), path.resolve(args.out), { fps: Number(args.fps || 30), sub: Number(args.sub || 4), angle: Number(args.angle || 180), keep: !!args.keep });
  console.log(`shutter render → ${r.out} (page render ${r.renderSeconds}s, total ${r.totalSeconds}s)`);
}
