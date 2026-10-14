# MG style packs — design spec (2026-10-14)

Turn the motion-design styles of [mg-styles-15](https://github.com/Vincentwei1021/mg-styles-15) (MIT, pinned at
`49052d80`) into `/reel` style packs, so a talking-head reel can be edited in those looks. Pilot four styles, learn
the conversion, then write it down as a reusable recipe for the other eleven.

## Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | What a style becomes | One full pack per style, with the usual talking-head grammar (`split` / `face` / `full` + one signature layout). The storyboard decides beat by beat where motion graphics play and where the face carries it. |
| 2 | Rollout | Pilot four, then batch. Pilot = site #1 Frame-by-Frame (`05-cel-boil`), #6 Shape Morph (`08-morph`), #9 Collage (`06-collage`), #13 Pixel Art (`20-pixel`). |
| 3 | The face | Always clean video. Styles live in frames, panels, captions, transitions and full-screen MG chapters. At most a light colour grade on footage; never pixelate, posterise, outline or cut out the face. |
| 4 | Sound | Vendor mgaudio. Each pack gets a committed SFX kit rendered by mgaudio, and the pack can ask for a music bed generated per reel. |
| 5 | Visual route | Hybrid. Captions, frames, layouts and simple pops are normal pack components (GSAP, seek-safe). The heavy look is the mg-styles drawing code, lifted into the pack as scenes redrawn on HyperFrames' `hf-seek` event. |

Why the hybrid: hyperframes@0.8.124 dispatches `hf-seek` (`detail: {time, waitUntil}`), and
`packs/pixel-diorama/runtime-three.js` already renders from it and reports readiness through
`window.__hf.buildReady`. That is the same contract as the mg-styles films (`window.renderAt(t)`), so their engines
run inside a pack with a refactor, not a rewrite. A native GSAP rewrite would lose the craft that makes the styles
worth having; pre-rendering MG clips with the mg-styles harness would mean two renderers and MG only as full-screen
cutaways.

## Layout

```
references/mg-styles-15/          clone at the pinned commit (gitignored, like all of references/); forks read it
vendor/mgaudio/                   NEW  LICENSE (MIT), CREDITS.md, requirements.txt, setup.sh
  mgaudio/                             the package (committed); nested so samples.py finds ../samples
  samples/                             VCSL CC0 samples, fetched by setup:audio (gitignored, ~55 MB)
  .venv/                               made by setup:audio (gitignored)
pipeline/
  lib/mg-engine.js                NEW  browser shim, classic script exposing window.MG
  lib/compose-kit.mjs             EDIT mgEngine(api) helper: copies engine files/assets, returns <head> HTML
  lib/media.mjs                   EDIT resolveSfx(projectDir, key, pack) + kit lookup; new generateMusic(slug)
  assets.mjs                      EDIT kit-aware SFX, sync placement, image rows by prompt/query/file, music cues + music-gen
  music-gen.py                    NEW  music/cues.json → music/bed.wav
packs/
  pixel-quest/  cel-boil/  shape-morph/  paper-collage/      NEW, each with the standard pack files plus:
    "engine": true in pack.json
    engine/*.js                   scenes lifted from the mg-styles demo source (header names source file + commit)
    engine/assets/                images, textures, JSON the scenes load (provenance logged in REFERENCE.md)
    sfx/kit.py, sfx/*.wav, sfx/index.json
    prepare.mjs                   paper-collage only (background removal for cutouts)
.claude/skills/reel-pack/
  references/rubric.md            NEW  reel-adapted jury prompt (Phase 0)
  references/mg-convert.md        NEW  the conversion recipe, written after the pilot (Phase 3)
```

## Units and interfaces

