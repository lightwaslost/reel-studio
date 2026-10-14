# Storyboarding for `shape-morph`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: ONE hero shape runs through the whole reel and becomes what the speaker names — each
country's outline, a card the company's real logo settles onto, a window onto the real photo, the glyphs of the
number said — keynote-smooth morphs (A → circle → B, squash on contact) with flat colour fields blooming from it,
the face clean below.

**The rule that matters most:** every beat illustrates the words being said. Pick the block from the content
(company → `logos`, countries → `map`, a thing you can picture → `image`, a figure → `stat` …). Morphing is how
the content arrives, never a replacement for it.

## Layouts (hard cuts)
| layout | what shows | caption band |
|---|---|---|
| `chain` | MG panel on top (1080 × 1100), captions on the ink band, face in a rounded frame below | 1118 |
| `face` | the face fills the frame | 1420, under the face |
| `full` | a full-frame scene (rows with `full: true`); content in the top 1440 px | 1480 |

`layoutDefaults`: chapters are `chain`, gaps are `face`. Keep face gaps 1.5–5 s; switch every 2–8 s.

## Grammar
- **One row per chapter.** The hero enters each chapter as the shape the previous one ended on, so order matters:
  the reel reads as one continuous object. Open a chapter 0.5–0.9 s before its first `at` (the hero needs ~0.6 s to
  morph); `at` = onset of the word that names the thing.
- Beats closer than 0.45 s squeeze the morph to 0.3 s — space countries/logos ≥ 0.5 s apart when you can.
- `full` chapters (2–4 per reel): the key country, a chain that breaks, the CTA. Set `"layout": "full"` on the
  chapter AND `"full": true` on the row.
- Top-level `hero` = the peak beat (music drop). **Only facts the speaker said.**

## Components (canonical blocks)
| type | block | the hero becomes | props |
|---|---|---|---|
| `map` | Map | each named country's mainland outline, in order; passed ones collect as silhouettes | `countries[{name, at, label?}]`, `full?` |
| `logos` | Logos | a white card per company; the real logo settles on; named ones line up below | `items[{name, label?, at, wikidata?, domain?}]` (1–6) |
| `image` | Photo | a window (photo aspect) that reveals the photo | `query`/`prompt`/`file`, `label?`, `at` |
| `stat` | Big number | the numerals' glyph outlines (uppercase/digits) | `value` (≤ 8 chars), `label?`, `at`, `full?` |
| `checklist` | List | one bar per item, words inside | `title?`, `items[{text, at}]` (≤ 6) |
| `chain` | Chain | linked nodes; `breakAt` pops one and the links retract | `title?`, `items[{text (≤ 6 chars), sub?, at}]`, `breakAt?`, `breakIndex?`, `breakText?`, `full?` |
| `title` | Headline | the words' glyphs (≤ 2 lines of 11 chars) | `text`, `sub?`, `at`, `full?` |
| `clipping` | Quote | a speech bubble with the sentence; marked phrases get a marker sweep | `text` (verbatim), `label?`, `marks[{phrase, at}]`, `at` |
| `stamp` | Stamp | a pill with the verdict | `text`, `at` |
| `boxes` | Compare | 2–4 cards splitting out of it (VS for two) | `items[{label, sub?, at}]`, `vs?` |
| `comment` | CTA | the keyword's glyphs, COMMENT below | `keyword`, `label?`, `at`, `full: true` |

## Sound
Automatic per block (pack kit, mgaudio): logos/map/quote/compare → morph sweep, stat/title/cta → stretch, list/chain
→ pop, stamp → land, chapter → swish. Add one pitched `morph-1`…`morph-4` cue per country / logo / chain node in
`audio.sfx` (cycle them, they climb A3 → G4) and `land` on a `breakAt`. The future-bass bed is generated per reel.

## Layout rules (hard)
1. Captions never cover the face or any element — each layout has its own band; full scenes keep content above 1440 px.
2. The face stays clean video, eyes-to-chin with headroom.
3. Only facts the speaker said.
