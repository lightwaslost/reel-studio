# Storyboarding for `sticker-explainer`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: a PaperClip-style explainer board — whatever the speaker names lands on a cool dotted board
as a die-cut sticker (the company's real logo, a photo print, pins on a flat map, a number counting up), linked by
dashed arrows and highlighter swipes; the face is a white-bordered photo below.

**The rule that matters most:** every beat illustrates the words being said. Pick the block from the content
(company → `logos`, countries → `map`, a thing you can picture → `image`, a figure → `stat` …). The style only
decides how it looks. Every sentence should land a new sticker (the film's rule: 每句必有新视觉元素).

## Layouts
| layout | what shows | caption band (white sticker pill) |
|---|---|---|
| `split` | board panel on top (1080 × 1062), face as a white-bordered photo below (60, 1236, 960 × 630; punched in 1.3× around the eyes) | 1092 |
| `face` | the face fills the frame in a white border | 1460, under the face |
| `full` | a full-frame board (rows with `full: true`); content in the top 1330 px | 1390 |

`layoutDefaults`: chapters are `split`, gaps are `face`. The face sticker eases between boxes (0.45 s expo).

## Grammar
- **One row per chapter**; the row's scene fills the chapter's window with a slow camera push toward the newest
  sticker. Open chapters ≤ 0.5 s before the first sticker lands. `at` = onset of the word that names the thing.
- `full` chapters (2–3 per reel): the key country, the chain that breaks, the CTA. Set `"layout": "full"` on the
  chapter AND `"full": true` on the row.
- `title` on logos/map/list/chain/compare rows = the section heading (top-left, accent bar) — a few words the
  speaker used. Top-level `hero` = the peak beat (music drop).
- **Only facts the speaker said.** Numbers count up only to figures the speaker gave.

## Components (canonical blocks)
| type | block | use when | props |
|---|---|---|---|
| `logos` | Logos | companies / products are named | `title?`, `items[{name, label?, at, wikidata?, domain?}]` (1–6) |
| `map` | Map | countries are named | `title?`, `countries[{name, at, label?}]`, `full?` |
| `image` | Photo | a thing you can picture | `query` \| `prompt` \| `file`, `label?`, `at` |
| `stat` | Big number | a figure the speaker says | `value` (digits count up; prefix/suffix kept), `label?`, `sub?`, `at` |
| `checklist` | List | the speaker walks through items | `title?`, `items[{text, at}]` (≤ 6) |
| `chain` | Chain | steps / linked parts | `title?`, `items[{text, sub?, at}]`, `breakAt?`, `breakIndex?`, `breakText?`, `full?` |
| `title` | Headline | the claim when nothing more concrete fits | `text`, `sub?`, `at` |
| `clipping` | Quote | the speaker's own sentence | `text` (verbatim), `label?`, `marks[{phrase, at}]` |
| `stamp` | Stamp | a short verdict | `text`, `at` |
| `boxes` | Compare | 2–4 peers / a contrast | `title?`, `items[{label, sub?, at}]`, `vs?` |
| `comment` | CTA | the comment keyword ending | `keyword`, `label?`, `at`, `full: true` |

## Sound
mgaudio `explainer` bed (marimba tech), generated per reel, opening up on `full` chapters. Automatic cues (pack
kit): logos/image/list/stamp/compare → sticker slap, map → pop, stat → tick, chain → click, title → swish,
quote → paper. Add a `slap` per logo / list item and a `pop` per map country or chain node in `audio.sfx`.

## Layout rules (hard)
1. Captions never cover the face or any element — each layout has its own band; full boards keep content above 1330 px.
2. The face stays clean video, eyes-to-chin with headroom.
3. Only facts the speaker said.
