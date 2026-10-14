# Storyboarding for `cel-boil`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: what the speaker names appears as hand-made frame-by-frame cel art on warm paper — the real
logo on a hand-inked card, a map traced in boiling ink with the named countries hand-coloured tomato/yellow, the
photo under a boiling ink frame with tape, numbers exploding out of starbursts — with the face clean in a boiling
ink frame and captions on hand-cut paper labels.

**The rule that matters most:** every beat illustrates the words being said. Pick the block from the content
(company → `logos`, countries → `map`, a thing you can picture → `image`, a figure → `stat` …); the pack draws it
by hand. Cel flourishes (puffs, sparks, speed lines) only frame real content.

## Layouts (hard cuts; the face frame throws a smoke puff on every cut)
| layout | what shows | caption label |
|---|---|---|
| `split` | paper panel on top (1080 × 1080), face in a boiling ink frame below (y 1252) | at 1094 |
| `face` | the face fills the sheet inside the boiling frame | at 1500, under the face |
| `full` | a full-frame drawing (1080 × 1920), face hidden; content stays above 1480 px | at 1560 |

`layoutDefaults`: chapters `split`, gaps `face`. Set `"layout": "full"` on a chapter for full-frame beats.

## Grammar
- **One row per chapter**; the scene fills the chapter's window. Open chapters ≤ 0.5 s before the first thing lands.
- `at` = onset of the word that names the thing (words_cut.json). Motion runs on 2s around each key, on 3s in holds.
- 2–4 `full` chapters per reel (the key country, the chain that breaks, the CTA). Top-level `hero` = peak beat.
- **Only facts the speaker said.**

## Components (canonical blocks)
| type | block | use when | props |
|---|---|---|---|
| `logos` | Logos | companies / products named | `title?`, `items[{name, label?, at, wikidata?, domain?}]` (1–6) |
| `map` | Map | countries named | `title?`, `countries[{name, at, label?}]` (labels short: "USA", "NL") |
| `image` | Photo | a thing you can picture | `query` \| `prompt` \| `file`, `label?`, `at` |
| `stat` | Big number | a figure said | `value` (≤ 6 chars), `label?`, `at` |
| `checklist` | List | items walked through | `title?`, `items[{text, at}]` (≤ 6, one line each) |
| `chain` | Chain | steps / linked parts | `title?`, `items[{text (≤ 5 chars), sub?, at}]` (≤ 6 on one row), `breakAt?`, `breakIndex?`, `breakText?` |
| `title` | Headline | the chapter's claim | `text`, `sub?`, `at` |
| `clipping` | Quote | the speaker's own sentence | `text` (verbatim), `label?`, `marks[{phrase, at}]`, `at` — words appear at his pace; keep the chapter long enough for the whole sentence |
| `stamp` | Stamp | a short verdict | `text`, `at` |
| `boxes` | Compare | 2–4 peers / a contrast | `title?`, `items[{label, sub?, at}]`, `vs?` |
| `icons` | Icons | an abstract noun with no logo or photo | `icon` (chip, globe, gear, bolt, factory, flag, check, magnifier, warning, coin, arrow, star, box, eye, pen, cloud), `text`, `sub?`, `at` |
| `comment` | CTA | the comment keyword ending | `keyword`, `label?`, `at` (full chapter) |

## Sound
Automatic per block (pack kit, mgaudio cartoon one-shots): logos → pop, map/list → pencil scribble, stat/stamp →
strike, image/title → cloth fwoosh, CTA → sparkle, chapter → swish. Add a `pop` per logo / list item and a
`scribble` per map country in `audio.sfx` at their `at`. The bouncy pizzicato bed is generated per reel.

## Layout rules (hard)
1. Captions never cover the face or any element — each layout has its own label band; full drawings stay above 1480 px.
2. The face stays clean video, eyes-to-chin with headroom.
3. Only facts the speaker said.
