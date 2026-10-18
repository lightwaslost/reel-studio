# Pack authoring — contract and gotchas

Read this before writing a pack. It is what the six existing packs had to discover the hard way.

## Contents
1. Files a pack has
2. The compose API
3. Seek-safe motion rules
4. Captions and faces
5. Sound levels
6. Gotchas from past packs

## 1. Files
Start from `scripts/new-pack.mjs` (copies `assets/pack-template/`, a working two-layout pack):

| file | role |
|---|---|
| `pack.json` | canvas, theme tokens, fonts, layouts (face box + caption band per layout), pacing (incl. `captionMaxWords`), motion, `sound` (`auto` cues + `music` intent), `components`, `gallery` |
| `components.mjs` | `export const components = { type(row, ctx) → html }`; motion is declared with `data-in` / `data-anim` |
| `compose.mjs` | optional; owns the page. Use `pipeline/lib/compose-kit.mjs` (fonts, layout timeline, caption chunking, page shell) |
| `runtime.js` | browser; builds ONE paused GSAP timeline from data attributes; registers `window.__timelines["reel"]` |
| `styles.css` | all colours via theme tokens |
| `prepare.mjs` | optional; slow media prep run by `build.mjs` before compose (must cache its outputs) — e.g. person matte |
| `STORYBOARD.md` | the grammar `/studio` follows to write storyboards for this pack |
| `REFERENCE.md` | the measured analysis (template provided) |
| `fonts/` | OFL woff2 via `scripts/fetch-font.mjs` |

