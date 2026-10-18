# Float Screens — reference analysis

Direction 2 ("BOLD") of `docs/research/2026-10-18-dynamic-styles.md`. Frames and refs: `projects/style-research-2026-10-18/`
(sheet `sheets/2-bold-floating-screens.jpg`). Measured with `pipeline/analyze-ref.mjs` and 8 fps bursts.

## References
| id | creator | what | duration | cuts | longest rest | cadence |
|---|---|---|---|---|---|---|
| p09 | prakharparsai7 (Pinterest) | face card + card swaps (editor before/after; judge the inner edit) | 26.5 s | 4 | 1.33 s | smooth 24 |
| p19 | same editor | card swap, serif colour word-pops, chat UI cards | 20.2 s | 3 | 2.5 s | smooth 24 |
| p27 | CREATIVE_KINGS_STUDIO | slow face push, serif word build, profile-card UI pops, punch-in | 37.4 s | 7 | 4.5 s | smooth 30 |
| p16 | TarZan_styles | chat bubbles float off a 3D phone at different depths | 5.2 s | 0 | 0.25 s | smooth 24 |
| x04 | Riley Brown (X) | talking head + 3D room; punch crop; 2–3 word captions | 82 s | — | — | — |
| p18 / p20 | Pinterest | tilted face card, screenshot card | 31.8 / 27.5 s | 8 / 11 | 2.5 / 1.5 s | smooth |

## Per-reel notes (motion, from 8 fps bursts)
- **p19 2.2–4.4 s**: face card cross-dissolves (2 frames) into a title card; a red diagonal wipes in from the corner
  in ~0.5 s; the serif key word slides in from the right with motion blur; the card leaves by sliding/rotating and a
  product card rises from below. Moves 0.25–0.4 s, holds ~1 s. Change comes from card swaps, not cuts (0–2 cuts).
- **p27 3.6–5.1 s**: the line builds word by word in small white serif, the key word lands big in a lime serif
  (scale-in with a little blur), then a 1-frame white flash and a hard punch to a tighter face crop.
  Captions sit on the chest (we don't copy that: captions get their own band).
- **p16 1–4 s**: the phone turns from ~15° to edge-on (90°) and back while bubbles at three depths separate
  (parallax). Continuous; never still.
- **x04**: the face keeps one framing for long stretches; the punch crop and 2–3-word captions carry the pace.

## Consolidated spec (as built)
- **Canvas / face**: 1080 × 1920, 30 fps. The a-roll is a landscape 1920 × 1080 avatar; a 9:16 full-bleed crop
  would be a 1.78× upscale (soft), so the face is a **card**: 800 × 1010 at 0.95× (face layout), 560 × 900 at 0.84×
  (side), 800 × 400 at 0.6× (low), 284 × 314 at 0.45× (mini). Punch-ins go to 1.16–1.24× of that (≤ 1.2× upscale).
- **Layouts**: face / side-r / side-l / low / mini (STORYBOARD.md). The face card moves 0.55 s expo.inOut with a ±9°
  Y swing; tilt per layout ±7° Y; breathes ±4 px; pushes in 3 % per hold.
- **Screens**: phone (titanium rim, island), window (traffic lights), X post (dark X theme, the post's own media),
  photo, notification (iOS banner), word, badge, stamp. Enter 0.5 s expo.out from a 3D pose (swing ±60° Y, rise
  −38° X, drop, flip, zoom, slide); sheen sweep 0.8 s; float ±7 px / ±0.8° / ±2.2° Y, 2.4–3.4 s periods; back
  slot = smaller, dimmed 50 %, behind the face card; exit 0.32 s power3.in turning 70° away.
- **Full-frame moment**: a screen grows to 1080 × 1300 (bleeds the top and sides, stops above the captions) in
  0.45 s; the face drops to mini.
- **Camera**: world drift ±2.2° Y, ±1.2° X, ±6 px, push ≤ 1.2 % per chapter; `rest` chapters hold.
- **Captions**: Inter 800 56 px white, 1–3 words, key word in Instrument Serif italic 70 px lime (#c6ff3d); band
  y 1322–1454, x 70–930; each chunk rises 18 px in 0.16 s.
- **Palette**: graphite stage #0d0f12 → #1f2329 with a grey spot that follows the face (matches the avatar's
  backdrop), lime accent #c6ff3d, alert red #ff3b30, iOS blue #0a84ff.
- **Pacing**: 6–10 events per 10 s (screen, pop, punch, layout move); something changes every ~1–1.5 s.
- **Sound**: whoosh per screen (−12), whoosh-short X posts (−11), notification chime (−11), click on words (−10),
  pop on badges (−12), bass hit on stamps (−9), whoosh-cinematic on full-frame (−13). Music per story at −20 dB.

## Element sources
| element | looks like | we build it with |
|---|---|---|
| phone, window, X post, notification | device / app UI | HTML + CSS, real footage inside (`<video>` with `data-media-start`) |
| footage in screens | X demo clips, stage video | research media of the story, cropped with `zoom` + `pos` |
| word pops, badges, stamps | kinetic type | HTML text, GSAP |
| 3D tilt, float, camera | 2.5D | CSS 3D transforms per element (no shared 3D context: it clips intersecting cards) |

## Not reproduced, and why
- Captions on the body (p27, p19): the creator's rule puts captions in their own band.
- Motion blur on fast moves: no shutter in render yet (`pipeline/shutter.mjs` exists, ~3× render time).
- True 3D parallax of separate bubble layers (p16): one depth per screen only.
- Editor "My Edit / Raw" frames of p09/p19: portfolio packaging, not the edit.

## Gotchas found building it
- `transform-style: preserve-3d` on the world made rotated cards intersect and cut each other (a word half hidden
  behind a window). Keep every card in its own flat 3D context; z-index then works.
- A `<video>` inside a timed chapter clip breaks frame extraction, so screens live outside the chapters and the
  pack ignores `chaptersHtml`; visibility is opacity keyframes.
- Growing a card's width/height grows it from its top-left: the full-frame offset is corner to corner, not centre
  to centre.
- A main screen with `at` before its chapter lands in the previous layout's slot (the hook's window went to the
  face layout's pop slot). Keep `at` ≥ chapter start.

## Creator rules folded in (2026-10-18)
- **Never the same words twice**: a kinetic word/stamp replaces the caption for its words and takes the caption band.
- **Face 20–30 %**: `none` chapters carry most of the reel; the face appears big in a close-up, the cut-out
  (`cutout`, local matte via `prepare.mjs` → `hyperframes remove-background`, ~3.5 s of CoreML per second at
  720 × 810, cached), the face-in-a-phone (`inphone`) and the CTA.
- **Subtle SFX**: whooshes −18, chime −16, stamps −13, blow-ups −17; no word/badge cues.

## Jury (rubric.md)
| round | style | wow | meaning | motion | design | finish | sound | technical | avg |
|---|---|---|---|---|---|---|---|---|---|
| v1 (big face most of the time) | 6 | 5 | 7 | 5 | 6 | 5 | 6 | 7 | 5.9 raw, 5.0 capped |
Hard fails in v1: kinetic labels over the stage window / hoodie (2.2 s, 41.2 s), blow-ups hid the bubble. Fixed:
words and stamps moved into the caption band; the bubble rides on top during blow-ups; blow-ups inset to the safe
box and slowed to 0.62 s; card lean 7° with an elastic settle; grain + lime rim light; crisp cut-out edge; the
restart beat blows the boot screen up full-frame. Not done: whip-pans with motion blur, a turntable for the
product shot, blur on the back-slot stack. The face-budget rewrite (v4) was not re-judged.
