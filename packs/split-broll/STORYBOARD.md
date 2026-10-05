# Storyboarding for `split-broll`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: B-roll and logos on top, the speaker underneath with a tiny caption on the seam,
broken up every few seconds by full-face serif lines, full-frame stats and numbered list cards.

## Grammar
- **Chapters tile the timeline** (`ch[n].end === ch[n+1].start`, last end = cut duration) and each sets
  `"layout"`: `split` (default), `face`, `full` or `list`. Chapters are short: 1.5–7 s. Change layout every
  2–6 s; never hold `face` longer than ~4 s.
- **Rows draw in the chapter's panel**: 0–1110 px in split/list, 0–1600 in full, whole frame in face.
  Later rows in a chapter cover earlier ones (each image / logos / clipping row is an opaque panel), so stack
  only what is meant to layer: `image` + `stat`, `logos` (hero) + `fan`.
- **`at` = onset of the word that names the thing** (words_cut.json). Rows without `at` show with the chapter.
- A numbered section opens with a `list` chapter (image + `item`), then switches to `split` for its details.
- Captions run automatically (≤ 3 words, on the seam in split, low in face/full/list) and step aside while a
  `say` / `end` line is on screen — don't repeat a caption's words in a `say` unless it replaces them.

## Components
| type | layout | use for | props |
|---|---|---|---|
| `image` | split, list, full | B-roll still, slow Ken Burns | `query` (HeyGen stock) or `file`; `kb` in/out/left/right; `label`, `labelAt` (name pill) |
| `logos` | split | one logo → hero tile + pill; 2–6 → grid | `items[{name, at, wikidata?, domain?, label?}]`, `bg` light/dark, `tags[{text, at}]` |
| `clipping` | split | the speaker's own sentence as an article card, phrases highlighted | `label`, `text`, `marks[{phrase, at}]`, `at` |
| `stat` | full (over an `image`) | giant number/word | `value`, `sub` (serif, `*accent*`), `at`, `subAt` |
| `item` | list | #NN list card beside the face PIP | `n`, `text` (≤ 80 chars, speaker's words), `at` |
| `fan` | split | cards fanned around a hero logo or `center` text | `items[{name (country), label?, at}]`, `center?` |
| `say` | face | two-tier line: sans lead + big italic serif | `lead`, `big` (`*accent*`), `at`, `bigAt`, `until` |
| `end` | face | CTA | `lead`, `keyword`, `sub`, `at`, `subAt` |
Actions: `{type: "dim", target: "<item id>", at}` greys a logo tile.

## Layout rules (hard — the user rejected violations)
1. **Captions never cover the face or any other element.** Split captions sit on the black seam band
   (1110–1250), one line; face/full/list captions sit in their own bands. Keep `captionMaxWords` at 3.
2. **A cropped face stays clearly visible** — eyes to chin with headroom. Tune `face.objectPosition` (split)
   and `face.pos` per layout (`{ "split": "50% 37%", "list": "50% 56%" }`) per video; check in the stills.
3. **Only facts the speaker said** — `item`, `clipping`, `stat` and `say` text paraphrase or quote the speaker.

## Sound
Pack defaults in `pack.json → sound` (auto cue per row type at −7…−12 dB, plus a chapter whoosh; music bed −20 dB).
Add explicit `audio.sfx` only for real moments; `audio.music: null` for none.
