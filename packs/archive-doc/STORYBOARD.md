# Storyboarding for `archive-doc`

**The rule that decides pass/fail:** every beat shows what is being said — the real logo of the company named, the
real map of the countries named, a photo of the thing, the number said. The style only decides how it looks
(archive material on film paper). Headlines never repeat the caption that is on screen at the same time; let the
picture carry the beat. Only facts the speaker said.

The look in one line: a premium documentary on off-white film paper — archival prints, an old atlas, typewritten
patent pages, ink line art, red stamps and a gilded frame, everything ticking on 3s (10 fps) with grain and flicker.

## Layouts (hard cuts on the beat)
| layout | what shows | caption band |
|---|---|---|
| `split` | the documentary page in the top zone (60,100 · 960×890), the face as a mounted print below (170,1210 · 740×540) | serif at 1035 |
| `face` | the mounted print fills most of the frame (110,170 · 860×1300) | serif at 1540, under the print |
| `full` | a full documentary page (60,130 · 960×1380); face hidden. Set `"layout": "full"` on the chapter and `"full": true` on the row | serif at 1560 |

`layoutDefaults`: chapters are `split`, gaps are `face`. Captions end at the next layout switch (compose.mjs), so a
caption never rides into the next layout's face area.

## Grammar
- One row per chapter; the row's scene fills the chapter's window. **Open chapters ≤ 0.5 s before the first element**
  — no bare paper for more than half a second.
- `at` = onset of the word that names the thing (`words_cut.json`).
- 2–4 **hero moves** per reel (colour isolation, crash zoom, gilded frame, chain snap) on the punchline / the twist /
  the key company; never two of the same back to back.
- **Variety:** never the same entrance on consecutive beats — alternate `enter: "press"` / `"drop"` on logos and
  photos, and interleave typed pages, line art, maps and prints.
- Top-level `hero` = the peak beat (music drop).

## Components (canonical blocks)
| type | block | looks like | props |
|---|---|---|---|
| `logos` | Logos | specimen sheet: each real logo inked onto a card, serif name, red sub | `items[{name, label?, sub?, at, wikidata?, domain?}]` (1–6), `enter?`, `mark?{index, at, text}` (red circle + handwritten note) |
| `map` | Map | old atlas plate, sea hatching, graticule; countries tint red as named, a red dashed route joins them, serif slips | `countries[{name, at, label?}]`, `title?`, `stamp?{text, at, u, v}`, `fit?`, `full?` |
| `image` | Photo | archival print (B&W, halftone, mat) with a slow push; or a colour picture in a gilded frame | `query`/`file`, `at`, `enter?`, `caption?{text, sub?, at}`, `gilded?`, `colour?`, `isolate?{at, u, v, r}`, `crashAt?`, `focus?`, `note?{text, at, pos, tip, color}` |
| `stat` | Big number | huge italic serif numeral, red underline draws on, typewritten label | `value`, `label?`, `sub?`, `at` |
| `checklist` | List | typewritten entries over a patent drawing, numbered in red | `title?`, `items[{text, at}]` |
| `chain` | Chain | ink diagram; skeleton draws itself, nodes ink as named, red pulses on the links; `breakAt` snaps the link and crosses the node out | `items[{text, sub?, at}]`, `breakAt?`, `breakIndex?`, `breakText?`, `art?` (line art under a split chain), `full?` |
| `title` | Headline | ink line art drawing itself (`chip`, `machine`, `tower`) with a typewritten label; words only for a claim the caption doesn't show | `art?`, `artAt?`, `label?`, `labelAt?`, `words?`/`text?` |
| `clipping` | Quote | the speaker's sentence typewritten on a paper card; marked phrases underlined red as said | `text` (verbatim), `label?`, `marks[{phrase, at}]`, `at` |
| `stamp` | Stamp | big distressed red stamp slammed on a patent page with line art, or on a subject photo | `text`, `sub?`, `at`, `art?`, `query?` |
| `boxes` | Compare | THEN vs NOW: dark modern panel (photo + UI chips on their words) hard-cuts to a patent page; or two specimen cards with a red *vs* | `mode: "thenNow"`, `query`, `now{label, chips[{text, at}]}`, `cutAt`, `title`, `items[{text, at}]` — or `items[{label, sub?, at}]` |
| `comment` | CTA | museum placard in a gilded frame: COMMENT / keyword in red italic / sub | `keyword`, `label?`, `sub?`, `at`, `full: true` |

## Moves (reusable, all on 3s)
| move | where |
|---|---|
| hard cut on the beat | layout switches, THEN/NOW cut |
| word-by-word italic serif | `title.words` (claims the caption doesn't show) |
| typewriter + red cursor over patent drawings | `checklist`, `boxes` THEN page, `clipping` |
| handwritten note + curved arrow | `image.note`, `logos.mark` |
| crash zoom with motion blur | `image.crashAt` |
| colour isolation | `image.isolate` |
| line-art draw-on with red pulses | `title.art`, `chain.art`, THEN pages with ≤ 2 items, `stamp` backdrop |
| gilded frame | `image.gilded`, `comment` |
| red stamp slam | `stamp`, `map.stamp` (ink colour on maps), `chain.breakText` |

## Sound
Piano documentary bed generated per reel (mgaudio `ambient` piano). Foley kit: stamp, typing, typewriter, shutter,
pen, paper, whoosh, hit. Per-item cues at −14 dB (pen per country/node, stamp per logo, typing per typed line),
stamps −9, the snap −9, crash whoosh −10 — louder per-item cues pushed the true peak over −1 dBTP in v1.

## Layout rules (hard)
1. Nothing overlaps the face print or a caption band in any layout (zones end at 990 split / 1510 full).
2. The face stays clean video — never grained, tinted or framed over.
3. Only facts the speaker said.
