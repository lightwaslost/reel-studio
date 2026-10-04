# pixel-diorama — reference analysis

Source: https://www.instagram.com/reel/DeFMo6Jscsb/ (720×1280, 23.7 s). Faceless AI-tool explainer
("Someone built a cute tiny pet that lives in your Mac notch and watches Claude for you…").

## Measured
- **Faceless, voiceover only.** No talking head at any point.
- **Loudness** −14.1 LUFS integrated, LRA 1.3 LU (dense, compressed VO + music bed, no silences > 0.3 s).
- **Title sections:** 8 taped titles in 24 s (≈ 3 s each): A TINY PET THAT WATCHES CLAUDE · STOP CHECKING YOUR
  TERMINAL · EVERY FILE, LIVE, IN YOUR NOTCH · 4 AI AGENTS, 1 TINY PET · APPROVE CLAUDE IN ONE TAP · NEVER MISS
  CLAUDE AGAIN · 100% FREE + OPEN SOURCE · COMMENT NOTCH.
- **Scene cuts** ≈ every 1.5–4 s (7 hard cuts); continuous subtle motion inside every shot (character bob, camera drift).
- **Captions** 1–3 words, each word its own orange sticker tile with cream slab-serif text, tiles slightly rotated,
  appearing word by word; band ≈ 76–80 % down the frame.
- **Title strip** cream paper, heavy black grotesk caps, two tape pieces at the ends, ≈ 3–5 % from the top.

## Look
- 3D clay/voxel renders with real lighting: navy wall with wainscot, bookshelf, night window, warm desk lamp,
  wooden desk. Soft shadows, slightly glossy rounded boxes.
- **Hero:** a blocky orange creature (box body, cream top, square black eyes, stubby legs) in front of an open laptop.
- **Sidekick:** a white rounded "pet" with dot eyes and pink cheeks perched in the laptop notch; blinks, sparkles.
- **The screen does the explaining:** terminal/editor UI with diff lines (red/green), a checklist ticking
  Read → Edit → Bash → Done, an approval dialog ("Claude wants to edit invoice.ts — Allow / Deny / Always"),
  a multi-agent dashboard, a counter badge.
- Later sets: creature in a blue armchair under a floor lamp with floating phone/inbox panels; wide room shot with
  "FREE / OPEN SOURCE" stamps and a comment box for the CTA.

## How the pack reproduces it
| Reference element | Pack |
|---|---|
| Voxel room, creature, pet, lamp light, shadows | Three.js (two layers, procedural rounded boxes) |
| Screen UI | HTML perspective-mapped onto the 3D screen each frame (matrix3d homography) |
| Floating panels | HTML panel (`slot: "panel"`) on sofa / wide sets |
| Taped titles, sticker captions, stamps, comment box | HTML + GSAP |
| Camera cuts + drift | shot list derived from phrase boundaries every 4.5–7 s; slow push + sway per shot |

## Not reproduced
- The reference's richer set dressing and per-shot bespoke props (floating Instagram cards, flying price tags).
- Its faster cut rate (1.5–4 s): this pack cuts every 4.5–7 s so screen UI stays readable on a 100 s explainer.
