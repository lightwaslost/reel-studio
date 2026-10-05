# split-broll — reference analysis

Four Instagram reels, one creator (an Indian AI/tech explainer channel; name not shown on screen), all
720×1280 30 fps, English, −14…−15 LUFS. Measured with `.claude/skills/reel-pack/scripts/analyze-ref.sh`.

| reel | length | hard cuts/min | soft changes/min | motion (mean Δ / static share) |
|---|---|---|---|---|
| DcjD61cg9HO — OpenAI will call it AGI by end of 2026 | 98.8 s | 22.5 | 27.3 | 7.6 / 0.04 |
| DcqlaAIA8NN — Opollo farm: no soil, no sun | 169.6 s | 23.0 | 40.7 | 8.1 / 0.06 |
| DdJxWKigpj5 — 5 crazy things built with GPT-6 Astra | 95.2 s | 22.1 | 42.8 | 9.1 / 0.04 |
| DdNutj0g2QM — JioPC lives in a data center | 112.2 s | 29.4 | 44.4 | 8.4 / 0.04 |

A hard cut every ~2.4 s and a visual change every ~1.5 s; almost nothing is static (B-roll is moving
footage or slow push-ins). Studio sets differ per reel (warm wood office, dark slatted wall, dark OpenAI-poster
room) but the edit grammar is identical.

## Layouts (sizes at 1080 × 1920)
- **split** (≈ 60 % of runtime): B-roll / logo / clipping fills y 0–1200, fades through a dark gradient
  (≈ 1110–1290) into the presenter, who sits centred in the bottom ~630 px (head top ≈ 1305, chin ≈ 1485).
  Caption: 1–3 words, white geometric sans (Google-Sans-like) ≈ 38 px, centred at y ≈ 1233 — exactly on the seam.
- **face** (≈ 20 %): presenter full frame. Text is two-tier and sits over the torso, below the chin:
  small sans lead ≈ 45 px ("It could", "We are") + big italic serif ≈ 80–100 px ("completely change the future
  of AI", "in a renaissance"), emphasis word in yellow/lime in the listicle reel.
- **full** (≈ 10 %): footage or a graphic full-bleed with a vignette; giant stat ("95%", white heavy sans
  ≈ 300 px over ocean) or a serif label ("This is *Opollo Farm*" with a hand-drawn arrow); caption mid-low.
- **list** (listicle reel): B-roll top 0–1200; bottom card: face picture-in-picture 454 × 424 at (108, 1203),
  radius ≈ 21, 4 px light-grey border; right of it "#02" (# white, digits lime #C8FA2D, heavy sans ≈ 190 px)
  over a 5–6-line white description ≈ 36 px. No running captions while the card is up.

## Recurring elements
- Name pill: small dark rounded label under a person/logo ("Sam Altman", "OpenAI").
- Article clipping (TIME page) with lines highlighted by a black bar sweeping left → right, white text.
- Quote card: white rounded card, italic grey quote typing in, cut-out image overlapping its top.
- Logo hero on a flat colour (Jio on blue, OpenAI on white, Netflix on black), ~40 % of frame width.
- Card fan: rounded image cards fanning out of a centre logo tile (hook of the listicle).
- End card: two-tier CTA on the full face ("Comment your / “Favourite Emoji 😍”") or a "Watch my YouTube video"
  card with a framed thumbnail.

## Sound
Continuous music bed with no gaps: the floor between phrases is −28…−34 dBFS against voice p95 ≈ −11 dBFS
(bed ≈ 15–20 dB under the voice). Short broadband transients at B-roll swaps (whooshes) and on text hits.
Pack: music −20 dB ducked; cues −7…−12 dB (whoosh on images/fans, pop on logos, click on clippings/say,
impact on stats, sparkle on the CTA).

## Element sources
| looks like | is | we build it with |
|---|---|---|
| news footage, product renders, warehouse, farmer | stock / press B-roll video | HeyGen catalog stills + Ken Burns (`image` rows with `query`) |
| logos on flat colour | official marks | logo resolver (`logos`) |
| TIME clipping with highlights | screenshot of an article | `clipping` (white card + sweep), speaker's own sentence only |
| giant "95%" | designed type | `stat` |
| #02 card + PIP | designed overlay + the face video | `item` + list layout (the face box becomes the PIP) |
| card fan | designed | `fan` (country map cards from d3 world map) |
| two-tier serif lines | designed type | `say` / `end` |

## What we can't reproduce (and why)
- **Moving B-roll.** The references use real footage (news clips, product renders, drone shots). The pipeline
  only has stock stills, so we push slowly into stills. It reads calmer than the original.
- **Real article screenshots.** We never fake a publication; the clipping shows the speaker's own sentence under
  a neutral label.
- **Cut-out people over brand backdrops** (B&W Sam Altman over the OpenAI knot) — needs person photos + matting;
  skipped.
- **Text over the torso in face layout** is copied (it sits well below the chin); the reference's occasional
  caption over a guest's chest in B-roll is not.
- **Full-face captions mid-frame on the chin/neck** (listicle hook) — moved below the chin per the user's rules.
- Studio lighting/grade of the presenter shots is the footage itself; the demo clip is a phone selfie.
