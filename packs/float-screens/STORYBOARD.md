# Storyboarding for `float-screens`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: the speaker stays big as a 3D face card on a dark stage, and the phones, X posts, windows,
notifications and words they talk about float around them, tilt in, stack back and blow up full-frame.

## Motion grammar (what the pack does for you)
- **Face card**: never full-bleed (a 1080p landscape a-roll goes soft at 9:16). It moves between layouts with a
  0.55 s expo move and a small 3D swing, breathes ±4 px, pushes in 3 % over every hold, and hard-cuts to a tighter
  crop on `punch` rows (with a 1-frame flash).
- **Screens** enter with a 3D move (`enter`), float (finite yoyo: ±7 px, ±0.8°, ±2° tilt), and when the next main
  screen arrives the old one **slides back into the stack** (back slot: smaller, dimmed, behind the face card).
  The one after that sends it away. A screen whose `until` runs past its chapter is **carried** into the next
  layout (declare `carry` on that chapter).
- **Full-frame moment**: `full: {at, until}` on a main screen blows it up to the whole top of the frame for its key
  second (the face drops to a small card bottom-right), then it returns.
- **Camera**: the whole world drifts (±2° yaw, ±1° pitch, ±6 px, up to 1.2 % push) between chapter edges.
  `rest: true` on a chapter holds the camera still.
- Something changes every ~1–1.5 s: aim for 6–10 events per 10 s (screen, pop, punch, layout move).

## Face budget (creator, 2026-10-18)
The face is on screen only ~20–30 % of the reel, and BIG when it is: a close-up after the hook (the first ~4.6 s
stay face-free, on footage), 2–3 short mid-reel appearances in interesting framings (`cutout`, `inphone`), and the
CTA. Every other chapter is `none`: the floating screens, footage and kinetic words carry it. Full-frame blow-ups
in a `none` chapter don't bring in the bubble.

## Layouts (chapter `layout`; gaps between chapters are `face`)
| layout | face card | screens go | use for |
|---|---|---|---|
| `none` | hidden | hero screen 780 × 1050 centred; `center` slot for a big word | most of the reel |
| `inphone` | the face inside a phone (bezel + island, 440 × 898) | small screens at the sides | one mid-reel face beat |
| `face` | big, centred (800 × 1010) | pops only, over the chest | punch lines, rests, the hook's first second |
| `side-r` / `side-l` | 560 × 900 on the right / left | a tall column on the other side (406 × 1030) | **phones and portrait clips**, X posts with portrait video |
| `low` | wide strip at the bottom (800 × 400) | the top 840 × 590 | **landscape footage**, windows, stage video |
| `mini` | round bubble bottom-right (300 × 300) | hero screen 720 × 1030 | the hero screen of the reel; automatic during `full` |
| `cutout` | the speaker **cut out** (local matte, `prepare.mjs`), 840 × 945 | main screens pass **behind** the head (820 × 560 on top); pops in front over the chest | the wow beat, 1–2 per reel: a landscape clip floating behind the creator |
ios-jailbreak--bold: none (stage footage, 0–4.7 s) → face close-up + punch (4.7–6.3) → none → cutout with the root
terminal behind the head (12.8–16.9) → none → inphone "don't panic yet" (31.3–34.2) → none → cutout CTA (40.4–end).
Face 27 % of 43 s. Don't put a landscape window in a side layout (it
comes out 406 wide).

## Components (rows)
Main screens (one at a time in the main slot; the previous one goes to the back slot):
| type | props |
|---|---|
| `phone` | `src` (clip or image), `mediaStart`, `zoom` + `pos` (crop into a filmed phone: hand-held clips need `zoom` ≈ 1.8), `label?` |
| `window` | `src`, `title`, `mediaStart`, `pos`, `zoom`, `aspect?` |
| `xpost` | `name`, `handle`, `verified?`, `date?`, `text?` (**verbatim only**), `src` (the post's own video/photo), `avatar?` |
| `photo` | `src`, `caption?` |
Pops (one at a time in the pop slot, ~1.7 s, auto-scaled to fit):
| type | props |
|---|---|
| `word` | `text` (the key word), `lead?` (small line above), `style`: `serif` (accent italic, default) / `block` (accent box) / `alert` (red box) |
| `badge` | `text`, `icon`: dot / check / x, `tone`: plain / accent / alert / blue |
| `stamp` | `text` (slams in, −8°, jolts) |
| `notif` | `app`, `title`, `body`, `icon`: messages / alert / settings / lock |
Face: `punch` `{at, until?, zoom}` (clamped per layout: face 1.24, side 1.2, cutout 1.12, low 1.08, mini none).
The card also leans away (30 px, 0.97×) on every main-screen entrance that isn't a layout move.

Every row: `at` (onset of the word that names it, from words_cut.json; ≥ its chapter's start), `until?`, `enter`
(swing / rise / drop / flip / zoom / slide for screens; pop / rise / drop / slam for pops), `slot?`, `tilt?`, `rz?`.
**Write `enter` on every row and never repeat it on consecutive rows** (verify's variety leg reads it).
`src` paths are relative to the project and are logged by you in `assets.json` with source + licence.

## Rules (hard)
0. **Never the same words twice on screen** (creator, 2026-10-18): a `word` or `stamp` REPLACES the caption for
   its beat — compose drops the caption chunks inside its window, so set its `at` on the first word it shows and
   `until` just after the last. Words and stamps sit in the caption band itself (y 1300–1470) unless `slot:
   "center"` (face-free chapters only). `badge`, window titles and `notif` only carry what is NOT spoken (a name, an
   event, a file name, a number on screen).
1. **Captions** live in their own band (y 1322–1454) under everything; nothing else goes below y 1300.
2. **Face fully visible**: pops sit over the chest, never the face; check the punch crops in stills.
3. **The script decides the visuals**: real footage of the exact thing first (research media), then a photo,
   then a word/badge. A word pop repeats the spoken key word; it never adds a claim.
4. **Only facts the speaker said**; X post text only verbatim from the post.

## Sound
Subtle (creator, 2026-10-18): only meaningful hits, every cue ≥ 6 dB under the voice. Auto cues: soft whoosh per
screen (−18), notification chime (−16), low hit on stamps (−13); no clicks on words or pops on badges. Add
`audio.sfx` `whoosh-cinematic` (−17 dB) on each `full.at`. Music: set
`audio.music` to the story's mood (heist / tech-thriller beds suit hack stories) at −20 dB.