### `pipeline/lib/mg-engine.js` (browser, classic script → `window.MG`)
- **Register:** `MG.scene(name, { ctx: "2d" | "webgl2" | "svg", preload?: async (MG) => state, draw(target, t, row,
  box, state) })`. `target` is a 2D context, a WebGL2 context (created with `preserveDrawingBuffer: true`) or an SVG
  root. `preload` runs once per scene and loads everything the scene needs (images, JSON, fonts via
  `document.fonts.load`); `MG.url(file)` → `assets/mg/<file>`.
- **Markup** a component emits: `<canvas class="mg" data-mg-scene="questLog" data-mg-start="12.40"
  data-mg-end="16.10" data-mg-row='{…}'></canvas>` (or `<svg class="mg" …>`). Absolute reel times. These are
  deliberately **not** `data-start` / `data-duration`: HyperFrames treats every `[data-start]` as a timed clip.
  The element sits inside its chapter's normal timed clip, so HyperFrames still controls its visibility.
- **Size:** backing store = layout box × `devicePixelRatio`, set once after preload (layout boxes are fixed per
  layout). Pixel scenes may ask for a fixed internal size via `MG.scene(..., { internal: [180, 320] })`; the shim
  then upscales with `image-rendering: pixelated`.
- **Ready:** the shim sets `window.__hf.buildReady["mg"] = Promise.all(preloads + document.fonts.ready)`, as
  pixel-diorama does for its own key.
- **Draw:** on every `hf-seek` (`e.detail.time`), for each `.mg` element: outside `[start, end)` → clear and skip;
  inside → `draw(target, time − start, row, box, state)`. Draws are synchronous and must render the whole frame
  from `t` alone: no state carried between calls except what `preload` returned, and seeded random only
  (`MG.random(seed)`). `MG.steps(t, fps)` quantises time for on-2s / 12 fps / 6 fps motion.
- **Errors:** a throwing scene is caught per element, painted as a magenta error tile, and reported with
  `console.error("MG_ERROR …")`. `hyperframes check` turns console errors into error-severity findings and
  `render.mjs` already refuses to render unless check passes, so a broken scene blocks the render. The tile makes
  it visible in stills too. Phase 0 confirms check seeks inside MG windows.
- **Sizing:** boxes are measured with `offsetWidth/offsetHeight` (unaffected by GSAP transforms). For `webgl2`
  scenes `internal` sizes the source framebuffer, not the canvas, so a CRT shader can upscale at full resolution.
- **Early seeks:** an `hf-seek` that arrives before preloads finish calls `e.detail.waitUntil(ready)`.

### `compose-kit.mjs → mgEngine(api)`
Returns the `<head>` HTML to pass as `page(api, { head })`: the shim, then each `packs/<p>/engine/*.js` in file-name
order, all copied to `out/assets/mg/` and loaded with `<script src>`. It copies `engine/assets/**` to
`out/assets/mg/`. Packs that write their own page instead of calling `page()` include the returned string in their
`<head>` themselves. A pack without `"engine": true` never calls it.

### Sound: `media.mjs`, `assets.mjs`, `music-gen.py`

**SFX kit lookup.** `resolveSfx(projectDir, key, pack)` checks `packs/<pack>/sfx/index.json`
(`[{key, file, sync, gainOffsetDb, description}]`) first, then today's HyperFrames lookup. A kit hit returns
`{path, sync, gainOffsetDb, provider: "pack kit (mgaudio)"}`; a library hit has `sync: 0, gainOffsetDb: 0`.
Ledger ids for kit sounds are `sfx:<pack>:<key>`, so they never collide with library sounds of the same name.

**Kit levels.** Offsets must keep `gainDb + gainOffsetDb ≤ 0` (`build.mjs` caps volume at 1). mgaudio normalises SFX to about −18 dB short-term; library SFX are not normalised the same way.
`gainOffsetDb` per kit sound is calibrated once in Phase 1 (voice-muted slice, kit cue vs a library cue at the same
`gainDb`) so the pack's usual −6…−14 dB gains land at the same perceived level. The final gain is
`cue.gainDb + gainOffsetDb`.

