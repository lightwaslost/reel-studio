# Storyboarding for `infographic-build`

You are turning a cut transcript (`transcript/words_cut.json`, times on the CUT timeline) into
`storyboard.json`. The look: face in a framed box at the top, an infographic that grows below it,
each piece landing on the word that names it. Reference: Ankur Warikoo shorts.

## Grammar

- **Chapters** = sections of the script (setup, each step, payoff, CTA). A chapter owns the graphics
  zone from `start` to `end`; rows build up inside it and all clear when the next chapter starts.
  Chapters must tile the timeline with no gaps: `ch[n].end === ch[n+1].start`, last `end` = cut duration.
- **Rows** stack top-down and are vertically centred as a group. Max 5 rows, and the stack must fit
  776 px (rough heights: title 70, ledger 90, pills 120, logos 200 per line of 3, callout 90,
  steps 160, bars 60 per item, countUp 200, map = its `height`; gap 26).
- **`at` is the word onset** (`start` of the word in words_cut.json) of the word that names the thing.
  Never early. A title may lead its chapter's first spoken word by ~0.1 s.
- Density target 3–6 events / 10 s. Dead stretches > 6 s with nothing new are a smell — add a callout
  or a chip; stretches with > 2 events / s are noise — merge.
- `hook.fullFaceUntil`: keep the first spoken claim full-screen face (1.5–2.5 s), then snap to the box.
  No graphics before it.

## Components

| type | use for | props |
|---|---|---|
| `title` | chapter headline pill | `text`, `at` |
| `pills` | 1–3 big numbers | `items[{value, label?, at}]` |
| `ledger` | a labelled line with status chips | `label`, `sub?`, `at`, `chips[{text, tone?: good\|bad\|caution\|warn, at}]` |
| `logos` | companies / products | `items[{name, caption?, at, wikidata?, domain?, slug?}]`, `columns?` |
| `bars` | comparing quantities | `title?`, `items[{label, value, display?, highlight?, at}]` |
| `map` | countries / regions | `countries[{name, at, label? \| false}]`, `height`, `fit?: highlights\|world` |
| `countUp` | one hero number | `from?`, `to`, `prefix?`, `suffix?`, `decimals?`, `label?`, `at`, `duration?` |
| `callout` | the punchline / the "wait, what" line | `text`, `tone?`, `at` |
| `steps` | a chain or process (≤ 6) | `items[{label, sub?, at, id?}]` |
| `image` | a story beat with no data to chart (a place, a moment, an object) | `at`, one of `prompt` (AI, OpenRouter) \| `query` (stock search) \| `file` (creator's), `caption?`, `aspect?` (default `16:9`) — ~520 px tall |

**Actions** (top-level `actions[]`) change things already on screen:
`{type: "strike" | "dim" | "break", target: "<element id>", at}`. Give the target an explicit `id`.
Use `dim` when the speaker singles one item out of a set ("…but TSMC is far superior" → dim the others),
`strike` when a value is superseded, `break` for "lose one and the chain stops".

## Sound
Top-level `audio`:
```json
"audio": { "music": { "intent": "calm minimal ambient, no drums", "gainDb": -22 } | null,
           "sfx": [{ "at": 41.2, "key": "impact-bass-1", "gainDb": -18 }],
           "autoSfx": true }
```
The pack adds quiet cues automatically (`pack.json → sound.auto`: soft click per row, pop on callouts,
short whoosh per chapter, error tone on `break`). Add explicit `sfx` only for a real moment — the hook's
first graphic, the payoff. Keys: chime, click-soft, click, error, glitch-1..3, impact-bass-1..2, key-press,
notification, ping, pop, riser, sparkle, typing, whoosh-cinematic, whoosh-short, whoosh.
Omit `music` to use the pack default; `null` for none (creator chose "None" at G1).

## Images
Use sparingly: one per story beat that has nothing to chart. Prompts describe a photographic scene
in the video's world ("a cleanroom with workers in white suits under yellow light") — no text, no logos
(the model can't spell and must not fake brands). Real products and places the creator names are better
as `query` (stock) than AI.

## Research (only when the creator said yes at G1)
Any number, label or claim the speaker did not say gets `"researched": true` and `"source": "<url>"`
on the row or item that shows it. Use primary or reputable sources (company filings, official sites,
established press). The build refuses a researched fact without a source, and the creator approves
each one at G2.

## Logos
Give `wikidata` the company's full legal-ish name when the short name is ambiguous
("Toto Ltd." not "TOTO", "KLA Corporation" not "KLA") and `domain` as a fallback.

## Layout rules (hard — the creator rejected violations)
1. **Captions never cover the face or any other element.** They live in their own band
   (`layout.captionBand`, under the face box). Nothing else may be placed in that band, and no
   graphic may overlap a caption. Full-screen hook captions sit low on the chest, never on the face.
2. **A cropped face stays clearly visible.** Whenever the face box crops the footage, choose
   `face.objectPosition` so the whole head, eyes to chin, is inside the box with a little headroom,
   roughly centred, and not cut by the box edge or hidden by the mic. Check it in the visual check
   stills; if the speaker moves, pick the position that keeps the face in frame for the whole clip.
3. **Graphics never overlap each other** — rows stack; callouts sit between rows, not on top of them.

## Captions
Captions come from the transcript automatically. `emphasis` lists ≤ 5 words to colour with the accent —
the brand keyword, the CTA keyword, the one concept the video is about. Fix misheard words in
`edits.json → fix` before the rough cut, never in the storyboard.

## Only say what was said
Every label, number and caption in the storyboard must be supported by the transcript, unless the
creator opted into research enrichment — then each added fact carries `"source": "<url>"` and must be
approved at G2.
