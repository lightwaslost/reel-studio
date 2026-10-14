// Audio mix stage: voice + SFX bus in one shared room + music ducked under voice and hits (pipeline/mix.py).
// render.mjs mixes from these stems instead of the HyperFrames render's own audio track, so every effect can be
// panned and sent to the same reverb, and the music can dip under the hits. Pure helpers are tested in
// pipeline/test/mix.test.mjs.
import fs from "node:fs";
import path from "node:path";
import { ROOT, run } from "./util.mjs";

export const VENV_PY = path.join(ROOT, "vendor", "mgaudio", ".venv", "bin", "python");
const MIX_PY = path.join(ROOT, "pipeline", "mix.py");

// Default room send per material: small, close contacts stay dry; air moves and big hits bloom.
export const SENDS = { pop: 0.12, tap: 0.12, click: 0.1, tick: 0.1, slap: 0.2, stamp: 0.22, punch: 0.28, flip: 0.25, rustle: 0.3, slide: 0.3, tape: 0.18, snip: 0.15, swish: 0.45, whoosh: 0.55, sparkle: 0.5, riser: 0.5 };

// One cue → its room send and pan. Explicit cue values win, then the pack's sound.materials, then SENDS by key.
export function cueSpace(cue, materials = {}) {
  const m = materials[cue.key] || {};
  const base = String(cue.key).replace(/-\d+$/, "");
  return {
    send: cue.send ?? m.send ?? SENDS[base] ?? 0.25,
    pan: Math.max(-1, Math.min(1, cue.pan ?? m.pan ?? 0)),
  };
}

// projects/<slug>/audio.json + the a-roll → mix.py spec.
export function mixSpec({ dir, audio, D, voice, materials = {}, mode = "room", out, stems = null }) {
  const sfx = (audio.sfx || [])
    .filter((c) => c.at < D - 0.05)
    .map((c) => ({ path: path.resolve(dir, c.path), at: c.at, gain_db: c.gainDb, duration: Math.min(c.duration || 1, D - c.at - 0.01), ...cueSpace(c, materials) }));
  const m = audio.music;
  return {
    sr: 48000,
    duration: D,
    mode,
    out,
    stems,
    voice: { path: voice, gain_db: 0 },
    sfx,
    music: m ? { path: path.resolve(dir, m.path), gain_db: m.gainDb, fade_in: 1.5, fade_out: 2.5, duck: m.duck !== false, duck_sfx_db: m.duckSfxDb ?? 5 } : null,
    room: { t60: 1.1, predelay: 0.012, lowpass: 5500 },
  };
}

// Runs mix.py; returns its JSON summary. Throws when the venv is missing (render.mjs then falls back).
export function runMix(spec, specFile) {
  if (!fs.existsSync(VENV_PY)) throw new Error("mgaudio venv missing — npm run setup:audio");
  fs.writeFileSync(specFile, JSON.stringify(spec));
  const outText = run(VENV_PY, [MIX_PY, specFile], { stdio: ["ignore", "pipe", "pipe"], timeout: 600000 });
  return JSON.parse(outText.trim().split("\n").pop());
}
