// How much silence a rough-cut joint keeps. Cutting every pause down to the same 0.16 s makes speech sound
// breathless and "broken" (measured on openai-spy-v3: 16 joints, sentence ends collapsed). Editors shorten
// pauses rather than delete them, and keep more air after a full stop than after a comma or between words.
//
// raw   — a creator's own recording: dead air, restarts, long thinking pauses. Tighten hard, keep breaths.
// clean — a voice-over, TTS or avatar take whose pauses were already placed: only trim the long ones.
export const PAUSE_PRESETS = {
  raw: { maxGap: 0.25, sentence: 0.4, comma: 0.24, word: 0.16 },
  clean: { maxGap: 0.6, sentence: 0.5, comma: 0.32, word: 0.2 },
};

const LEAD = 0.06; // silence kept before the next word, so its first consonant isn't clipped

export function pausePreset(name, overrides = {}) {
  const base = PAUSE_PRESETS[name];
  if (!base) throw new Error(`unknown pause preset "${name}" (use ${Object.keys(PAUSE_PRESETS).join(" or ")})`);
  const out = { ...base };
  for (const [k, v] of Object.entries(overrides)) if (v !== undefined && v !== null) out[k] = Number(v);
  return out;
}

// Silence to keep at a joint, by the punctuation that ends the word before it.
export function keepFor(prevText, p) {
  if (/[.?!…]["')\]]*$/.test(prevText)) return p.sentence;
  if (/[,;:—–-]["')\]]*$/.test(prevText)) return p.comma;
  return p.word;
}

// Split a gap of `gap` seconds into the tail after the previous word and the lead before the next one.
// Never keeps more than the gap itself.
export function joinPads(prevText, gap, p) {
  const kept = Math.max(0, Math.min(gap, keepFor(prevText, p)));
  const lead = Math.min(LEAD, kept / 2);
  return { tail: kept - lead, lead };
}
