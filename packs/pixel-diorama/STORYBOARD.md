# Storyboarding for `pixel-diorama`

Faceless. The talking-head footage is never shown — only its audio. A 3D voxel room acts out the script: an orange
creature at a laptop, a white pet in the notch, and the **laptop screen carries the information**.
Times are on the CUT timeline (`transcript/words_cut.json`); every `at` is the onset of the word that names the thing.

## Chapters = scenes
`{ id, start, end, set, title, app?, tint?, pet?, cams?, panel?, rows[] }` — chapters tile the timeline.
- `set`: `desk` (default; rows render on the laptop screen), `sofa` (armchair; rows render in a floating panel),
  `wide` (room from further back; rows in a floating panel — good for the CTA).
- `title`: the taped paper strip (≤ 32 chars, said or plainly implied by the line). One per chapter.
- `app`: the fake window name in the screen's title bar (`foundries.ts`, `materials.todo`).
- `cams`: override the auto camera list (desk: medium/close/low; sofa: sofa/sofaClose; wide: wide). The build cuts
  to the next angle at a phrase boundary every 4.5–7 s.
- `panel`: `{x, y, w}` for sofa/wide panels (panel is scaled 1.35×; keep it in the upper half, clear of the creature).
- `tint`: hemisphere light colour for mood (e.g. `#ff9a8a` for the "risk" beat). `pet`: `notch` | `float` | `hidden`.

## Rows (max 3 per scene; the creature hides the lower-middle third of the screen — keep content high)
| type | use | props |
|---|---|---|
| `checklist` | a list that ticks itself off | `title?`, `items[{text, at}]` |
| `code` | diff lines — added / removed / comment | `file?`, `lines[{text, kind: add\|del\|note, at}]` |
| `dialog` | approval-style dialog with ✓ / ✕ lines | `app`, `title`, `at`, `items[{text, tone: ok\|bad, at}]`, `buttons?`, `highlight?` |
| `logos` | 1–5 company tiles | `items[{name, caption?, at, wikidata?, domain?, id?}]` |
| `map` | countries lighting up | `countries[{name, at, label? \| false}]`, `height` |
| `stamp` | rubber-stamp punchline | `text`, `tone: ok\|bad\|warn`, `at`, `pos: low\|top`, `out?` (fade before the next row lands) |
| `stat` | one big number | `value`, `label?`, `at` |
| `chain` | a chain of steps; `break` action snaps one | `title?`, `items[{label, at, id?}]` |
| `comment` | CTA comment box that types the keyword | `keyword`, `at`, `typeAt`, `note?` |

Actions: `{type: "dim" | "strike" | "break", target, at}`.

## Rules
- Captions: 1–3 words, each word a sticker tile, in their own band under the desk scene — never over the creature,
  the pet, the screen or a panel.
- Stamps overlay the screen: put them where no row sits (`pos`), and give them `out` when a later row would collide.
- Only facts the speaker said. `emphasis` turns a caption tile yellow (CTA keyword).
