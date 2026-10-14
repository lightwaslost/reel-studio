# Cel Boil — reference

Source style: **mg-styles-15 · 01 Frame-by-Frame / Line Boil** ("HAND MADE", `demos/05-cel-boil`, commit
`49052d80`, MIT, © Vincentwei1021), a 10 s 16:9 cel-animation film made by Claude Opus 5.5. This pack converts that
film's look and drawing engine into a talking-head grammar (spec `docs/specs/2026-10-14-mg-style-packs-design.md`).

## Style
手绘逐帧或在矢量动画上叠加逐帧质感，标志性特征是 line boil — hand-drawn frame-by-frame (or vector with a hand-made
overlay) whose lines boil: every drawing redraws the lines with slight variation, so the image "breathes".

## Signature features (what the jury checks)
- Line boil: every ink line is re-rolled per drawing (world-space simplex displace, 4 drawings cycled, 3 on holds).
- Exposure: motion on 2s (12 drawings/s), holds on 3s (8/s) from 1.4 s after a key; a stepped clock everywhere.
- Smear frames: each title word's first drawing is stretched 160 % × 55 %; bursts get one impact drawing.
- Hand-drawn cel FX over the main animation: smoke puffs (union-of-circles clouds with one boiling ink rim),
  sparks (teardrops on ballistic paths with drag), star bursts (three stacked boiling stars), speed lines.
- Paper ground: cream sheet with a multiplied tooth plate that shifts per drawing + graphite specks.
- Off-register hand colouring: fills offset (−5, +4) px under the ink (REG from the film).
- Variable-width brush ink with tapered ends, pressure noise and a heavier shadow side (the film's `inkW`).

## Content blocks (the grammar the user requires)
Every beat illustrates what is said: the blocks of `pipeline/lib/blocks.mjs` drawn in this style
(`engine/20-blocks.js`, `components.mjs`).
| block | how cel-boil draws it |
|---|---|
| logos | the real logo (build-resolved) multiplied onto a hand-inked cream card whose outline boils; each card lands with a cel puff, overshoot pop and a twinkle; name hand-lettered below |
| map | the pipeline's projected map: every coastline traced as a boiling ink loop over a cream land fill (4 drawings cached), pencil-blue sea lines; named countries flash yellow then get tomato/yellow off-register hand colouring + heavier ink; hand-lettered tags on inked cards with pencil leaders, placed to avoid each other |
| photo | the real photo, posterised to 4 tones/channel and multiplied onto the paper (tooth shows through), boiling ink frame, two strips of yellow tape, smear drawing on entry, label on a yellow inked tag |
| number | the film's burst: ember anticipation → one impact drawing of ink rays → starburst + sparks → boiling numerals |
| list | hand-written lines with inked boxes; a red tick drawn on over 3 drawings after each item lands |
| chain | inked cards linked by drawn arrows; the break gets a starburst, speed lines, a grey cracked card, red arrows and "Chain stops!" |
| headline | the film's hand lettering, word by word with smear frames and a red underline swoosh |
| quote | a hand-drawn speech bubble that grows a line at a time as the words are said; marked phrases underlined in red |
| stamp | a red double-rim rubber stamp that slams (smear) with puffs and speed lines |
| compare | inked cards side by side with a hand-lettered "vs" |
| CTA | the keyword lands out of a starburst with an outline, "Comment" lettered above with a drawn arrow, twinkles |
| icons | a doodle icon drawn on stroke by stroke (16 icons) |

## How the pack maps the film
| film element | pack |
|---|---|
| brush renderer, boil, ink strokes/loops, fills, hatch (`engine.js`) | `engine/00-celcore.js`, lifted whole |
| twinkle, spark, puff/cloud, starburst, speed lines (`scene.js`) | same file, lifted |
| matchstick → flame spirit → burst → title written by sparks | `stat` (ember → impact → starburst + sparks), `title` (word pops + smear + underline), `icons` (icon draws on, twinkles) |
| hand-lettered caps (custom skeletons) + opentype tagline | Caveat webfont rendered once per string, displaced by noise per drawing (the prompt's "Turbulent Displace" boil), 4 drawings cached |
| paper_base.jpg / paper_tooth.png from Paper001 | tooth plate re-derived from Paper001 with ffmpeg (high-pass), cream composed in the browser |
| — | boiling ink frame around the face + red pencil field guide; smoke puffs on every layout cut (`celFrame`) |
| jazzy pizzicato/xylophone cue (`audio.py`) | per-reel mgaudio `variety` bed (flavor bouncy), opening on `full` chapters |
| strike / fwoosh / pop / poof / sparkle | pack kit `sfx/` (mgaudio) |

## Element sources and licences
| element | source | licence |
|---|---|---|
| engine code | `demos/05-cel-boil/js/engine.js` + helpers from `js/scene.js` @49052d80 | MIT |
| simplex noise | inline implementation of Gustavson's simplex algorithm (replaces the npm `simplex-noise` import) | public domain algorithm |
| `engine/assets/tooth.jpg` | derived from `assets/textures/paper/Paper001_4K_color.jpg` (ambientCG Paper001): portrait crop, high-pass (src − 14 px blur), contrast/brightness | CC0 |
| doodle icons (`engine/05-icons.js`) | drawn for this pack | MIT |
| Caveat 700, Patrick Hand 400 | Fontsource (Google Fonts) | OFL |
| SFX kit, music bed | generated by vendored mgaudio | MIT; VCSL samples CC0 |
| dust specks | procedural per drawing (no copied dust PNGs) | — |

## Not reproduced, and why
- The flame-spirit character, matchbox and peg-bar pull-back — they are that film's story; the pack's beats are the
  speaker's claims (doodle, title, burst).
- Stroke-order calligraphy of 手作 from medians — Latin captions use a webfont displaced per drawing instead of
  per-stroke ink skeletons (no glyph skeleton source for arbitrary words).
- Night pass / light pool multiplied into paper — tied to the fire story.

## Render + jury
- Demo: `projects/chips-supply-chain-cel-boil` (101.3 s, 1080×1920, 30 fps, −14.0 LUFS, −1.3 dBFS peak).
- Render time: v1 19.7 min (~11.7 s per reel-second, 3 other renders sharing the machine); v2 12.9 min (~7.6 s
  per reel-second). The ink boil is redrawn every frame — the slowest pack so far.
- Jury (rubric.md, judged by the finishing fork in a separate pass): no hard fails; meaning 8 (every beat shows
  what is said). v1 → v2: style 7→7, wow 6→6, motion 6→6, design 6→7, finish 7→7, sound 6→6, technical 7→7.
  Fixed: multi-country map fitted to the whole world (was cropped at both panel edges); full-frame chain on two
  rows of three (was six small cards mid-frame). Remaining: East Asia tags crowd on the world map; the lower third
  of full frames is plain paper. Table: `projects/chips-supply-chain-cel-boil/review/jury/jury.md`.
