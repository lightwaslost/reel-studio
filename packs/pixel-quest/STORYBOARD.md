# Storyboarding for `pixel-quest`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: an 8-bit side-scroller around a clean talking head — lists become a quest log, numbers
LEVEL UP, products are ITEM GET! from a chest, big claims get a full-screen title scene, and the captions type
out in an RPG dialog box.

## Layouts (hard cuts, no tweens)
| layout | what shows | caption band |
|---|---|---|
| `split` | MG panel on top (1080 × 1062, a 180 × 177 pixel world), face in an 8-bit window below (y 1230–1902) | dialog box at 1074 (2 lines) |
| `face` | the face fills the frame inside the window frame | dialog box at 1440, under the face |
| `full` | a full-frame pixel scene; the face is hidden | dialog box at 880, in the sky under the title |

`layoutDefaults`: chapters are `split`, gaps between chapters are `face`. Set `"layout": "full"` on a chapter
that holds a `scene` row. Keep face gaps 1.5–5 s; switch layout every 2–8 s.

## Grammar
- **One row per chapter.** Each chapter holds exactly one of the components below; the scene fills the chapter's
  whole window (it opens at the chapter start, so give it ≥ 0.8 s before the row's `at`).
- **`at` = onset of the word that names the thing** (words_cut.json). Quest items each take their own `at`.
- `full` chapters: 2.5–8 s, for the 2–4 biggest claims of the reel (hook, the twist, the takeaway). Don't use
  `full` while the speaker is mid-list.
- `time` moves the palette through the day — keep it monotone over the reel (`day` → `afternoon` → `golden` →
  `sunset` → `dusk` → `night`), so the reel ends at night.
- Top-level `hero`: the reel's peak moment (usually the start of the biggest `full` chapter's title). The music
  drop lands on it.
- **Only facts the speaker said.** Item names, quest items and level-up values quote or paraphrase the speaker.

## Components
| type | layout | use for | props |
|---|---|---|---|
| `quest` | split | a list the speaker walks through (2–7 items) | `title` (≤ 16 chars, the tag), `items[{text (≤ 26 chars, wraps at 13), at}]`, `time` |
| `item` | split | a named product, company or tool (the chest opens on `at`) | `name` (≤ 26 chars), `label?` (≤ 26 chars, e.g. country, what it is), `at`, `time` |
| `levelup` | split | one number or word the speaker stresses (CTA keyword too) | `value` (≤ 10 chars; 4× at ≤ 5 chars), `label?` (ribbon, default LEVEL UP!), `at`, `time` |
| `scene` | full | a headline claim: the hero runs through the world, the title drops in on `at` | `text` (≤ 2 lines of 10 chars at 2×), `sub?` (ribbon, wraps to 2), `at`, `time`, `powerOn?` (CRT turn-on, first scene only) |

## Sound
Automatic: `chapter` → `select` blip, `quest` → `powerup`, `levelup` → `levelup` fanfare, `item` → `chest` burst,
`scene` → `jump` (pack kit, mgaudio 8-bit). Add a `coin` cue per quest item in `audio.sfx`
(`{"at": <item at + 0.2>, "key": "coin", "gainDb": -12}`) — items tick 0.2 s after they land. The chiptune bed is
generated per reel (`sound.music.generate`); it opens up on `full` chapters and sits muffled under talk.

## Layout rules (hard — the user rejected violations)
1. Captions never cover the face or any other element: every layout has its own dialog-box band; scenes keep their
   art out of the band (titles above, world below).
2. The face stays clean video, fully visible eyes-to-chin with headroom: check `face.objectPosition` in stills.
3. Only facts the speaker said.
