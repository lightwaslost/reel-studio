// Stage 1 — ingest: copy + normalise the raw clip into a project folder.
// usage: node pipeline/ingest.mjs <video> [--creator handle] [--slug name] [--pack infographic-build]
import fs from "node:fs";
import path from "node:path";
import { ffprobeJson, parseArgs, projectDir, run, saveState, markStage, slugify, round } from "./lib/util.mjs";

const args = parseArgs();
const src = args._[0];
if (!src || !fs.existsSync(src)) {
  console.error("usage: ingest.mjs <video> [--creator handle] [--slug name] [--pack name]");
  process.exit(1);
}

const slug = args.slug || `${new Date().toISOString().slice(0, 10)}-${slugify(path.basename(src))}`;
const dir = projectDir(slug);
fs.mkdirSync(path.join(dir, "media"), { recursive: true });

// Normalise: apply rotation, constant 30 fps, H.264 + 48 kHz AAC. Every later stage
// (cuts, word timings, HyperFrames frame extraction) assumes this one timebase.
const master = path.join(dir, "media", "source.mp4");
run("ffmpeg", [
  "-y", "-v", "error", "-i", src,
  "-vf", "fps=30,format=yuv420p",
  "-c:v", "libx264", "-preset", "fast", "-crf", "16",
  "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
  "-movflags", "+faststart", master,
]);
run("ffmpeg", ["-y", "-v", "error", "-i", master, "-ar", "16000", "-ac", "1", path.join(dir, "media", "source.wav")]);

const probe = ffprobeJson(master);
const v = probe.streams.find((s) => s.codec_type === "video");
const media = {
  original: path.resolve(src),
  width: v.width,
  height: v.height,
  orientation: v.height >= v.width ? "portrait" : "landscape",
  duration: round(Number(probe.format.duration)),
};

saveState(slug, {
  slug,
  creator: args.creator || "default",
  pack: args.pack || "infographic-build",
  language: "en",
  createdAt: new Date().toISOString(),
  media,
});
markStage(slug, "ingest");
console.log(JSON.stringify({ slug, dir, ...media }, null, 2));
// Tell the creator early: a 1080×1920 final from smaller footage is upscaled and looks soft.
if (Math.min(media.width, media.height) < 1080) console.log(`⚠ low-resolution source (${media.width}×${media.height}): the 1080×1920 final will be upscaled and look soft`);
