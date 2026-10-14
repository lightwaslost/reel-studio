# Storyboarding for `shape-morph`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: one flat hero shape runs through the whole reel and becomes each noun the speaker names
(A → circle → B, squash on contact) while flat colour fields flood out of it; big claims get full-frame colour
cards; the CTA keyword builds out of the hero circle as glyphs.

## Layouts (hard cuts)
| layout | what shows | caption band |
|---|---|---|
| `chain` | MG panel on top (1080 × 1100), the face in a rounded frame below (60, 1262, 960 × 610) | ink pill at 1118 |
| `face` | the face fills the frame | ink pill at 1420, under the face |
| `full` | a full-frame colour card (`wipe`); the face is hidden | ink pill at 1330, under the sub-line |

`layoutDefaults`: chapters are `chain`, gaps are `face`. Set `"layout": "full"` on a chapter holding a `wipe`.
Keep face gaps 1.5–5 s; switch layout every 2–8 s.

## Grammar
- **One row per chapter.** The canvas spans the chapter; give the first beat ≥ 0.4 s after the chapter start
  (the morph needs 0.3–0.62 s to arrive) and ≥ 0.45 s between beats.
- **One hero for the reel.** Each chapter enters as the shape the previous chapter ended on, so order icons as a
  story: consecutive icons should differ in silhouette (a repeated icon just flips the label with a pulse).
- **`at` = onset of the word that names the thing** — the shape lands on it.
- `icon` = any Phosphor icon name (kebab-case, phosphoricons.com, fill weight). `prepare.mjs` fetches new ones
  into `engine/assets/icons/` (MIT). Prefer bold, simple silhouettes: cpu, globe-hemisphere-east, factory, flask,
  diamond, gear, aperture, map-pin, crown, package, link-break, warning, chat-circle, rocket, heart, lightning.
- Labels quote or paraphrase the speaker (≤ 40 chars; 2 lines max at 60 px). Only facts the speaker said.
- Top-level `hero` = the reel's peak (usually the biggest `wipe`'s `at`); the music drop lands on it.

## Components
| type | layout | use for | props |
|---|---|---|---|
| `morph` | chain | the nouns of a passage, 1–4 per chapter | `items[{icon, label, at}]` |
| `wipe` | full | a headline claim: the hero lands as the icon, the field floods, the title rises | `icon`, `text` (≤ 2 lines at 112–132 px), `sub?`, `at`, `subAt?` |
| `stat` | chain | a number or keyword the speaker said (CTA keyword too): the hero folds into the circle and buds into glyphs | `value` (0–9 A–Z % $ . , + - x # @ ! ? &; ≤ 8 chars), `label?`, `at` |

## Sound
Automatic: `chapter` → swish, `wipe` → air whoosh, `stat` → stretch, `morph` → sci whoosh. Add per beat in
`audio.sfx`: `{"at": <item at>, "key": "morph-<1..4, cycling>", "gainDb": -10}` when the icon changes (the sweep's
landing is its sync point) and `{"at": <at + 0.04>, "key": "land", "gainDb": -13}`; for a `stat`, a `pop` per glyph
at `at + 0.22 + j × 0.067`. The future-bass bed is generated per reel and opens up on `full` chapters.

## Layout rules (hard — the user rejected violations)
1. Captions never cover the face or any other element: each layout has its own band; a caption that would outlive
   its layout is hidden at the cut (runtime.js).
2. The face stays clean video, fully visible eyes-to-chin with headroom; layout switches are hard cuts (a tweening
   frame cropped the face mid-way in testing).
3. Only facts the speaker said.
