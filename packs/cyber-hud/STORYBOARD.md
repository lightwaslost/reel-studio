# Storyboarding for `cyber-hud`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: film-UI / HUD graphics for what the speaker names — the real logo scanned and locked in
target brackets, a tactical map locking onto each named country with coordinates, figures rolling into readouts,
lists typing into a system log, a broken chain throwing a red alert — with the face clean in a HUD frame below and
captions typing out as terminal lines.

**The rule that matters most:** every beat illustrates the words being said. Pick the block from the content
(company → `logos`, countries → `map`, a thing you can picture → `image`, a figure → `stat` …); HUD chrome
(brackets, rings, radar, alerts) only frames real content, never replaces it.

## Layouts (hard cuts)
| layout | what shows | caption band |
|---|---|---|
| `split` | HUD panel on top (1080 × 1062), face in a HUD frame below (punched in 1.35×) | terminal line at 1074 |
| `face` | the face fills the frame inside the HUD frame | terminal line at 1440, under the face |
| `full` | available (`full: true` rows, content above 840 px) but the demo keeps everything `split`: a full HUD frame leaves the lower half empty and loses the face |

`layoutDefaults`: chapters are `split`, gaps are `face`. Face gaps 1.5–5 s; change layout every 2–8 s.

## Grammar
- **One row per chapter**; the scene fills the chapter's window. Open chapters ≤ 0.5 s before the first thing lands.
- `at` = onset of the word that names the thing (words_cut.json). Top-level `hero` = the peak beat (music drop).
- **Only facts the speaker said.** Map coordinates are the countries' real centroids (computed by the component);
  never invent figures for readouts.

## Components (canonical blocks — same props as every content-block pack)
| type | block | HUD treatment | props |
|---|---|---|---|
| `logos` | Logos | scan-line reveal on a light plate, brackets snap 1.4 → 1.0, ▸ NAME · LOCKED | `title?`, `items[{name, label?, at, wikidata?, domain?}]` (1–6) |
| `map` | Map | dim-teal land, named countries glow + hatch, brackets, ping, name + coordinates | `title?`, `countries[{name, at, label?}]` |
| `image` | Photo | teal-tinted photo, scan reveal, frame brackets, REC counter, label tag | `query` \| `prompt` \| `file`, `label?`, `at` |
| `stat` | Big number | digits roll 6 frames then lock, ring spins up, label decodes | `value`, `label?`, `sub?`, `at` |
| `bars` | Chart | segmented readout bars, values roll | `title?`, `items[{label, value, display?, at}]` |
| `checklist` | List | system log: `> item` types, OK chip lights | `title?`, `items[{text, at}]` |
| `chain` | Chain | nodes + data links with flowing packets; break = red node, dying links, ALERT banner | `title?`, `items[{text, sub?, at}]`, `breakAt?`, `breakIndex?`, `breakText?` |
| `title` | Headline | glitch-in decode with block cursor, radar in the corner | `text`, `sub?`, `at` |
| `clipping` | Quote | terminal transcript, marked phrases flip to inverse video | `text` (verbatim), `label?`, `marks[{phrase, at}]` |
| `stamp` | Stamp | red ⚠ WARNING chevron badge, hazard stripes, snap + glitch | `text`, `at` |
| `boxes` | Compare | two readout panels (cyan / orange), VS | `title?`, `items[{label, sub?, at}]` |
| `comment` | CTA | ACCESS KEY REQUIRED → COMMENT [KEYWORD] typed, ACCESS GRANTED | `keyword`, `label?`, `at`, `powerOff?` |

## Sound
Automatic per block (pack kit, mgaudio): logos/stat/cta → lock_on (synced so the confirm tone lands on the lock),
map/photo → hud_scan, list/chart/quote → hud_data, chain → data_chirp, stamp → hud_alert, chapter → hud_open.
Add per-item cues in `audio.sfx`: `lock_on` per logo, `hud_ping` per map country, `hud_beep` per list item,
`data_chirp` per chain node, `hud_alert` on `breakAt`. The darksynth bed is generated per reel.

## Layout rules (hard)
1. Captions never cover the face or any element. 2. The face stays clean video (no tint, no scanlines), eyes-to-chin
with headroom. 3. Only facts the speaker said.
