// Stage 10 — render: validate the HyperFrames build, render, loudness-normalise, export deliverables.
// usage: node pipeline/render.mjs <slug> [--preview] [--audio-only] [--legacy-mix] [--stems]
//   --preview     draft quality, scaled to 540×960 (fits the review page's 15 MB asset limit)
//   --audio-only  keep the last final's picture, rebuild only the mix (sound work without re-rendering frames)
//   --legacy-mix  the previous mix (HyperFrames audio track: dry, centred SFX; music ducked under it)
//   --stems       also write out/stems/{voice,sfx,music}.wav (for pipeline/audio-report.py)
// Outputs: projects/<slug>/out/{preview.mp4 | final.mp4, captions.srt}
import fs from "node:fs";
import path from "node:path";
import { loadPack, loadState, markStage, parseArgs, projectDir, readJson, run } from "./lib/util.mjs";
import { mgGate } from "./lib/mg-gate.mjs";
import { mixSpec, runMix } from "./lib/mix.mjs";

const HF = "hyperframes@0.8.124";
const args = parseArgs();
const slug = args._[0];
const preview = Boolean(args.preview);
loadState(slug);
const dir = projectDir(slug);
const build = path.join(dir, "build");
const out = path.join(dir, "out");
fs.mkdirSync(out, { recursive: true });

const audioOnly = Boolean(args["audio-only"]);
const raw = path.join(out, preview ? "preview.raw.mp4" : "final.raw.mp4");
if (audioOnly) {
  // Reuse the last render's picture: copy its video stream aside and remix the sound only.
  const prev = path.join(out, preview ? "preview.mp4" : "final.mp4");
  if (!fs.existsSync(prev)) throw new Error(`--audio-only needs an existing ${path.basename(prev)}`);
  run("ffmpeg", ["-y", "-v", "error", "-i", prev, "-map", "0:v", "-c:v", "copy", raw]);
} else {
  const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");
  const check = strip(run("npx", ["--yes", HF, "check"], { cwd: build }));
  if (!/Check passed/.test(check)) {
    console.error(check.slice(-3000));
    throw new Error("hyperframes check failed — fix the build before rendering");
  }
  // Engine packs: check can't see errors thrown while a scene draws, so look for the error fill instead.
  const gated = mgGate(build);
  if (gated) console.log(`mg gate: ${gated} frames inside MG windows clean`);
  console.log(`rendering ${preview ? "preview (draft)" : "final (delivery)"}…`);
  const t0 = Date.now();
  run("npx", ["--yes", HF, "render", "--quality", preview ? "draft" : "delivery", "--fps", "30", "--output", raw, "--quiet"], { cwd: build });
  console.log(`rendered in ${Math.round((Date.now() - t0) / 1000)}s`);
}

// Mix, then platform loudness −14 LUFS / −1 dBTP. Video stream copied untouched (scaled for preview).
// Default: pipeline/mix.py rebuilds the sound from stems — the voice (the a-roll), every SFX cue panned and sent
// to one shared room, the music ducked under the voice and dipped under the hits. --legacy-mix (or a missing
// mgaudio venv) keeps the HyperFrames render's own track (voice + dry SFX) with the music ducked under it.
const dest = path.join(out, preview ? "preview.mp4" : "final.mp4");
const audioFile = path.join(dir, "audio.json");
const audio = fs.existsSync(audioFile) ? readJson(audioFile) : { sfx: [], music: null };
const music = audio.music;
const dur = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", raw]).trim());
// loudnorm alone can overshoot −1 dBTP on transients (one pack hit −0.07): limit at 4× oversampling after it, at
// −2.5 dBFS so the AAC encode (which adds ~1–1.5 dB on sharp foley) still lands under −1 dBTP.
const loud = "loudnorm=I=-14:TP=-1:LRA=11,aresample=192000,alimiter=limit=0.75:attack=1:release=50:level=false,aresample=48000";
const inputs = ["-i", raw];
let graph;
let mixed = null;
if (!args["legacy-mix"]) {
  try {
    const pack = loadPack(readJson(path.join(dir, "storyboard.json")).pack || loadState(slug).pack);
    const voice = path.join(dir, "media", "cut.mp4");
    const spec = mixSpec({ dir, audio, D: dur, voice, materials: pack.sound?.materials || {}, out: path.join(out, "mix.wav"), stems: args.stems ? path.join(out, "stems") : null });
    const r = runMix(spec, path.join(out, "mix.json"));
    console.log(`mix: ${r.sfx} sfx in one room, music ${music ? "ducked under voice + hits" : "none"} (peak ${r.peak_dbfs} dBFS pre-loudness)`);
    mixed = spec.out;
  } catch (e) {
    console.warn(`⚠ room mix failed (${String(e.message).split("\n")[0]}) — using the render's own audio`);
  }
}
if (mixed) {
  inputs.push("-i", mixed);
  graph = `[1:a]${loud}[a]`;
} else if (music) {
  inputs.push("-stream_loop", "-1", "-i", path.join(dir, music.path));
  const fadeOut = Math.max(0, dur - 2.5).toFixed(2);
  graph = [
    `[1:a]atrim=0:${dur.toFixed(2)},asetpts=PTS-STARTPTS,volume=${music.gainDb}dB,afade=t=in:d=1.5,afade=t=out:st=${fadeOut}:d=2.5[m]`,
    `[0:a]asplit=2[v][key]`,
    music.duck ? `[m][key]sidechaincompress=threshold=0.02:ratio=8:attack=30:release=450[md]` : `[m]anull[md]`,
    `[v][md]amix=inputs=2:normalize=0:duration=first,${loud}[a]`,
  ].join(";");
} else {
  graph = `[0:a]${loud}[a]`;
}
run("ffmpeg", [
  "-y", "-v", "error", ...inputs, "-filter_complex", graph, "-map", "0:v", "-map", "[a]",
  ...(preview ? ["-vf", "scale=540:960", "-c:v", "libx264", "-preset", "fast", "-crf", "26"] : ["-c:v", "copy"]),
  "-ar", "48000", "-c:a", "aac", "-b:a", preview ? "128k" : "192k",
  "-movflags", "+faststart", dest,
]);
fs.rmSync(raw);
if (mixed) fs.rmSync(mixed);

// Sidecar captions for platform-native subtitles.
const words = readJson(path.join(dir, "transcript", "words_cut.json"));
fs.writeFileSync(path.join(out, "captions.srt"), toSrt(words));

const size = (fs.statSync(dest).size / 1e6).toFixed(1);
markStage(slug, preview ? "preview" : "final", { file: dest, sizeMB: Number(size) });
console.log(`→ ${dest} (${size} MB)`);

function toSrt(ws) {
  const lines = [];
  let cur = [];
  const flush = () => {
    if (!cur.length) return;
    lines.push({ start: cur[0].start, end: cur.at(-1).end, text: cur.map((w) => w.text).join(" ") });
    cur = [];
  };
  for (const w of ws) {
    cur.push(w);
    if (cur.length >= 8 || /[.?!]$/.test(w.text)) flush();
  }
  flush();
  const ts = (t) => {
    const ms = Math.round(t * 1000);
    const p = (n, l = 2) => String(n).padStart(l, "0");
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
  };
  return lines.map((l, k) => `${k + 1}\n${ts(l.start)} --> ${ts(l.end)}\n${l.text}\n`).join("\n");
}