**Sync point.** `assets.mjs` keeps the existing de-dupe (`minGap`) on the visual time, then writes
`at = visualAt − sync` (clamped at 0, with a warning) and `visualAt` into `audio.json`. `build.mjs` already reads
`at` as the start time, so it doesn't change.

**Music.** `want = sb.audio?.music === undefined ? pack.sound.music : sb.audio.music` (unchanged).
- `want === null` → no music (unchanged).
- `want.generate` present → generate, below. A storyboard that sets its own `audio.music: {intent}` without
  `generate` uses the existing intent lookup.
- Generation failure or missing venv → warn and fall back to `want.intent` through the existing lookup, so packs
  with `generate` must also set `intent`.
- `audio.json.music` keeps the shape render needs, `{path, gainDb, duck: true, intent}`, plus `generated: true`.

Generation is a separate `generateMusic(slug)` in `media.mjs`; `resolveMusic(projectDir, intent)` is unchanged and
remains the fallback.

**Order in `assets.mjs`:**
1. resolve every SFX cue, explicit and `pack.sound.auto`;
2. compute layout segments with `layoutTimeline({sb, D}, pack.layoutDefaults)`. Every engine pack declares
   `layoutDefaults: {inChapter, between}` in `pack.json`, and its `compose.mjs` reads the same object, so the music
   sees exactly the layouts the page renders;
3. write `music/cues.json = {duration, hero, hits: [visualAt…], segments: [{start, end, layout}], generate}`;
4. call `music-gen.py`;
5. write `audio.json`.

**`music-gen.py <slug>`** reads `projects/<slug>/music/cues.json`, writes `music/bed.wav` (−14 LUFS, like library
tracks; `render.mjs` applies `gainDb`, ducks under the voice and masters) and prints
`{path, recipe, bpm, key, drop, cached}`.
- `generate` = `{recipe, key?, bpm?, prog?, flavor?, energy: {<layout>: 0..1}, default: 0.4}`. The energy map is
  per pack because layouts mean different things per pack (e.g. pixel-quest `full` = MG scene, energy 0.8).
- `drop` = `hero` if set, else the start of the first segment with energy ≥ 0.7, else the recipe default.
- `hits` = the hero time plus chapter-start cues only (fitting every cue over 60–90 s to an 8th-note grid gives
  a large fit error).
- `energy` curve = segment energies, with 0.6 for the last segment to the end.
- seed = slug.
- **Reel lengths 15–90 s.** One pass with the energy curve for the first version. Phase 0 renders 30, 60 and 90 s
  beds for each pilot recipe. If any reads as a drone (no section change for > 20 s), the fallback is fixed now:
  split the reel into acts at segments with energy ≥ 0.7, generate one bed per act with its own drop, and
  crossfade on bar lines.
- **Cache** key = hash of `cues.json` + the vendored mgaudio tree hash; stored in `music/bed.json`. Timeout
  300 s. `setup:audio` warms numba's JIT cache by rendering one 10 s bed per pilot recipe.

**`sfx/kit.py`** runs with the vendored venv and writes `sfx/*.wav` (48 kHz, 24-bit) and `sfx/index.json`
(including `sync`). The outputs are committed, so reels never need Python for SFX.

### Packs

Every pack keeps the standing rules: a caption band per layout budgeted for two lines, captions never over the
face or any element, cropped faces eyes-to-chin with headroom, only facts the speaker said.

