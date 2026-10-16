// Stage 3 — rough cut: drop fillers, retakes and dead air, then remap word timings.
// usage: node pipeline/roughcut.mjs <slug> [--pauses raw|clean] [--max-gap s] [--keep-sentence s] [--keep-comma s] [--dry]
//
// Deterministic part: filler words + pauses longer than --max-gap, shortened (not deleted) by punctuation —
// see lib/pauses.mjs. `--pauses clean` for voice-over, TTS and avatar takes; the choice is saved in state.json.
// Judgement part (retakes, false starts, flubbed lines, misheard words) comes from Claude via
// projects/<slug>/edits.json:
//   { "remove": [[fromWordIdx, toWordIdx, "reason"], ...], "restore": [idx, ...], "fix": { "<idx>": "corrected" } }
//
// Outputs: media/cut.mp4, transcript/words_cut.json, cuts.json, cutlist.md
import fs from "node:fs";
import path from "node:path";
import { joinPads, pausePreset } from "./lib/pauses.mjs";
import { loadState, markStage, parseArgs, projectDir, readJson, round, run, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const slug = args._[0];
const state = loadState(slug);
const dir = projectDir(slug);
const saved = state.stages?.roughcut ?? {};
const pauseMode = args.pauses ?? saved.pauses ?? "raw";
const pauses = pausePreset(pauseMode, {
  maxGap: args["max-gap"] ?? (args.pauses ? undefined : saved.maxGap ?? state.roughcut?.maxGap),
  sentence: args["keep-sentence"],
  comma: args["keep-comma"],
});
const maxGap = pauses.maxGap;
const PRE = 0.06; // lead-in before the first word
const POST = 0.1; // tail after the last word
const FILLER = /^(u+m+|u+h+|e+r+m*|h+m+|a+h+|mm+)[,.!?]*$/i;

let words = readJson(path.join(dir, "transcript", "words.json"));
words = snapToSilence(words);

const removed = new Map(); // idx -> reason
for (const w of words) if (FILLER.test(w.text)) removed.set(w.i, "filler");
const editsFile = path.join(dir, "edits.json");
const edits = fs.existsSync(editsFile) ? readJson(editsFile) : { remove: [], restore: [] };
for (const [a, b, why] of edits.remove || []) for (let k = a; k <= b; k++) removed.set(k, why || "edit");
for (const k of edits.restore || []) removed.delete(k);
// Transcript corrections (misheard names, punctuation) keyed by source word index.
for (const [k, text] of Object.entries(edits.fix || {})) if (words[k]) words[k] = { ...words[k], text };

// Build keep segments from runs of kept words, splitting on long pauses.
const kept = words.filter((w) => !removed.has(w.i));
const segs = [];
for (const w of kept) {
  const cur = segs[segs.length - 1];
  const prev = cur?.words[cur.words.length - 1];
  const contiguous = prev && prev.i === w.i - 1 && w.start - prev.end <= maxGap;
  if (contiguous) cur.words.push(w);
  else segs.push({ words: [w] });
}
const total = state.media.duration;
for (let k = 0; k < segs.length; k++) {
  const s = segs[k];
  const first = s.words[0];
  const last = s.words[s.words.length - 1];
  const prev = segs[k - 1]?.words.at(-1);
  const next = segs[k + 1]?.words[0];
  // A joint keeps a punctuation-sized pause, split between this segment's tail and the next one's lead.
  const lead = prev ? joinPads(prev.text, first.start - prev.end, pauses).lead : PRE;
  const tail = next ? joinPads(last.text, next.start - last.end, pauses).tail : POST;
  s.in = Math.max(0, first.start - lead);
  s.out = Math.min(total, last.end + tail);
}
// Optional extra lead-in on the very first segment (edits.leadIn, s) — for openings where the first
// consonant sits under the silence threshold and the snapped start clips it.
if (segs.length && edits.leadIn) segs[0].in = Math.max(0, segs[0].in - Number(edits.leadIn));
// Resolve overlaps from padding.
for (let k = 1; k < segs.length; k++) {
  if (segs[k].in < segs[k - 1].out) {
    const mid = (segs[k].in + segs[k - 1].out) / 2;
    segs[k - 1].out = mid;
    segs[k].in = mid;
  }
}

// Remap kept words onto the cut timeline.
let t = 0;
const cutWords = [];
for (const s of segs) {
  s.at = round(t);
  for (const w of s.words) {
    cutWords.push({ ...w, src: w.i, start: round(w.start - s.in + t), end: round(w.end - s.in + t) });
  }
  t += s.out - s.in;
}
cutWords.forEach((w, n) => (w.i = n));
const cutDuration = round(t);

const cuts = {
  pauses: pauseMode,
  maxGap,
  sourceDuration: total,
  cutDuration,
  segments: segs.map((s) => ({ in: round(s.in), out: round(s.out), at: s.at, firstWord: s.words[0].i, lastWord: s.words.at(-1).i })),
  removed: [...removed.entries()].sort((a, b) => a[0] - b[0]).map(([i, reason]) => ({ i, text: words[i]?.text, reason })),
};
writeJson(path.join(dir, "cuts.json"), cuts);
writeJson(path.join(dir, "transcript", "words_cut.json"), cutWords);
fs.writeFileSync(path.join(dir, "cutlist.md"), cutlist());

const target = state.targetLength;
console.log(
  `segments ${segs.length}, removed ${removed.size} words, ${total}s → ${cutDuration}s` +
    (target ? ` (target ${target}s, ${cutDuration > target ? `over by ${round(cutDuration - target, 1)}s` : "ok"})` : ""),
);
if (args.dry) process.exit(0);

// Render the cut: trim each segment, 10 ms audio fades at every joint to avoid clicks.
const src = path.join(dir, "media", "source.mp4");
const parts = [];
const labels = [];
segs.forEach((s, k) => {
  const d = round(s.out - s.in);
  parts.push(`[0:v]trim=${round(s.in)}:${round(s.out)},setpts=PTS-STARTPTS[v${k}]`);
  parts.push(
    `[0:a]atrim=${round(s.in)}:${round(s.out)},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=${Math.max(0, round(d - 0.01))}:d=0.01[a${k}]`,
  );
  labels.push(`[v${k}][a${k}]`);
});
parts.push(`${labels.join("")}concat=n=${segs.length}:v=1:a=1[v][a]`);
const graph = path.join(dir, "media", "cut.filtergraph");
fs.writeFileSync(graph, parts.join(";\n"));
run("ffmpeg", [
  "-y", "-v", "error", "-i", src, "-filter_complex_script", graph,
  "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-r", "30",
  "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart",
  path.join(dir, "media", "cut.mp4"),
]);
markStage(slug, "roughcut", { cutDuration, segments: segs.length, removed: removed.size, pauses: pauseMode, maxGap });
console.log(`→ ${path.join(dir, "media", "cut.mp4")}`);

// Whisper/DTW often stamps the first word of a phrase inside the preceding silence.
// Push any word start that falls in a detected silence to the end of that silence.
function snapToSilence(ws) {
  const r = spawnStderr(["-i", path.join(dir, "media", "source.wav"), "-af", "silencedetect=n=-35dB:d=0.15", "-f", "null", "-"]);
  const sil = [];
  let s0 = null;
  for (const line of r.split("\n")) {
    const a = line.match(/silence_start: ([\d.]+)/);
    const b = line.match(/silence_end: ([\d.]+)/);
    if (a) s0 = Number(a[1]);
    if (b && s0 !== null) sil.push([s0, Number(b[1])]), (s0 = null);
  }
  return ws.map((w) => {
    const hit = sil.find(([a, b]) => w.start >= a - 0.02 && w.start < b && w.end > b);
    return hit ? { ...w, start: round(hit[1]) } : w;
  });
}

function spawnStderr(ffArgs) {
  return run("bash", ["-c", `ffmpeg ${ffArgs.map((x) => `'${x}'`).join(" ")} 2>&1 >/dev/null`]);
}

function cutlist() {
  const lines = [`# Cut list — ${slug}`, "", `${total}s → **${cutDuration}s** · ${segs.length} segments · max pause ${maxGap}s`, ""];
  let para = [];
  let first = 0;
  for (const w of words) {
    if (!para.length) first = w.i;
    const why = removed.get(w.i);
    para.push(why ? `~~${w.text}~~` : w.text);
    if (/[.?!]$/.test(w.text)) lines.push(`\`${first}\` ${para.join(" ")}`), (para = []);
  }
  if (para.length) lines.push(para.join(" "));
  return lines.join("\n\n") + "\n";
}
