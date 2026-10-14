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