| pack | engine lifted from | signature layout / face | components (new types) | captions | sound |
|---|---|---|---|---|---|
| `pixel-quest` | `demos/20-pixel/film.js` (indexed frame + WebGL2 CRT pass → `ctx: "webgl2"`) | `split` MG panel at fixed internal px, integer-scaled; face in a chunky 8-bit window frame | `quest` (list as quest log), `levelup` (stat + coin burst), `item` (chest reveal for a product/tool), `scene` (sprite hero over parallax, `full`) | captions **are** the RPG dialog box (typewriter + blip); no separate dialog component, so nothing else competes for that band | `chiptune`; kit: blip, coin, jump, chest, levelup |
| `cel-boil` | `demos/05-cel-boil/js/engine.js` + `scene.js` | paper ground; face in a hand-inked boiling frame; motion on 2s | `doodle` (keyword as boiling ink icon), `title` (boiling hand lettering), `burst` (cel FX on a stat), `poof` (chapter transition) | hand-lettered, slight boil | `variety` (`flavor='bouncy'`; the film's jazzy cue was hand-arranged, not a recipe); kit: strike, pop, poof, sparkle, fwoosh |
| `shape-morph` | `demos/08-morph/index.html` (its own `resamplePoly`/`alignTo` polygon morph; no flubber) | `chain`: one hero shape morphs through the reel's key nouns on the words that name them | `morph` (icon chain from storyboard keywords), `wipe` (colour-field chapter change), `stat` (number morphs out of the previous shape) | geometric sans | `future_bass`; kit: pitched whoosh per morph, pluck |
| `paper-collage` | `demos/06-collage/index.html`; halftone and scissor edge ported from `demos/06-collage/work/prep.py` to canvas inside the engine | kraft/newsprint page; face as a taped photo with a white border (a frame, not a cut-out); 12 fps stepped elements with ±2 px jitter | `cutout` (B-roll/object image → halftone sticker), `headline` (red/black constructivist diagonal), `clipping` (newsprint scrap), `hand` (manicule) | typed-label strips | `lofi` (`flavor='boombap'`, `keys='piano'`, `vinyl=True`, as the film used); kit: scissors, tape, slap, rustle, crackle |

- **shape-morph icons:** Phosphor icons, `fill` weight (MIT), vendored as SVG paths in `engine/assets/`. They're
  already filled shapes, so they go straight into the lifted polygon morph, split into outer contour + holes
  per subpath (as 08-morph does for glyphs) and sampled with `getPointAtLength`; no stroke outlining and no extra
  library.
- **Image rows in new components:** `assets.mjs` resolves images only for `type: "image"`. It is changed to
  resolve any row that carries `prompt`, `query` or `file` (same providers, same ledger), so `cutout` and `item`
  rows get images without forks touching the pipeline.
- **paper-collage cutouts:** `prepare.mjs` removes backgrounds with `npx hyperframes@0.8.124 remove-background`
  (accepts jpg/png/webp, writes png), caching to `projects/<slug>/media/cutouts/`. No Python on this path; the
  halftone is drawn in the engine.
- **Layout meanings** (the names mean different things in older packs): in all four engine packs `face` = the
  face fills the frame inside the pack's frame treatment, `split` = MG panel over the face, `full` = full-frame MG
  with the face hidden. `layoutDefaults = {inChapter: "split", between: "face"}`.
- Pack names are working names.

### Storyboard additions
Optional top-level `hero` (seconds, cut timeline): the reel's peak moment. Used for the music drop; packs may also
key a hero MG beat to it. Documented in `.claude/skills/reel/references/examples.md` and each pack's
`STORYBOARD.md`.

## Build order

**Phase 0: shared infrastructure** (main session; forks never edit `pipeline/*`)
1. Clone mg-styles-15 at `49052d80` into `references/mg-styles-15/`.
2. Vendor mgaudio's code into `vendor/mgaudio/` with LICENSE and CREDITS.md. `npm run setup:audio` creates the venv,
   installs `requirements.txt` (mgaudio's own imports only, at the versions the source pins: numpy, scipy,
   soundfile, numba, pedalboard, pyloudnorm, librosa, matplotlib; not the asset-prep deps opencv/rembg/pillow),
   copies the samples from the pinned clone into `vendor/mgaudio/samples/` and warms the JIT.
3. `mg-engine.js` + `mgEngine(api)`. **Prove it first** with a throwaway
   test pack: one 2D scene with an async preload (an image and a font) and one WebGL2 scene. It must pass
   `hyperframes check`, give correct `snapshot`s seeked out of order, and render the same frames twice.
4. The sound changes in `media.mjs` / `assets.mjs`, `music-gen.py`, the `hero` field; the 30/60/90 s bed test.
5. `rubric.md`: the mg-styles jury adapted to reels. Same seven dimensions and 1–10 scale. The spec check becomes
   our output spec (1080×1920, 30 fps, −14 LUFS, −1 dBTP), plus a hard fail for the face/caption rules. Input:
   stills, a 0.5 s contact sheet and motion strips of the fastest moves.

**Phase 1: `pixel-quest` alone.** Simplest look (integer pixels, stepped time) but it exercises WebGL2, the kit
calibration (`gainOffsetDb`) and the bed. Measure render time per reel-second against a non-engine pack.

**Phase 2: `cel-boil`, `shape-morph`, `paper-collage` in parallel forks** via `references/fork-prompt.md`, extended
with: the mg-styles source path, the style's prompt (its Signature features are the fidelity checklist), Phase 1's
notes, the jury step and one revision round. Each fork owns only `packs/<name>/` and reports pipeline changes it
needs for the main session to apply.

**Phase 3: recipe and publish.** Write `mg-convert.md`: the engine refactor pattern (film timeline → per-row
scenes with preload), layout choices, sound mapping and the gotchas found. Publish the four packs to the gallery
and copy the demo renders to `~/Downloads/reel-styles/`. A `--from-mg` mode for `/reel-pack` belongs to the later
batch of eleven, not this spec.

## Testing / done criteria (per pack)
- The shared demo project renders end to end with `/reel --pack <name>` (build + final render, `hyperframes check`
  with no errors, no `MG_ERROR`).
- **Determinism:** two renders of the same 3 s slice are byte-identical in the video stream, or ≥ 50 dB PSNR if the
  GPU path makes that impossible (record which). Stills seeked out of order equal stills seeked in order.
- **Stills check:** face clean and fully visible in every layout; no caption over the face or any element; MG
  panels not blank or magenta; no fallback fonts.
- **Sound:** on a voice-muted slice, every SFX cue is audible and on its visual hit (±1 frame); the bed is audible,
  ducked under speech, and has no section > 20 s without change; the final is at −14 LUFS ±1 and ≤ −1 dBTP.
- **Fallback:** with the venv removed, the reel still builds with intent-lookup music and a warning.
- **Jury:** style_fidelity ≥ 7 after one revision round; remaining gaps listed in the pack's `REFERENCE.md`.
- Render time per second of reel recorded in `REFERENCE.md`.

## Licences and provenance
- mgaudio and the mg-styles engine code are MIT: keep the notice in `vendor/mgaudio/LICENSE` and a header comment in
  each `engine/*.js` naming the source file and commit. VCSL samples are CC0.
- **Every non-code asset copied from mg-styles** (textures, images, glyph data) gets a row in the pack's
  `REFERENCE.md`: file, original source, licence. mg-styles documents only the paper texture, photos, HDRI and
  map data as CC0/PD, and the glyph outlines as OFL. Assets generated by the repo's own scripts (e.g. cel-boil's
  `tools/gen_paper.py`, `gen_dust.py`) count as "made for this project" (MIT) and may be regenerated with those
  scripts. Anything else whose licence isn't stated (e.g. the shared grain and washi textures) is **not copied**:
  regenerate it procedurally or use a CC0 replacement.
- Fonts (e.g. Caveat, Outfit; the mg-styles repo doesn't include them) are fetched as OFL with
  `.claude/skills/reel-pack/scripts/fetch-font.mjs`. Collage source images must be CC0/public domain.

## Cost
Packs cost about USD 3–8 each in tokens (measured for `/reel-pack`), so roughly USD 15–35 for the pilot plus
Phase 0. Canvas-heavy packs render slower; Phase 1 measures it.
