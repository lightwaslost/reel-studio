# Storyboarding for `cel-boil`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: hand-made frame-by-frame cel animation on warm paper — boiling ink doodles and hand
lettering on 2s, stats exploding out of yellow/red starbursts, cartoon smoke covering every cut — around a clean
talking head in a boiling ink frame.

## Layouts (hard cuts; the frame scene covers each with a 0.5 s puff of smoke)
| layout | what shows | caption label |
|---|---|---|
| `split` | paper panel with the cel drawing on top (1080 × 1080), the face in a boiling ink frame below (y 1252–1852) | 1094 (between) |
| `face` | the face fills the sheet inside the boiling frame (50, 60, 980 × 1790) | 1500, under the face |
| `full` | a full-frame cel drawing (1080 × 1920); the face is hidden | 1560, under the drawing |

`layoutDefaults`: chapters are `split`, gaps between chapters are `face`. Set `"layout": "full"` on chapters with a
`title` or `burst` that carries a headline claim. Keep face gaps 1.5–5 s.

## Grammar
- **One main row per chapter** (`doodle`, `title` or `burst`); a `poof` row may be layered on top.
- **`at` = onset of the word that names the thing** (words_cut.json). The scene opens at the chapter start, so a
  `burst` gets a jittering ember before its `at` (anticipation) — give it 0.6–1.5 s, not 4 s.
- Chapters ≥ 2.5 s (the hook may be shorter). Full chapters 2.5–8 s, for the 2–4 biggest claims.
- Top-level `hero`: the reel's peak moment (usually the biggest `full` title); the music drop lands on it.
- **Only facts the speaker said.** Text paraphrases or quotes the speaker.

## Components
| type | layout | use for | props |
|---|---|---|---|
| `doodle` | split (full ok) | a keyword as a boiling ink icon + hand lettering | `icon` (chip, globe, gear, bolt, factory, flag, check, magnifier, warning, coin, arrow, star, box, eye, pen, cloud), `text` (≤ 2 lines of ~18 chars), `sub?` (red, ≤ 30 chars), `at` |
| `title` | full (split ok) | a headline: words land 2 drawings apart with smear frames, red underline, sub-line; full frames add a smoke bank | `text` (≤ 3 short words per line, 1–2 lines), `sub?`, `at` |
| `burst` | split or full | a number/word the speaker stresses: ember → impact frame → starburst + sparks + speed lines | `value` (≤ 12 chars; ≤ 6 reads best), `label?` (≤ 30 chars), `at` |
| `poof` | any (layered) | a cloud transition at `at` | `at` |

## Sound
Automatic: `chapter` → `swish`, `doodle` → `pop`, `title` → `fwoosh`, `burst` → `strike` (cork pop), `poof` → `poof`
(paper flip) — pack kit (mgaudio cartoon one-shots). Optional extras in `audio.sfx`: `boing`, `bubble`, `sparkle`,
`scribble`. The bed is a bouncy pizzicato/xylophone variety cue generated per reel; it opens up on `full` chapters.

## Layout rules (hard — the user rejected violations)
1. Captions never cover the face or any other element: each layout has its own label band; drawings keep out of it.
2. The face stays clean video, fully visible eyes-to-chin with headroom: check `face.objectPosition` in stills.
3. Only facts the speaker said.
