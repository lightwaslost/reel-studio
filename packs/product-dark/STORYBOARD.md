# Storyboarding for `product-dark`

Dark, fast, product-y. The frame keeps switching between the speaker, the graphic stage, and both.
References and measured numbers: `REFERENCE.md`. Times are on the CUT timeline (`transcript/words_cut.json`).

## Top level
```json
{
  "pack": "product-dark",
  "theme": "lime" | "green" | "black" | "paper",
  "layouts": [{ "at": 0, "layout": "fullFace" }, { "at": 2.38, "layout": "low" }, …],
  "chapters": [{ "id", "start", "end", "theme"?, "rows": [ … ] }],
  "emphasis": ["word", …],      // caption words in italic serif
  "accentWords": ["CHIPS", …],  // caption words in the accent colour
  "actions": [{ "type": "dim" | "strike" | "break", "target": "<id>", "at" }],
  "face": { "objectPosition"?, "zoomOrigin"? },
  "audio": { "music"?: {intent, gainDb} | null, "sfx"?: [...] }
}
```
- `theme` sets the whole video; `chapter.theme` switches for that chapter and reverts after
  (the /doctor reference goes green → paper → green).
- Chapters tile the timeline (`ch[n].end === ch[n+1].start`); rows stack in the stage, centred.

## Layouts (switch every ~2–4 s; a layout shorter than 0.9 s warns)
| layout | look | stage | caption |
|---|---|---|---|
| `split` | graphic top, rounded face card below (Kelano) | 850×780 | plain, between stage and card |
| `low` | graphic over ~65 %, wide face card at the bottom (green ref) | 960×1110 | big (84 px) above the card |
| `half` | UI card up top, face fills the lower half (black ref) | 1000×640 | white pill on the seam |
| `board` | graphic only, big caption under it | 1000×930 | big (84 px) |
| `graphicOnly` | graphic only (Kelano) | 850×1150 | plain |
| `fullFace` | 1.3× punch-in | hidden | dark pill on the chest |

Graphics landing during `fullFace` are invisible (build warns). Keep `half` content ≤ 640 px tall.

## Components
| type | use for | props |
|---|---|---|
| `titleChip` | section title | `kicker?`, `text` (trailing `.` = accent period), `at` |
| `headline` | the big two-tone statement | `kicker?` (italic serif caps), `icon?`, `at`, `items[{text with *accent*, size: xl\|l\|m, at}]`, `sub?` |
| `kineticType` | lines that rise through masks | `items[{text, style: big\|serif\|lime\|strike\|small, at, strikeAt?}]` |
| `logos` | companies | `items[{name, caption?, at, wikidata?, domain?}]`, `columns?` |
| `chips` | ✓/✗ status tags | `label?`, `items[{text, tone: good\|bad\|plain, at}]` |
| `iconTiles` | a short list of things (3–4) | `items[{icon, label, sub?, at}]`, `grid?` |
| `metricBars` | counts with progress bars | `title?`, `meta?`, `items[{label, to, pct, tone: good\|blue\|bad, icon?, prefix?, suffix?, at}]` |
| `priceList` | subscriptions / prices | `title`, `total?`, `items[{name, sub?, price, at, strikeAt?}]` |
| `terminal` | a typed prompt and its output | `title?`, `items[{text, kind: cmd\|out, at, speed?}]` |
| `stat` | one hero number | `to`, `from?`, `prefix?`, `suffix?`, `label?`, `glow?`, `source?`, `sticker?`, `at` |
| `inspector` | label/value cards | `title?`, `items[{label, value, sub?, at}]` |
| `callout` | leader line + label | `text`, `sub?`, `at` |
| `map` | countries | `countries[{name, at, label?\|false}]`, `height` |
| `chain` | 3–6 linked steps (`break` action) | `items[{label, sub?, at, id?}]` |
| `commentCta` | comment-for-link CTA | `keyword`, `at`, `typeAt?`, `sub?`, `subAt?`, `label?` |
| `image` | a still | `prompt`\|`query`\|`file`, `caption?`, `aspect?`, `at` |

Icons: bolt, chat, scale, chip, flask, layers, gem, link, globe, factory, search, doc, check, x, warn,
pencil, box, dollar, mail, clock.

## Rules
- Captions never cover the face or any graphic; each layout has its own caption slot.
- Cropped faces stay fully visible (eyes to chin, headroom). `low` and `board` crop at `50% 40%`, `half` at
  `50% 26%`; override with `face.objectPosition` if the speaker sits differently, and check the stills.
- Only facts the speaker said (or researched + `source` when enrichment is on). No invented metrics for
  `metricBars` / `priceList` / `terminal` — use them only when the script has the numbers or the prompt.
- One accent colour per theme; italic serif for emphasis, never for whole sentences.
