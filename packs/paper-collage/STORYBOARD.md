# Storyboarding for `paper-collage`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: a cut-and-paste magazine collage on kraft paper — the speaker is a photo print taped to the
page, and what they name gets slapped on as halftone cut-outs, ransom-note headlines, newsprint clippings with
highlighted phrases and an engraved pointing hand, all moving on a 12 fps step.

## Layouts (hard cuts on the 12 fps grid)
| layout | what shows | zone for pieces | caption strip |
|---|---|---|---|
| `split` | pieces on the page above, the taped photo below (y 1150–1710, −2°) | x 60–1020, y 150–980 | 1010 |
| `face` | the taped photo fills the page (y 160–1560, +1.5°) | — (rows hidden) | 1640 |
| `full` | a full-page collage, the photo put away; a torn newsprint sheet sweeps over the switch in and out | x 60–1020, y 170–1550 | 1630 |

`layoutDefaults`: chapters `split`, gaps `face`. Set `"layout": "full"` for the 2–4 biggest moments.

## Grammar
- **Open chapters tight**: nothing sits on an empty page. A chapter starts ≤ 0.5 s before its first row's `at`.
- **`at` = onset of the word that names the thing.** Pieces slap on exactly on `at` (3 steps of fall before it) and
  the hand lifts them off at the chapter end.
- 1 row per split chapter is the norm; `full` chapters may stack 2–4 (headline + cut-outs + hand). Later rows draw on
  top. Place with `x`, `y` (fractions of the zone, centre of the piece) so pieces don't hide each other's labels.
- Top-level `hero`: the reel's peak moment (the music drop).
- **Only facts the speaker said.** Clippings quote the speaker (trim to the key clause, never add words).

## Components
| type | use for | props |
|---|---|---|
| `cutout` | a thing the speaker names (product, material, place) | image: `query` (stock) / `prompt` (AI, capped) / `file`; `label?` (black torn strip, ≤ 22 chars), `w?` (fraction of zone width), `x?`, `y?`, `rot?` (deg), `at`, `shape?` `"rect"` (keep the photo; use for scenes/interiors, the background remover is made for people) |
| `headline` | a 1–4 word claim, ransom-note words stepping down a −8° red bar | `text`, `at`, `y?`, `page?` `"red"` (a red riso sheet slaps over the page — full chapters) |
| `clipping` | the speaker's own sentence, phrases highlighted as they're said | `text` (≤ 90 chars), `label?` (masthead word), `marks[{phrase, at}]`, `at`, `y?`, `rot?` |
| `hand` | point at what matters (a piece or a word) | `x`, `y` (fingertip, zone fractions), `from` `"left"`/`"right"`, `at` (taps twice) |

Cut-out images: the component removes the background (`hyperframes remove-background`, cached in
`media/cutouts/`); the engine keeps the silhouette if the model found a subject, else keys a white studio background,
else uses the photo as a clipped rectangle with a white border.

## Sound
Automatic: `chapter` → paper rustle, `cutout`/`headline` → slap, `clipping` → tape rip, `hand` → page flip (pack kit,
mgaudio, levelled to −16 LUFS short-term). The lo-fi boom-bap bed (piano, vinyl) is generated per reel and opens up on
`full` chapters.

## Layout rules (hard — the user rejected violations)
1. Captions never cover the face or any other element: the caption strip has its own band per layout.
2. The face stays clean video, fully visible eyes-to-chin with headroom: it is only framed (white print border, tape).
3. Only facts the speaker said.
