# Storyboarding for `paper-collage`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: a cut-and-paste magazine collage on kraft paper — the speaker is a photo print taped to the
page, and what they name is cut out and slapped on: the real logo on a scissor-cut sticker, the countries cut from
red paper onto a newspaper atlas, the photo as a halftone cut-out, numbers and headlines as ransom-note chips.

**The rule that matters most:** every beat illustrates the words being said. Pick the block from the content
(company → `logos`, countries → `map`, a thing you can picture → `image`, a figure → `stat` …); collage flourishes
(tape, flecks, the hand, stamps) only frame real content, never replace it.

## Layouts (hard cuts on the 12 fps grid)
| layout | what shows | zone for pieces | caption strip |
|---|---|---|---|
| `split` | pieces above, the taped photo below (840 × 600 at y 1150, punched in 1.35×) | x 60–1020, y 150–980 | 1010 |
| `face` | the taped photo fills the page | — | 1640 |
| `full` | a full-page collage, the photo put away (torn newsprint sweeps over the switch) | x 60–1020, y 170–1550 | 1630 |

`layoutDefaults`: chapters `split`, gaps `face`. Set `"layout": "full"` (and `"full": true` on a `map` row) for the
2–4 biggest moments.

## Grammar
- One row per chapter. Open chapters ≤ 0.5 s before the first `at` (nothing sits on an empty page); pieces slap on
  exactly on `at` and lift off over the last 2 steps of the chapter.
- `at` = onset of the word that names the thing (words_cut.json). Only facts the speaker said.
- Top-level `hero` = the peak beat (music drop).

## Moves: variety inside the style (engine/05-moves.js)
Every beat picks HOW it arrives and how it is stressed, all on the 12 fps stop-motion step (eased spacing, hand jitter).
| field | where | values | notes |
|---|---|---|---|
| `enter` | row or item | `slap` (default) · `drop` · `slide` · `crumple` · `build` | `slide` takes `from: "left"\|"right"`; `build` types label strips letter by letter (lists default to it); logos rotate drop/slap/slide when unset |
| `emphasis` | row | `circle` · `arrow` · `isolate` · `push` · `burst` (photos accept a list, e.g. `["isolate","arrow"]`) | `emphasisAt` = the word that carries the point; `emphasisItem` = which logo / card / country; `emphasisText` = the arrow's handwritten note |
| `transition` | chapter | `tear` · `flip` · `slam` | drawn over the chapter's start; switches into/out of `full` get `tear` unless set |
| `energy` | row or item | `calm` · `normal` · `hero` | distance, duration and overshoot |
| `hand` | row or item | `push` · `point` (`pinch`, `flick`, `hold-remote` need images: engine/assets/hands/README.md) | attaches a hand to a `slide`; until real hands exist `push`/`point` use the engraved ☞ |

Rules (the user asked for variety within one style — consecutive logo beats looked alike):
- **Never the same entrance on consecutive beats.** Alternate slap / drop / slide across chapters; mix within a row.
- **Hero moves — `crumple`, `push`, `isolate`, `burst` — on 1–3 beats per reel**, for the twist, the key claim and the
  ending. The chain cut stays the reel's main hero.
- **Emphasis lands on the word that carries the point** ("far superior" → circle TSMC; "one of a kind" → isolate +
  arrow), never on a neutral word. At most one emphasis per chapter.
- Add a sound per move in `audio.sfx`: `crumple` at `at − 0.25`, `rustle` at a slide's `at − 0.3`, `flip` / `slap` at a
  flip / slam chapter start.
- A crumple needs ~0.7 s to unfold plus a beat to read: end its chapter ≥ 1 s after the last crumpled item's `at`.

## Components (canonical blocks)
| type | block | looks like | props |
|---|---|---|---|
| `logos` | Logos | real logos on white scissor-cut stickers, taped, name on a label strip | `title?`, `items[{name, label?, at, wikidata?, domain?}]` (1–6) |
| `map` | Map | newspaper atlas (halftone land); each named country cut from red paper and pasted on | `title?`, `countries[{name, at, label?}]`, `full?` |
| `image` | Photo | the real photo, background removed (prepare/components), CMYK halftone, white scissor rim | `query`\|`prompt`\|`file`, `label?`, `at`, `shape? 'rect'`, `w?` |
| `stat` | Big number | constructivist ransom chips, one per character | `value`, `label?`, `at` |
| `checklist` | List | typed label strips stuck down one by one, red pen ticks | `title?`, `items[{text, at}]` |
| `chain` | Chain | cut-out cards on a string; `breakAt` → scissors cut it, the card falls, a stamp lands | `title?`, `items[{text, sub?, at}]`, `breakAt?`, `breakIndex?`, `breakText?` |
| `title` | Headline | ransom words on a red constructivist bar | `text`, `at`, `page? 'red'` |
| `clipping` | Quote | newsprint scrap, the speaker's words, highlighter swipes as phrases are said | `text`, `label?`, `marks[{phrase, at}]`, `at` |
| `stamp` | Stamp | red rubber-stamp ink | `text`, `at` |
| `boxes` | Compare | two–four pasted cards, ransom VS | `title?`, `items[{label, sub?, at}]`, `vs?` |
| `comment` | CTA | keyword in ransom chips, COMMENT strip, the engraved hand pointing | `keyword`, `label?`, `at` |
| `hand` | pointer | the engraved ☞ taps a point (add to a chapter with another block) | `x`, `y` (zone fractions), `from?`, `at` |

## Sound
Paper kit (mgaudio): slap, scissors, tape, rustle, flip, crumple, pop, crackle — automatic per block; add a `pop` per
logo / list item / country in `audio.sfx`. Lo-fi boom-bap bed (piano, vinyl) generated per reel.

## Layout rules (hard)
1. Captions (label strips) never cover the face or any piece — each layout has its own strip band.
2. The face stays clean video, eyes-to-chin with headroom.
3. Only facts the speaker said.
