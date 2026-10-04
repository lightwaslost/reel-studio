// Stage 2 — transcribe: word-level timestamps for the ingested clip.
// usage: node pipeline/transcribe.mjs <slug> [--provider whisper|elevenlabs]
// Output: projects/<slug>/transcript/words.json  [{ i, text, start, end, conf }]
import fs from "node:fs";
import path from "node:path";
import { CREATORS, LIB, loadState, markStage, parseArgs, projectDir, readJson, round, run, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const slug = args._[0];
const state = loadState(slug);
const dir = projectDir(slug);
const provider = args.provider || process.env.REEL_ASR || (process.env.ELEVENLABS_API_KEY ? "elevenlabs" : "whisper");
const wav = path.join(dir, "media", "source.wav");
const outDir = path.join(dir, "transcript");
fs.mkdirSync(outDir, { recursive: true });

// Glossary terms bias recognition of names the model would otherwise mangle (ASML, Amkor, ...).
const glossaryFile = path.join(CREATORS, state.creator, "glossary.json");
const glossary = fs.existsSync(glossaryFile) ? readJson(glossaryFile).terms || [] : [];

let words;
if (provider === "elevenlabs") words = await elevenlabs();
else words = whisper();

words = words
  .filter((w) => w.text.trim())
  .map((w, i) => ({ i, text: w.text.trim(), start: round(w.start), end: round(Math.max(w.end, w.start + 0.05)), conf: round(w.conf ?? 1, 2) }));

writeJson(path.join(outDir, "words.json"), words);
fs.writeFileSync(path.join(outDir, "transcript.txt"), words.map((w) => w.text).join(" ") + "\n");
markStage(slug, "transcribe", { provider, words: words.length });
console.log(`${provider}: ${words.length} words → ${path.join(outDir, "words.json")}`);

function whisper() {
  const model = process.env.WHISPER_MODEL || path.join(LIB, "models", "ggml-small.bin");
  if (!fs.existsSync(model)) throw new Error(`Whisper model missing: ${model}`);
  const base = path.join(outDir, "whisper");
  const prompt = glossary.length ? `Glossary: ${glossary.join(", ")}.` : "";
  run("whisper-cli", [
    "-m", model, "-f", wav, "-l", state.language || "en",
    "-ojf", "-of", base, "--dtw", "small", "-np",
    ...(prompt ? ["--prompt", prompt] : []),
  ]);
  const json = readJson(`${base}.json`);
  // Rebuild words from tokens: a token starting with a space begins a new word.
  const out = [];
  for (const seg of json.transcription) {
    for (const t of seg.tokens || []) {
      if (/^\[_|^\[BLANK|^<\|/.test(t.text) || t.text.startsWith("[_")) continue;
      const start = (t.offsets?.from ?? 0) / 1000;
      const end = (t.offsets?.to ?? 0) / 1000;
      const dtw = typeof t.t_dtw === "number" && t.t_dtw >= 0 ? t.t_dtw / 100 : null;
      if (t.text.startsWith(" ") || !out.length) {
        out.push({ text: t.text, start: dtw ?? start, end, conf: t.p });
      } else {
        const w = out[out.length - 1];
        w.text += t.text;
        w.end = end;
        w.conf = Math.min(w.conf, t.p);
      }
    }
  }
  // DTW start times are better than segment offsets; keep ends monotonic with the next start.
  for (let k = 0; k < out.length - 1; k++) out[k].end = Math.min(Math.max(out[k].end, out[k].start + 0.05), out[k + 1].start);
  return out;
}

async function elevenlabs() {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("ELEVENLABS_API_KEY is not set");
  const form = new FormData();
  form.append("model_id", process.env.ELEVENLABS_STT_MODEL || "scribe_v1");
  form.append("language_code", state.language || "en");
  form.append("timestamps_granularity", "word");
  form.append("tag_audio_events", "false");
  form.append("file", new Blob([fs.readFileSync(wav)], { type: "audio/wav" }), "audio.wav");
  const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": key },
    body: form,
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  const data = await res.json();
  writeJson(path.join(outDir, "elevenlabs.json"), data);
  return data.words.filter((w) => w.type === "word").map((w) => ({ text: w.text, start: w.start, end: w.end, conf: Math.exp(w.logprob ?? 0) }));
}
