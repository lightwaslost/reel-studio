# Storyboarding for `pixel-quest`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: what the speaker names appears as 8-bit pixel art — the real logo on a pixel card, a pixel
world map lighting up the countries, a dithered Game Boy photo, a number that LEVEL UPs — on a 180-px grid with a
CRT finish, with the face clean below and captions typing out in an RPG dialog box.

**The rule that matters most:** every beat illustrates the words being said. Pick the block from the content
(company → `logos`, countries → `map`, a thing you can picture → `image`, a figure → `stat` …), then let the pack
draw it. Game flourishes (ribbons, coins, GAME OVER) only frame real content; they never replace it. The user
rejected a version where a pixel hero ran around while the speaker named companies.

## Layouts (hard cuts)
| layout | what shows | caption band |
|---|---|---|
| `split` | pixel panel on top (1080 × 1062 = 180 × 177 px), face in an 8-bit window below | dialog box at 1074 |
| `face` | the face fills the frame inside the window frame | dialog box at 1440, under the face |
| `full` | a full-frame pixel scene (rows with `full: true`); content in the top 852 px, scenery below | dialog box at 880 |

`layoutDefaults`: chapters are `split`, gaps are `face`. Keep face gaps 1.5–5 s; change layout every 2–8 s.

## Grammar
- **One row per chapter**; the row's scene fills the chapter's window. Open chapters ≤ 0.5 s before the first
  thing lands (nothing sits empty). `at` = onset of the word that names the thing (words_cut.json).
- `full` chapters (2–4 per reel): the biggest beats — a chain that breaks, the key country, the CTA. Set
  `"layout": "full"` on the chapter AND `"full": true` on the row.
- `time` moves the palette through the day (`day` → `afternoon` → `golden` → `sunset` → `dusk` → `night`),
  monotone over the reel. Top-level `hero` = the peak beat (music drop).
- **Only facts the speaker said.** Labels quote or paraphrase the speaker.

## Components (canonical blocks)
| type | block | use when | props |
|---|---|---|---|
| `logos` | Logos | companies / products are named | `title?`, `items[{name, label? (≤ 8 chars fits), at, wikidata?, domain?}]` (1–6) |
| `map` | Map | countries are named | `title?`, `countries[{name, at, label? (short: "JP")}]`, `full?` |
| `image` | Photo | a thing you can picture | `query` \| `prompt` \| `file`, `label?`, `at` |
| `stat` | Big number | a figure the speaker says | `value` (≤ 5 chars is 4×), `label?` (ribbon), `sub?`, `at`, `full?` |
| `bars` | Chart | figures compared | `title?`, `items[{label, value, display?, at}]` (≤ 5) |
| `checklist` | List | the speaker walks through items | `title?`, `items[{text, at}]` (≤ 6) |
| `chain` | Chain | steps / linked parts | `title?`, `items[{text (≤ 5 chars), sub?, at}]`, `breakAt?`, `breakIndex?`, `breakText?`, `full?` |
| `title` | Headline | the chapter's claim when nothing more concrete fits | `text` (2× font), `sub?`, `at`, `full?` |
| `clipping` | Quote | the speaker's own sentence | `text` (verbatim), `label?`, `marks[{phrase, at}]` |
| `stamp` | Stamp | a short verdict ("choke point") | `text`, `at` |
| `boxes` | Compare | 2–4 peers / a contrast | `title?`, `items[{label, sub?, at}]`, `vs?` |
| `comment` | CTA | the comment keyword ending | `keyword`, `label?`, `at`, `full: true`, `powerOff: true` |

## Sound
Automatic per block (pack kit, mgaudio 8-bit): logos → coin, map → power-up, stat → level-up fanfare, stamp → burst,
chapter → select blip. Add a `coin` cue per logo / list item and a `blip` per map country or chain tile in
`audio.sfx` at their `at`. The chiptune bed is generated per reel and opens up on `full` chapters.

## Layout rules (hard)
1. Captions never cover the face or any element — every layout has its own band; full scenes keep content above 852 px.
2. The face stays clean video, eyes-to-chin with headroom (split punches in 1.35× around the eyes).
3. Only facts the speaker said.
