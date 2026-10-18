# Kinetic Editorial — reference analysis

Direction 3 of `docs/research/2026-10-18-dynamic-styles.md`. References are EarnEdits' tech-explainer edits on
Pinterest (media in `projects/style-research-2026-10-18/refs/pin/`, never published). Measured with
`pipeline/analyze-ref.mjs` and 12 fps bursts (`style-analysis.md` §1).

## References
| id | creator | what | duration | cuts/min | still | longest rest | cadence |
|---|---|---|---|---|---|---|---|
| p08 | EarnEdits | "Apple just raised prices overnight" | 27.6 s | 20 (9 cuts) | 0.01 | 0.25 s | 22.6 changes/s (smooth) |
| p10 | EarnEdits | "Can AI replace motion designers" | 42.9 s | 8 (6 cuts) | 0.04 | 1.25 s (end card) | 16 fps file |
| p25 | EarnEdits | inventions doc | 40.4 s | 19 (13 cuts) | 0.13 | 0.33 s | smooth |
| p14 | EarnEdits | AE tutorial frame (landscape inside a template) | — | — | — | — | low fit, skipped |

## Per-reel notes (12 fps bursts)
- **p08** 3.2–5.2 s: "THE REASON ISN'T TARIFFS" builds one word per spoken onset, small caps white then the key word
  big in yellow with a glow; the earlier headline ("overnight") stays small and dim behind — words pile up in
  depth. Yellow crime tape strips whip in diagonally over the scene (two strips, opposite angles). 5.6 s: hard cut
  to a teal field, a star-burst shape scales from 0 and the chip rides in on it; a squiggle line draws itself.
  12.8–14.8 s: pink rays rotate behind a chip; the burst collapses into a dot, "THEY QUADRUPLED" letters
  scatter/rotate out and the dot becomes the first point of a price chart. Never a still frame: camera push
  ~3 %/s on every hold.
- **p10** 0–3 s: dark red vignette field, serif display words ("CAN AI REPLACE") build letter-by-letter with the
  camera pushing *through* them (text scales ~15 % in 2 s; giant blurred letters pass the lens); 3D objects float
  with depth of field. The colour flips to grey at the B-roll photo (robot at a typewriter).
- **p25** 2.5D collage push: every shot a slow push-in with parallax layers; kinetic type sits on paper labels.

## Consolidated spec (what the pack does)
- **Camera:** every chapter drifts — zoom 1.00 → 1.06 in log space, ±14 px lateral, a 4 px operator float — with
  three parallax layers (back words move at 0.65×, front pops at 1.2×). Decaying shakes on every slam (18–30 px).
  `rest: true` chapters are still.
- **Type:** Archivo Black uppercase for the acting word (100–300 px), Instrument Serif italic for the connective
  words (64–96 px) — the big/small, sans/serif pairing from p08/p10. Words land on their spoken onset.
- **Colour flips:** dark charcoal → red burst (rotating rays) → bone light → blue burst; one flip per chapter.
- **Footage big:** full-bleed (with scrim) or phone/card frames 400–860 px wide, pushing in 5–75 %; morphs from
  full-bleed to a tilted card (pull-back reveal).
- **Face (creator, 2026-10-18):** 20–30 % of the reel, four framings — close-up card with punch-ins, the speaker
  matted out locally (`hyperframes remove-background`) standing in a light scene with words behind the head, the
  face inside an iPhone screen (CTA). No face during the re-voiced hook (first 4.6 s).
- **Captions:** Inter 800 52 px, x 60–940, y 1300 (two lines → 1416), each word lights up on its onset; hidden
  inside `kinetic` windows where the type says the words instead.
- **Pacing:** ios-jailbreak demo — 19 chapters in 43 s, ~60 timed events (one every ~0.7 s).
- **Sound:** subtle (creator, 2026-10-18) — mgaudio kit, ambient −17…−19 dB, hits −14…−16, hero boom −11…−12;
  heist-drive bed −20 dB ducked; master −14 LUFS.

## Element sources
| element | looks like | we build it with |
|---|---|---|
| kinetic words, tape, chips, badges, redaction, browser mock, comment bar | designed graphics | HTML/CSS + keyframe tracks (runtime.js) |
| 3D product render | Apple's render | the news image, matted locally (prepare.mjs) |
| real demo / stage clips | footage | research media trimmed by prepare.mjs, played in frames |
| speaker cut-out | matte | `hyperframes remove-background` (local, free) |
| silhouette | AI image | library object (generated) |

## Not reproduced, and why
- p08's letters-become-a-chart move: this story has no numbers; the building blocks (per-letter tracks, shatter)
  are there for a reel that does.
- True 3D objects and DOF passes from p10: we use matted renders with drop shadows and CSS perspective.

## Jury (rubric.md, fresh subagent) — demo `projects/ios-jailbreak--kinetic` (43 s)
| axis | v1 raw | v2 |
|---|---|---|
| style_fidelity | 6 | 6 |
| concept_wow | 6 | 6 |
| meaning | 7 | 7 |
| motion_craft | 5 | 6 |
| design_typography | 5 | 6 |
| finish_texture | 5 | 6 |
| sound_sync | 6 | 6 |
| technical | 8 | 8 |
| **average** | 6.0 (4.9 capped by 2 hard fails) | **6.4**, no hard fails |

v1 hard fails, fixed in v2: chat bubbles crossed STRANGER (bubbles now leave first); the CALIF stamp overshoot hit
"called" (smaller overshoot + line gap). Also fixed: "LIVE" chip (not said) → "Hexacon 2026"; the image glitch
clipped the phone's glow into a rectangle (slices are text-only now); footage frames enlarged; tape motion smear.

Open (v2): (1) the bottom wipe still shows the previous scene's top band for ~5 frames (4.73 s, 31.18 s) — overscan
the incoming layer or use a soft diagonal mask; (2) speed WARN — 10 frames over 80 px/frame (whips), no shutter blur
(`pipeline/shutter.mjs` would fix it at ~3× render time); (3) 8 of 18 boundaries are bare cuts with a colour flip —
carry one object (the cracked phone) through them to reach ~7; (4) the bottom ~30 % of most beats is empty above the
caption band. verify: no FAIL; WARNs rhythm (CV 0.32, one 5-beat ~2.2 s run), rest (face-only 11 %), carry 0.31,
audio (SFX deliberately under the bed), speed.
