# product-dark — reference analysis

Three references, one family: dark product/dev-tool explainers where the frame keeps switching between the
speaker, graphics, and both, with kinetic type that pairs a heavy grotesk with italic-serif accent words.

## 1 · Kelano — "Claude skills that edit my videos" (X, 49 s) → theme `lime` (default)
https://x.com/kelanoo/status/2105702338451345762
- Charcoal `#151515` + faint 72 px square grid + vignette; one lime accent `#C6F04A`; off-white text.
- Three layouts alternating every ~2–4 s: `split` (graphic top, rounded face card ~24 px radius in the
  bottom ~40 %), `fullFace` (1.3× punch-in), `graphicOnly`. 26 scene changes in 49 s (~1 per 1.9 s).
- Captions 1–3 words, hard swaps; italic serif (Instrument Serif) for emphasis words; dark pill only over footage.
- Components: before/after cards, title chip, connector panel, chat mock, inspector cards with leader
  lines, website scroll captures, kinetic type (strike → italic serif → heavy grotesk with lime period),
  comment-box CTA where the keyword types in.
- Continuous bed under voice, −17 dB mean, −1.1 dB peak.

## 2 · Dd_RQL7FjxY — Claude Code lead finder (Instagram, 39 s) → theme `black`, layouts `half` / `board`
https://www.instagram.com/reel/Dd_RQL7FjxY/
- Measured: 39.0 s, 15 scene cuts (~23/min, avg shot 2.4 s), −14.0 LUFS integrated, LRA 2.5 LU, no silence
  below −45 dB (continuous bed). Never full-face.
- Background pure black `≈#0A0A0A`, no grid, no glow. UI cards `≈#151515`, 1 px white-10 % border, ~24 px radius
  at 1080 width. Green `≈#3EE07A` for good numbers and the hero price; red for cancelled plans / totals.
- Two layouts only:
  - **half** — UI card in the top ~38 % (y≈190–980 at 1080×1920), speaker fills the lower half edge to edge;
    caption is a **white pill with black text** (~44–46 px) sitting on the seam above the face.
  - **board** — UI card up top, no face, **big centred caption** (~84–88 px, white, semibold) at y≈1110 with
    italic-serif accent words ("every *dentist*", "*directly*", "the *skill*").
- Components seen: dark map with red dot cloud + counter header; connector diagram (tool tile — cable —
  Claude tile with green check); terminal window typing a prompt; tool list with per-call prices;
  **metric dashboard** (953 / 713 / 378 with green/blue progress bars counting up); **odometer price**
  ($0.00 → $3.75, green glow); **subscription list** (Apollo $99, Clay $185, red monthly total, "Cancel plan"
  buttons, strike to $0); SKILL.md file card typing markdown; comment CTA (white input "LEADS", Post, hearts,
  "Comment *"LEADS"*" with blue italic serif keyword).
- Captions 1–3 words, hard swaps synced to word onsets; accent colour (green) on numbers like "three minutes".

## 3 · DeFA2xsFZck — Claude Code /doctor (Instagram, 39 s) → themes `green` + `paper`, layout `low`
https://www.instagram.com/reel/DeFA2xsFZck/
- Measured: 39.0 s, 7 hard cuts (face↔graphic) but a new graphic beat every ~1.5–2 s; −14.1 LUFS, LRA 2.8 LU,
  continuous bed.
- **green** theme: black with a soft green radial glow from the top centre (`≈#0E3B12 → #000`), huge white
  heavy grotesk + **green italic serif** accent (`≈#36E64F`): "Make Claude Code faster by *deleting* rules",
  "Claude / *Code*" at ~180–190 px, italic-serif caps kicker "*JUST FIXED*" / "*IT'S CALLED*" (~54–60 px),
  a glowing rounded app-icon tile (~200 px, ~44 px radius).
- **low** layout: graphics over the top ~65 %, **wide face card at the bottom** (x≈72, w≈936, top at y≈1384,
  ~42 px radius, bleeding to the frame bottom), big white caption (~84 px) between them at y≈1250.
  Plus full-face shots with the caption on the chest (y≈1400) and graphic-only beats.
- Components seen: glowing "−80%" odometer with caps label, source line and a tilted lime sticker
  ("CODING SCORES HELD"); terminal (`> /doctor` in a green block); **icon tiles** (glowing rounded squares with
  caps labels, stacking like a checklist: UNUSED SKILLS / CLAUDE.MD / WASTED TOKENS); thumbnail card of the
  full video; CTA "Comment" + green pill keyword "YETI" + chevron.
- Mid-video **theme switch to paper**: off-white `≈#F2EFEA`, orange-red `≈#E8553A` giant number ("10,700
  TOKENS EVERY SESSION"), a waffle grid filling red ("25 NEVER USED"), a document card with red rules being
  crossed out, a tree diagram (CLAUDE.md → skill chips), black caption text. Then back to green for the CTA.

## What the pack reproduces
| Feature | Where |
|---|---|
| lime / green / black / paper themes, per-storyboard and per-chapter switching | `pack.json → themes`, `sb.theme`, `chapter.theme` (runtime tweens the CSS tokens) |
| green radial glow, grid on/off per theme | `.bg-glow`, `--gridOn` |
| `low`, `half`, `board` layouts (+ original `split`, `fullFace`, `graphicOnly`) | `pack.json → layout.layouts` (per-layout face crop `face.pos`) |
| caption styles `plain` / `pill` / `big` / `white` per layout, big ones capped to one line | `layout.captionStyles`, compose chunker |
| two-tone headline with italic-serif kicker + glowing icon tile | `headline` |
| glowing icon tiles (list or grid) | `iconTiles` |
| dashboard metric bars with count-up | `metricBars` |
| subscription / price list with strike and red total | `priceList` |
| typing terminal | `terminal` |
| glowing hero number + source + tilted sticker | `stat` (`glow`, `source`, `sticker`) |

## Not reproduced
- Odometer digit-roll (digits count up smoothly instead of rolling per digit).
- Red dot-cloud map, connector diagram, SKILL.md card, thumbnail card, waffle grid, crossed-out document card,
  tree diagram — none fit the chips demo; candidates for the next pass.
- Hearts/likes animation on the comment CTA.
