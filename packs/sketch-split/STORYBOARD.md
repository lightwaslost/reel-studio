# Storyboarding for `sketch-split`

Look: paper panel with a hand-drawn infographic on top (0–880 px), speaker framed low underneath, one serif
word of caption on the wall between them. Reference: Behind AI (see REFERENCE.md).

## Grammar
- **Chapters = panels.** Each chapter is one sheet of paper on screen from `start` to `end`. While a chapter
  is on screen the layout is `split`; gaps between chapters show the speaker `full` frame. Open with a
  1.5–2.5 s full-face gap (first chapter starts at the end of the first claim's first phrase).
- One panel every **5–15 s**. A panel under 3 s only for a single-word beat (e.g. "Taiwan").
- Rows stack top-down and are centred vertically; the stack must fit ~750 px. Rough heights: title 110
  (2 lines 180 — keep titles to one line, ≤ 22 characters), stack band 104 each, boxes 210, logos ~200 per
  line, chain 180, stat 170, stamp 150, map = its `height`, report 600; gap 34.
- **Static by default.** Panels hard-cut in. A row that just sits there gets `"at": <chapter start>,
  "static": true`. Give an item its own `at` (the onset of the word that names it) only when the speaker
  lists things one by one — those pop in with a click.
- The title can be the first row (title on top) or the last row (title at the bottom) — vary it.

## Components
| type | use for | props |
|---|---|---|
| `title` | headline + red underline | `text`, `sub?`, `size?: "xl"` |
| `bars` | 2–4 quantities | `items[{label, value, display?, tone?, at?}]`, `height?` |
| `stack` | a layered relationship | `items[{label, sub?, tone?, at?}]` (≤ 4) |
| `boxes` | 2–4 peers side by side | `items[{label, sub?, tone?, at?}]`, `footer?` |
| `venn` | two groups and their overlap | `left/right{title, items[], tone?}`, `overlap?` |
| `map` | countries | `countries[{name, label? \| false, at?}]`, `stats?[{label, value, tone?}]`, `height`, `fit?` — avoid countries with far-flung territories as the only highlight (Netherlands, France) |
| `logos` | companies | `items[{name, caption?, wikidata?, domain?, at?}]`, `columns?` |
| `chain` | a sequence | `items[{label, sub?, tone?, at?}]` (≤ 6) |
| `stat` | one big figure | `value`, `label?`, `tone?` |
| `stamp` | the series bumper / a punchline | `text` (lowercase, ≤ 2 words) |
| `report` | the lead-magnet CTA | `kicker`, `title`, `subtitle?`, `sections[]`, `scrollSeconds?` |

Tones: `sage`, `teal`, `salmon`, `mustard`, `sky` (auto-cycled when omitted).

## Hard rules
1. Captions never cover the face or any element: they live on the wall band (y≈922) in split and drop below
   the chin (y≈1112) in full. Never place panel content below 880 px.
2. The face is framed low but whole: eyes to chin visible with headroom under the paper. Check stills; if
   the speaker sits higher or lower in frame, adjust `layout.layouts.split.videoY`.
3. Only say what the speaker said; researched facts need `researched: true` + `source`.

## Sound
Pack default music bed (soft documentary piano/pads, −20 dB, ducked). Auto cues: whoosh on every panel,
click on word-timed pops, notification on the report, bass hit on a stamp — all −9…−11 dB.
