# Archive Documentary — reference

Derived from one reference found on Pinterest: a premium documentary motion piece about Hedy Lamarr (32 s, 720×1280).
It was analysed for its moves and timing only; no footage, images or text from it are used. Everything in this pack is
drawn procedurally or comes from the pipeline (real logos, the projected map, stock photos logged in assets.json).

## Measured on the reference
- **Cadence:** a 30 fps file animated on 3s (10 fps): frame differences land on every 3rd frame (2.0 · 0 · 0 · 2.3 …),
  including the grain. Moves are smoothly eased but stepped (successive step sizes decay 24 → 17 → 13 → 9 → 6).
- **Palette:** off-white film paper, black ink, one accent red; film grain, slight flicker, vignette.
- **Ten moves:** hard cuts on the beat; word-by-word small italic serif; handwritten annotation with a curved arrow;
  zoom-blur crash push; colour isolation in a B&W crowd; typewriter cursor over patent drawings; ink line art with red
  pulsing waves; THEN (film paper) vs NOW (dark modern scene with UI chips); colourised/halftoned archival footage with a
  slow push; a portrait in a gilded frame as the hero frame.

## Signature features (the jury checks these)
- Everything on 3s: grain, flicker, dust, entrances and pushes step at 10 fps inside 30 fps.
- Paper world: film paper ground, faint patent drawings, typewriter, serif, red ink; one accent colour.
- Archival treatment of pictures: B&W film contrast, halftone screen, mat + keyline, slow push; colour only where it
  means something (isolation, the gilded hero, the NOW panel).
- Hand annotations and red stamps as emphasis; line art that draws itself.
- THEN vs NOW as a storytelling device.

## How the pack draws the content blocks
See STORYBOARD.md → Components. Logos are ink impressions on specimen cards; maps are atlas plates with red tint and
a red route; photos are archival prints or gilded colour pictures; numbers are huge italic serif; lists, quotes and
THEN pages are typewritten over patent drawings; chains are ink diagrams that snap; the CTA is a gilded placard.

## Element sources and licences
| element | source | licence |
|---|---|---|
| engine (engine/00-adcore.js, 10-scenes.js) | written for this pack | repo |
| paper, patent drawings, grain, gilt frame, line art, stamps | procedural canvas code | repo |
| logos | pipeline logo resolver (Wikidata / domain) | trademarks of their owners, identification use |
| map | pipeline/lib/map.mjs (Natural Earth) | public domain |
| photos | media-use stock search (assets.json logs each) | per provider |
| fonts | Instrument Serif, Special Elite, Caveat (Fontsource) | OFL |
| music, SFX kit | vendored mgaudio (sfx/kit.py) | MIT |

## Render + jury (chips demo, 101.3 s)
- v1: 275 s render; master 580 MB (per-frame grain defeats compression). Self-review (separate pass): meaning 8,
  style 7, wow 7, motion 6, design 7, finish 7, sound 6, technical 6 — true peak −0.07 dBTP at 3.9 s (a pen cue over a
  voice transient; single-pass loudnorm overshoots).
- v2: SFX per-item cues to −14 dB, the machine line-art chapter opened at 31.3 s. 384 s render (other renders
  sharing the machine), −14.0 LUFS, true peak −1.14 dBTP. Scores: meaning 8, style 7, wow 7, motion 6, design 7,
  finish 7, sound 7, technical 8.

## Not reproduced / gaps
- The reference's full-bleed archival crowds and colourised war footage — we only have stock photos per beat.
- Logo entrances (press/drop) are subtle and look alike across the many logo beats.
- 5-logo specimen sheets keep cards smallish; East Asia map labels stack in one corner on the world map.
- The full-frame chain shows its 'Fig. 1' skeleton for ~2.6 s before the first country is named.
