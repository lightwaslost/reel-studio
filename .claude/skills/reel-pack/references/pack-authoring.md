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
| `STORYBOARD.md` | the grammar `/reel` follows to write storyboards for this pack |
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
- `chunkCaptions(..., { layoutAt })` splits captions at layout switches so a caption never rides into the next
  layout's face or graphics.
- Face crops: set the box per layout and `face.objectPosition` per video; check eyes-to-chin + headroom in stills.
  Wide/short boxes (e.g. product-dark `low`) trim the chin easily — check them on every new clip.

## 5. Sound
Auto cues per component type in `pack.json → sound.auto` at **−6…−14 dB** (cues at −24 dB were inaudible under the
voice). Verify by rendering a slice with the voice muted (ANALYSIS.md §4). Music intent at about −20 dB, ducked by render.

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
