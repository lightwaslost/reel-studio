# Paper Collage — reference

Source style: **mg-styles-15 · 09 Collage / Cut-out** ("NOGGIN Quarterly — THE MIND IS A COLLAGE",
`demos/06-collage`, commit `49052d80`, MIT, © Vincentwei1021), a 10 s 16:9 Terry-Gilliam / constructivist collage
made by Claude Opus 5.5. This pack converts its look and code into a talking-head grammar
(spec `docs/specs/2026-10-14-mg-style-packs-design.md`).

## Style
把老照片、报纸、手撕纸片剪出来重新拼装的复古超现实风格 — Monty Python / Soviet-constructivist cut-and-paste:
photo cut-outs with white scissor rims, halftone dots, newsprint, out-of-scale assembly, stop-motion stepped movement.

## Signature features (what the jury checks)
- Photo cut-outs with a 2–4 px paper-white scissor rim: background-removed silhouettes (or white-keyed product shots)
  rimmed by alpha dilation; photos without a subject become clipped rectangles with a white border.
- Halftone: the film's CMYK screen (C 15°, M 75°, Y 0°, K 45°, period 6 px, 60 % mix) and mono screen, ported from
  `work/prep.py` and run in the browser at each piece's draw size.
- Newspaper texture: 1854 NY Daily Tribune scraps (public domain, from the film) as the clipping stock, ransom chips
  and the torn-sheet transition.
- Stop-motion: every piece on a 12 fps step; at rest it boils at 6 fps (±1.1 px, ±0.2°); the face photo boils with it.
- Slap-on entrances: 3 steps of fall (scale 1.38→1, lifted shadow) → impact squash 0.972 → 1.01 → 1, collapsing
  shadow, paper flecks; lift-off on exit.
- Layer stack: kraft page → pieces/photo → tape, torn sheets → grain + dust + vignette.
- Constructivist type: Anton ransom words on red / ink / newsprint / cream chips stepping down a −8° red bar.
- Transitions: a torn newsprint sheet sweeps over every switch into or out of a full-page collage.

## Content blocks (2026-10-14)
The pack draws the canonical content blocks (`pipeline/lib/blocks.mjs`) as collage: the real logo of every
company named (sticker), the pipeline's projected map as a newspaper atlas with the named countries in red paper,
the real photo as a halftone cut-out, numbers/headlines as ransom chips, lists as label strips, the speaker's own
sentence as a newsprint clipping. Decoration never replaces the thing being said.

## How the pack maps the film
| film element | pack |
|---|---|
| portrait cut-out with flapping jaw and flip-top skull | the speaker as a clean video photo print, taped to the page (the face is never cut out or animated) |
| spilled items slapped onto the page | `cutout` rows on the words that name them |
| ransom-note speech scraps, hero chips 脑洞大开 | `headline` (ransom words on a red bar) |
| newsprint scraps | `clipping` (the speaker's sentence on Tribune stock, phrases highlighted as said) |
| the artist's engraved hand (manicule) | `hand` |
| red riso end page, page peel | `headline` with `page: "red"`; torn-sheet sweeps on full-page switches |
| grain / dust / vignette finish | procedural grain + dust + warm vignette on the top layer |
| boom-bap score with paper foley | mgaudio `lofi` (boombap, piano, vinyl) bed per reel + paper kit (slap, scissors, tape, rustle, flip, crumple) |

## Element sources and licences
| element | source | licence |
|---|---|---|
| engine code (`engine/*.js`) | lifted from `demos/06-collage/index.html`; halftone + rim ported from `work/prep.py` @49052d80 | MIT |
| `page_kraft.jpg` | made by the film's `prep.py` from ambientCG Paper006 | CC0 base, MIT processing |
| `news_a.png`, `news_b.png` | made by `prep.py` from the 1854 New-York Daily Tribune (public domain) | PD base, MIT processing |
| `manicule.png` | made by `prep_hand.py` from a public-domain engraving | PD base, MIT processing |
| red riso stock, grain, dust | generated procedurally in `00-pccore.js` (the film's riso/grain/dust/washi textures are not copied) | MIT |
| Anton, Bebas Neue, IBM Plex Mono, Playfair Display | Fontsource (Google Fonts) | OFL |
| SFX kit, music bed | vendored mgaudio (synthesised) | MIT |
| reel images | per project (`assets.json`: HeyGen stock / creator files), background removed locally | per ledger |

## Not reproduced, and why
- The puppet head (jaw flap, flip-top skull, things spilling out of the head): it needs a cut-out of the speaker,
  and the face stays clean video.
- The page-peel with a curling verso: replaced by a straight torn-sheet sweep (the peel is tied to one 16:9
  composition and two fixed halves).
- Polygonal scissor facets (`approxPolyDP`): the rim is a smooth alpha dilation; facets would need contour tracing.
- Chinese ransom glyphs: the reels are English.

## Results (demo: chips-supply-chain, 101.3 s)
- Spec: 1080×1920, 30 fps, −14.0 LUFS, −1.2 dBTP. Render: 32 min for v1 while three other renders shared the machine
  (≈ 19 s per reel-second under load). Delivery file ≈ 770 MB: per-frame grain/dust/jitter defeats inter-frame
  compression — the gallery's 720p transcode is ~10 MB; consider a lighter grain or a CRF bump for delivery.
- Jury (rubric.md, judged by the building agent in a separate pass — no fresh agent was available to a fork):

| dimension | v1 | notes |
|---|---|---|
| meaning | 8 | every beat shows what is named: real logos, atlas + red-paper countries, machine photo, the speaker's sentence |
| style_fidelity | 7 | scissor rims, halftone, newsprint, 12 fps step, slaps, tape all present; no puppet head (face stays clean by design) |
| concept_wow | 6 | strongest: red-paper Taiwan/India, scissors cutting the chain; weakest: logo stickers are similar beat to beat |
| motion_craft | 6 | stepped slaps land on the word; lift-off slides read as a little mechanical |
| design_typography | 7 | Anton ransom chips / Bebas strips / Playfair clipping hold together |
| finish_texture | 7 | grain, dust, vignette; halftone land lighter on zoomed maps after the fix |
| sound_sync | 6 | boom-bap bed + paper kit on each piece (levels by construction; not listened to by a human) |
| technical | 6 | spec passes; file size high |

- Hard fails: none. Fixed after v1: chapters opened up to 2.8 s before their first piece (empty page) — now ≤ 0.5 s;
  face punched in 1.35× inside the print; 5-logo grid geometry; chain centred; lighter map halftone.
