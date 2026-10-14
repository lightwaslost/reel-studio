// Pure helpers for SFX cue placement and the music cue sheet (music/cues.json) that music-gen.py reads.
import { round } from "./util.mjs";

// The sound's sync point (transient / whoosh peak / riser end) lands on the cue's visual time.
export function placeCue(cue, hit) {
  const raw = cue.at - (hit.sync || 0);
  return { at: round(Math.max(0, raw)), visualAt: round(cue.at), gainDb: (cue.gainDb ?? -12) + (hit.gainOffsetDb || 0), clamped: raw < 0 };
}

// compose-kit layoutTimeline().layouts [{at, layout}] → [{start, end, layout}] covering [0, D].
export function segmentsFrom(layouts, D) {
  return layouts.map((l, k) => ({ start: l.at, end: layouts[k + 1]?.at ?? D, layout: l.layout }));
}

// Tempo-fit hits: the hero beat and chapter starts only. Every SFX cue over 60–90 s would not fit an 8th grid.
export function musicCues({ D, hero, chapterStarts, segments, generate }) {
  const hits = [...new Set([...chapterStarts, ...(hero != null ? [hero] : [])].map((t) => round(t)))].sort((a, b) => a - b);
  return { duration: round(D), hero: hero ?? null, hits, segments, generate };
}

// ---------- cue policy: fewer, better events ----------
// One sound per event reads as a slot machine (40 list pops in a reel). A run is consecutive cues of the same
// key less than `runGap` apart (list items, countries, logos): a pair plays once; longer runs keep their first,
// every `every`-th after it at `midDb` quieter, and their last when the run has 4 or more. Two cues closer than
// `window` (40 ms) never both play: the louder/explicit one wins.
export function thinCues(cues, { window = 0.04, runGap = 1.2, every = 2, midDb = -3 } = {}) {
  const sorted = [...cues].sort((a, b) => a.at - b.at);
  const out = [];
  let run = [];
  const flush = () => {
    run.forEach((c, i) => {
      if (i === 0 || (run.length >= 4 && i === run.length - 1)) out.push(c);
      else if (run.length >= 3 && i % every === 0) out.push({ ...c, gainDb: (c.gainDb ?? -12) + midDb });
    });
    run = [];
  };
  for (const c of sorted) {
    if (run.length && (c.key !== run.at(-1).key || c.at - run.at(-1).at >= runGap)) flush();
    run.push(c);
  }
  flush();
  const kept = [];
  for (const c of out.sort((a, b) => a.at - b.at)) {
    const prev = kept.at(-1);
    if (prev && c.at - prev.at < window) {
      const louder = (c.gainDb ?? -12) > (prev.gainDb ?? -12) || (prev.auto && !c.auto);
      if (louder) kept[kept.length - 1] = c;
      continue;
    }
    kept.push(c);
  }
  return kept;
}

// Deterministic "velocity": ±range dB per cue so repeats of one sound never hit at the identical level.
export function velocityDb(key, i, range = 1.5) {
  let h = 2166136261;
  for (const ch of `${key}:${i}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return round((((h >>> 0) % 1000) / 1000 - 0.5) * 2 * range, 2);
}

// Round-robin through a kit entry's variants (index.json "variants": [files]) by occurrence of the key.
export function pickVariant(entry, n) {
  const files = [entry.file, ...(entry.variants || [])];
  return files[n % files.length];
}

// Kit sources. A pack's sfx/index.json is the contract — [{key, file, variants?, sync, gainOffsetDb, description}] —
// and today every kit is synthesised by packs/<pack>/sfx/kit.py with mgaudio. Planned (not wired): pack.json
// "sound": {"source": "elevenlabs"} → generate each material's takes once with the ElevenLabs sound-effects API
// into packs/<pack>/sfx/ under the same contract, levelled like kit.py (−16 LUFS max short-term, peak ≤ −1 dBFS),
// so assets.mjs and pipeline/mix.py need no change.
