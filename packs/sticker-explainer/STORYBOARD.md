# Storyboarding for `sticker-explainer`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: (fill in after analysis)

## Grammar
- **Chapters** tile the timeline (`ch[n].end === ch[n+1].start`, last end = cut duration). While a chapter is on
  screen the layout is `split` (graphics stage + face box); gaps between chapters are `full` (face only).
  Override per chapter with `"layout": "<name>"`, or give the whole timeline as top-level `layouts: [{at, layout}]`.
- **Rows** stack in the stage (940 × 880 px). Height budget: title 80, card row 150, callout 90, logos 200/line,
  map = its `height`, gap 24 — the stack must fit, or the check reports overflow.
- **`at` = the onset of the word that names the thing** (from words_cut.json). Never early. Static rows (no `at`)
  appear with their chapter.
- Density: 3–6 events per 10 s. `hook.fullFaceUntil` keeps the first claim full-face for 1.5–2.5 s.

## Components
| type | use for | props |
|---|---|---|
| `title` | chapter headline | `text`, `at` |
| `card` | 1–3 labelled numbers | `items[{value, label?, at}]` |
| `callout` | the punchline | `text`, `at` |
| `logos` | companies | `items[{name, caption?, at, wikidata?, domain?}]` |
| `map` | countries | `countries[{name, at, label?|false}]`, `height`, `fit?` |
Actions (`actions[]`): `{type: "dim", target: "<id>", at}` dims a named element.

## Layout rules (hard — the user rejected violations)
1. **Captions never cover the face or any other element.** Each layout has its own caption band
   (`pack.json → layout.layouts.<name>.capTop`); captions are split at layout changes so they never drift into
   the next layout's face or graphics.
2. **A cropped face stays clearly visible** — eyes to chin inside the box with headroom; tune
   `face.objectPosition` per video and check it in the stills.
3. **Only facts the speaker said** (unless the creator opted into research — then each added fact carries a `source`).

## Sound
Pack defaults in `pack.json → sound` (auto cues per row type at −7…−11 dB, music intent). Add explicit
`audio.sfx` only for real moments; `audio.music: null` for none.