## 2. The compose API (`compose(api)` → full HTML string)
`slug, dir, out, sb, pack, brand, words, D, warnings, ctx, components, chaptersHtml, chunks, captionsHtml,
sfxHtml, fontFaces, tokens, esc, norm, round, readPackFile(f), packDir, chapters[{id,start,end,layout}]`.
- `chaptersHtml` = every chapter rendered with your components (timed `.chapter` clips) and actions applied.
- `ctx.logo(item)` → resolved logo path or null; `ctx.asset(id)` → copied ledger asset (images); `ctx.pack`, `ctx.brand`.
- `sfxHtml` must be included in the page (the kit's `page()` does this) or the sound cues vanish.
- Any array-of-objects field on a row (`items`, `chips`, `cards`, …) is treated as a timed sub-list by build,
  assets and stills — name sub-lists freely.

## 3. Seek-safe motion (HyperFrames renders by seeking to each frame)
- One paused timeline; every tween placed at an absolute time; `fromTo` for entrances.
- Never tween a timed `.clip`'s visibility; animate a child or an untimed wrapper (`#face`, `#stage`).
- Layout switches: `tl.set` / short `tl.to` on untimed wrappers at the switch time.
- No `Date.now()`, unseeded random, `repeat: -1`, or callbacks that toggle classes (they don't fire reliably on seek).
- Three.js: root needs `data-duration`; render from the seeked time; vendor the library under the pack
  (see `packs/pixel-diorama`).

## 4. Captions and faces (the user's hard rules)
- Each layout gets its own caption band. **Budget two lines**: `capTop + 2 × font-size × line-height` must stay
  above the face box / below the graphics. The template originally overlapped the face on a two-line wrap.
- **Platform safe box: x 60–940, y 220–1480** on 1080 × 1920 (creator rule, 2026-10-18). Reels, TikTok and
  Shorts draw their header over the top 220 px, username / caption / audio / nav over the bottom 440 px and the
  like column over the right 140 px. Every layout's zone, caption band (as built: the `.cap` left/right from
  styles.css, `capTop + capLines × line height`) and face print (its rotated bounding box) must sit inside it,
  and must not overlap each other. Paper, texture, page tints and full-frame footage may bleed. Engine scenes take
  sizes from the zone, never from 1080 or 960 (grid-collage hardcoded both: hop slots, logo and cut-out sizes, the
  map's projection box). Rubber stamps ≤ 780 px wide so the −8° tilt stays inside 880. Check:
  `node pipeline/verify.mjs --safe-packs` (or the `safe` leg on a reel). grid-collage is the reference:
  split zone 60,220 880 × 590 · captions 830–990 · face print 800 × 444 at 100,1016 (−1°, bottom edge ≈ 1467);
  full zone 60,220 880 × 1070 · captions 1312–1472.
- `chunkCaptions(..., { layoutAt })` splits captions at layout switches so a caption never rides into the next
  layout's face or graphics.
- Face crops: set the box per layout and `face.objectPosition` per video; check eyes-to-chin + headroom in stills.
  Wide/short boxes (e.g. product-dark `low`) trim the chin easily — check them on every new clip.

## 5. Sound
Auto cues per component type in `pack.json → sound.auto` at **−6…−14 dB** (cues at −24 dB were inaudible under the
voice). Verify by rendering a slice with the voice muted (style-analysis.md §4). Music intent at about −20 dB, ducked by render.

## 6. Gotchas from past packs
- **Stills land in the wrong shot** for packs with camera cuts or many layouts — give rows explicit `at` and check
  the tiled stills against the storyboard (pixel-diorama, product-dark).
- **Maps of countries with overseas territories** now fit the mainland automatically; still avoid single-country
  maps for tiny countries without a label.
- **Stock stills** arrive letterboxed or with ID strips — `assets.mjs` trims letterboxing; overscan 2–3 % hides strips.
- **Heavy blur/gradient layers** slow renders; HyperFrames warns past ~40 — keep under ~25.
- **Fonts HyperFrames can't find** are auto-fetched during `check` (slow, surprising) — only declare faces you use.
- **Logos**: Wikidata rate-limits bursts; provide `wikidata` names for ambiguous brands and `domain` as fallback.
  Shin-Etsu has no logo on Wikidata (monogram).
- **Faceless packs** still need the voice: the kit's `page(api, { faceless: true })` keeps `#voice`.

## 7. Engine packs (MG styles lifted from mg-styles-15)
Packs converted from `references/mg-styles-15` (see `references/mg-convert.md` once written; spec
`docs/specs/2026-10-14-mg-style-packs-design.md`; working example `packs/pixel-quest`).
- `"engine": true` in pack.json → `page()` loads `pipeline/lib/mg-engine.js` + `packs/<p>/engine/*.js` (file-name
  order, classic scripts) + `engine/assets/**` into `build/assets/mg/` (`MG.url(file)` → that path).
- Register scenes: `MG.scene(name, { ctx: "2d"|"webgl2"|"svg", preload: async (MG) => state, draw(target, t, row, box, state) })`.
  `draw` must render the WHOLE frame from `t` alone (seeded random only; `MG.steps(t, fps)` for stepped motion).
  `preload` loads images/JSON/fonts (`document.fonts.load`) — the film sources use top-level `await`/`fetch`,
  which classic scripts can't: move all of it into `preload`.
- Components emit `<canvas class="mg" data-mg-scene="…" data-mg-row="${esc(JSON.stringify(row))}">` (double-quoted,
  escaped — rows contain apostrophes). Never `data-start`: HyperFrames treats it as a clip. Without
  `data-mg-start/end` the canvas spans its chapter's window and `box.start` = chapter start, so a scene can open
  before the row's `at` and land its key moment on `at − box.start`.
- Size the framebuffer from the box (`box.h * IW / box.w`), not a fixed `internal`, so split panels and full
  frames share one scene.
- `hyperframes check` does NOT see errors thrown inside hf-seek handlers. The shim paints a broken scene magenta;
  `render.mjs` snapshots every MG window first and refuses to render if it finds magenta (`pipeline/lib/mg-gate.mjs`).
  During development, `snapshot --at …` inside each window is the fastest check.
- Determinism holds: snapshots seeked in reverse order are pixel-identical (PSNR ∞) to forward order.
- Layout defaults go in `pack.layoutDefaults` and compose.mjs passes them to `layoutTimeline` — assets.mjs reads
  the same object for the music, so segments match what renders.
- Sound: `sfx/kit.py` (run with `vendor/mgaudio/.venv/bin/python`) renders the pack's one-shots and levels each to
  −16 LUFS max short-term, peak ≤ −1 dBFS (the HyperFrames library is inconsistent: pop −21, whoosh −15,
  impact −4). Name files `<pack>-<key>.wav` (build copies cues by basename). `sound.music.generate` gives a
  per-reel mgaudio bed; music-gen opens the bus filter/level on high-energy layouts (recipes alone stay flat).
  Sound names per style: `vendor/mgaudio/mgaudio/recipes/__init__.py` → STYLES; functions in `sfx.py`, `chip.py`.
- Render cost: the probe (two simple scenes, 101 s, 540p preview) took 217 s; pixel-quest numbers in its REFERENCE.md.

### 7.1 The move library, carries and the camera (`pipeline/lib/motion.js` → `window.MOV`)
Every engine page loads `motion.js` after the shim and before the pack's engine files. All moves are pure functions
of absolute time (seconds) that return numbers — use them instead of hand-rolled easing, so packs share one feel and
everything stays seek-safe. Tests: `pipeline/test/motion.test.mjs`.
- curves: `ease.{sineInOut, cubicOut, cubicInOut, expoOut, expoIn, expoInOut, backOut}`, `spring(tau, {zeta, omega})`
  (ζ < 1 overshoots), `steps(t, fps)` for stop-motion packs, `hash` / `rng(seed)` (never `Math.random`).
  Snaps (`expoOut`) and springs land; one soft S-curve everywhere makes every move the same.
- enter: `wordRise`, `popIn`, `liftOut`, `maskRise`. contact: `impact` (squash + ring-out), `shake(t, tHit)`.
- **carry** (the next beat grows out of this one): `morphRect` (one rect becomes another), `iris` (a disc opens
  from a point until it covers the frame), `zoomThrough` (log-space push until a target fills the frame),
  `hop` (an arc between two points — land it with `impact`), `gather` (many fold into one).
- **camera**: `camera(t, keys)` (zoom interpolated in log space), `view(cam, depth)` → a 2D matrix for a layer at
  `depth` (0 = focus plane; +farther moves/zooms less; −nearer more), `dof(depth, focus)` → blur px,
  `operator(t, {rests})` → a slow hand-held float that is exactly zero inside declared rests, `project(M, x, y)`.

**Carry, don't replace.** A reel where every chapter is a fresh slide reads as a slideshow even with good rhythm.
At chapter boundaries that matter, something on screen should survive and move into the next beat. Storyboard:
a chapter's `carry: {from: "<row id of the chapter before>", move: "hop" | "iris", until?, dur?}` (boundary =
this chapter's start). Proving ground: `packs/grid-collage/engine/30-carry.js` — the source row holds still at
its chapter's end (no exit flip) and a whole-reel carry canvas takes it from exactly its rest rect (the same pure
`restGeom` the object scene uses, so the hand-off is pixel-continuous): `hop` collects the beat's examples as
small labelled stickers in the top corners until `until`; `iris` opens a yellow disc from the object onto the
boundary and drains it from the centre into the next beat. Carry layers must sit above the chapters AND the face
(z-index), or the move happens behind the content. Bare cuts stay right for bursts of hits and the end card.

**Rests are still.** Give the frame at least one near-still stretch; a camera that never stops (or a push in every
hold) reads as restless. Keep `operator` amplitudes to a few px, zero in rests.

**Parallax (the "Vox documentary" move).** One coherent scene split into depth layers (generate each layer
separately — far plate, mid, near framing objects on white → cut out), one camera through `view(cam, depth)`,
`dof` by distance from the speaker's plane, foreground only at frame edges (never over the face or hands), the
speaker graded to the scene's light, text the viewer must read capped at ~1 px blur. Worked example:
scratchpad parallax test (study / fab variants) — `~/Downloads/mg-packs/5-cutout-test/parallax-v2.mp4`.

### 7.2 Story set pieces — build what the story needs, don't force reuse
A pack's canonical blocks (logos, map, stat, list…) cover recurring beats, but a reel built only from them reads
as "the same cards again" (openai-spy: 12 separate cards, carry 0.14 — the user: "a lot of components look
reused"). Before storyboarding, name the story's 1–2 SET PIECES — a persistent structure the beats hang on:
an evidence board that grows (investigations, news), a chat window (anything about prompts/AI), a CCTV monitor
(surveillance, security), a timeline strip (dated events), a receipt / price tag (money), a phone or desktop
UI (apps). Beats then *add to* the set piece (pin, type, scrub, stamp) instead of replacing each other, which
carries every boundary for free.
- Build a set piece as a pack block when the pack lacks it, in the pack's own material language, and add it to
  the canonical list (`pipeline/lib/blocks.mjs`) and the gallery's Blocks page so other packs can follow.
- A new block is not "reuse debt": prefer a purpose-built piece over bending a generic card to fit.
- Vary layouts inside the set piece: face-only rests, full-frame reveals, the speaker as a cut-out on the piece.
- Proof (openai-spy v2, grid-collage `board` + `chat` + `cctv` + `pricetag` + `timeline`, engine/40-setpieces.js):
  the same 43 s story went from carry 0.14 (12 cards) to 0.60 with one growing evidence board, and the user
  called it "nice". Watch for: a tight follow-camera crops board text at the edges (keep ~8% margin around the
  framed item); a set piece's last beat needs ≥ 1 s on screen before its chapter flips away.
- Gallery: new blocks go to `pipeline/lib/blocks.mjs` (canonical list) and get demo clips via
  `node pipeline/gallery-blocks.mjs --demo <slug> --pack <pack>`; entries remember their demo reel, clip files are
  named per block id, so a run only fills ids no other demo holds (`--replace` overrides); review the blocks.json
  diff. A sample on a new demo: `node pipeline/gallery-sync.mjs --demo <slug> --pack <pack>` (other packs keep theirs;
  add the demo's label to `DEMOS` in `gallery/lib/packs.ts`). Set pieces nested inside a board row are not candidates; add their entries by hand. Deploy: build `gallery/`, `npx vercel deploy --prod`.


## Open pack issues seen at G0 (2026-10-15, chips tests)
- cyber-hud: light-coloured logos (Applied Materials) wash out on the plate; bottom-row item labels run together;
  long names ("NETHERLANDS") overflow chain boxes; the map title can sit under the land drawing.
- paper-collage: `breakText` (STOP stamp) has no position option and can cover a chain card.
- pixel-quest: light-blue logos dither to near-invisible on white (Applied Materials, Tokyo Electron).
- infographic-build: transparent library cut-outs in `image` rows render on black; rows stack, so stills repeat.

## Open work: packs outside the platform safe box (2026-10-18, `verify.mjs --safe-packs`)
grid-collage passes. Every other pack fails and needs its geometry re-laid inside x 60–940, y 220–1480:
- archive-doc: split face print to y 1750; captions run to x 1010 and, in face/full, below 1480; face print from y 170.
- cel-boil: split face 60–1020 to y 1852; captions to x 1010, face/full captions below 1480.
- cinematic-trend: zone from y 90 to x 990.
- cyber-hud, pixel-quest: face 18–1062 to y 1902; captions x 30–1050; face-layout captions below 1480.
- editorial-broll: paper box y 150 to x 1010; caption pills have no x in styles.css (check by eye), split pill overlaps the paper box.
- infographic-build: face from y 96 to x 972; zone to x 980 and y 1520; caption bands to x 1020 / 990.
- paper-collage: same old geometry grid-collage had (zone from y 150 to x 1020, face to y 1764, captions to 1764).
- pixel-diorama: caption band to x 1020 and y 1548.
- product-dark: zones from y 110; `low` / `half` faces to the bottom edge; caption x unknown; `half` caption overlaps face and zone.
- shape-morph: face 60–1020 to y 1872; captions to x 1010 and below 1480; `full` caption overlaps the face.
- sketch-split: caption x unknown (full width assumed).
- split-broll: split face is full-width to the bottom; captions to x 1020; full/list captions at 1690.
- sticker-explainer: face 60–1020 to y 1866; captions to x 1020 and below 1480.
- vlog-series: captions at 1560–1734 (bottom UI) and to x 990.
