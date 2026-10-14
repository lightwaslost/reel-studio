# Storyboarding for `vlog-series`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: a daily-vlog episode — hard cuts every 2–3 s between the speaker, punch-ins and full-frame B-roll,
opened by a stacked serif series card, with sparse yellow tags, a tracker stat card and a mascot reaction gag.

## Series settings (per project)
Top-level `series: { lines: ["THE","DAILY","LOG"], accentLine: 1, day: "day - 01", mascot: "media/mascot.jpg" }`.
`lines` = 2–3 short words (≤ 8 chars each), `accentLine` = the yellow one, `mascot` = an image the creator supplies
(their running gag; a still). No mascot → neutral doodle placeholder. Never fetch a real person's face for it.
`captions: false` turns captions off (the references have none — use it when the footage carries the story).

## Grammar
- **Chapters tile the timeline** (`ch[n].end === ch[n+1].start`, last end = cut duration) and every chapter sets
  `"layout"`: `face` (as shot), `punch` (1.3× punch-in), `broll` (full-frame image, face hidden) or `meme` (1.6×
  close-up under the mascot box). Switches are hard cuts.
- **Cut every 1.5–4.5 s** (references: ≈ 21 cuts/min). Put a cut on every jump cut and sentence turn; alternate
  face → punch → broll so two neighbours never share a layout. Each B-roll chapter shows the thing being named.
- **Episode shape**: chapter 1 is `face` with the `series` row at ~0.1 s (holds ≈ 3 s, `until` before the chapter ends).
  Use `meme` for 1–2 gag beats (the surprising or ironic line). End on the CTA or a final `meme`.
- **`at` = onset of the word that names the thing** (words_cut.json). Never early.

## Components
| type | layout | use for | props |
|---|---|---|---|
| `series` | face (first chapter) | episode opener: name lines, day counter, mascot inset | `at`, `until`; overrides `lines`, `accentLine`, `day` |
| `image` | broll | full-frame B-roll with push + handheld wobble | `query` (HeyGen stock) or `file`; `kb` in/out/left/right; `fit: "contain"` for stills under ~1000 px tall |
| `tag` | any | yellow name tags, stacked | `items[{text, at}]`, `pos` top/mid/low, `align`, `size: "big"` (CTA) |
| `stat` | broll | tracker card: label over big value, route line | `items[{label, value, at}]` (1–3), `routeAt`, `routeLabel`, `footer?`, `top` |
| `meme` | meme | mascot box over the close-up | `at` |

## Layout rules (hard — the user rejected violations)
1. **Captions never cover the face or any other element.** Captions sit low (capTop 1560–1620) on every layout.
   In `face`, `punch` and `meme`, tags go **`pos: "top"` only** (y 150–520, above the head) and at most 3 lines; `mid`/`low`
   tags are for `broll`. The stat card is only for `broll`.
2. **A cropped face stays clearly visible** — eyes to chin with headroom in `punch` and `meme`. If the speaker sits
   higher or lower than ≈ 30–53 % of frame height, tune `face.objectPosition`, and check the `meme` still (the mascot box
   ends at y 420).
3. **Only facts the speaker said** — tags name what was said; stat values are the speaker's own numbers.

## Sound
Pack defaults in `pack.json → sound`: series card bass hit (−8 dB), tag clicks (−5), stat ping (−9), meme glitch (−9);
cuts stay dry like the references. Music: upbeat lo-fi/hip-hop bed at −18 dB, ducked. `audio.music: null` for none.
