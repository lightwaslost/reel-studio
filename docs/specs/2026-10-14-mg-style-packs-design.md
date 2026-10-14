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
| 5 | Visual route | Hybrid. Captions, frames, layouts and simple pops are normal pack components (GSAP, seek-safe). The heavy look is the mg-styles drawing code, lifted into the pack as canvas/SVG scenes redrawn on HyperFrames' `hf-seek` event. |

Why the hybrid: HyperFrames dispatches `hf-seek` with the frame time, and `packs/pixel-diorama/runtime-three.js`
already renders from it (`addEventListener("hf-seek", e => renderAt(e.detail.time))`). That is the same contract as
the mg-styles films (`window.renderAt(t)`), so their engines run inside a pack with a refactor, not a rewrite.
A native GSAP rewrite would lose the craft that makes the styles worth having; pre-rendering MG clips with the
mg-styles harness would mean two renderers and MG only as full-screen cutaways.

## Layout

```
references/mg-styles-15/          clone at the pinned commit (gitignored, like all of references/) — the forks read it
vendor/mgaudio/                   NEW  mgaudio package + VCSL CC0 samples, LICENSE (MIT) + CREDITS.md, requirements.txt
                                       venv at vendor/mgaudio/.venv (gitignored), made by `npm run setup:audio`
pipeline/
  lib/mg-engine.mjs               NEW  browser shim: scene registry, hf-seek dispatch (copied into each page by compose-kit)
  lib/media.mjs                   EDIT resolveSfx → active pack kit first; resolveMusic → `generate` before intent lookup
  assets.mjs                      EDIT pass pack to resolveSfx; place cues by sync point; call music-gen
  music-gen.py                    NEW  storyboard + cut length → projects/<slug>/music/bed.wav
packs/
  pixel-quest/  cel-boil/  shape-morph/  paper-collage/      NEW, each with:
    pack.json, components.mjs, compose.mjs, runtime.js, styles.css, STORYBOARD.md, REFERENCE.md, fonts/
    engine/*.js                   scenes lifted from the mg-styles demo source
    sfx/kit.py, sfx/*.wav, sfx/index.json
.claude/skills/reel-pack/
  references/mg-convert.md        NEW  the conversion recipe, written after the pilot (Phase 3)
  references/rubric.md            NEW  reel-adapted jury prompt (Phase 0)
```

## Units and interfaces

### `pipeline/lib/mg-engine.mjs` (browser)
- `registerScene(name, fn)` — packs register scenes from `engine/*.js`.
  `fn(ctx, t, row, box)`: `ctx` = 2D context (or an SVG root for SVG scenes, declared at register time), `t` =
  seconds since the element's `data-start`, `row` = the storyboard row (JSON from `data-row`), `box` = `{w, h}` in
  CSS px. The scene must draw the whole frame for `t` from scratch: no state carried between calls, seeded random
  only (`mgRandom(seed)` exported by the shim).
- Markup a component emits: `<canvas class="mg" data-scene="questLog" data-start="12.40" data-end="16.10"
  data-row='{…}'></canvas>`. Width/height come from the element's layout box × `devicePixelRatio`; the shim sizes
  the backing store once at load (sizes are fixed per layout, so no resize logic).
- On every `hf-seek` (`e.detail.time`, absolute reel time) the shim walks all `.mg` elements: outside
  `[start, end)` → clear and skip; inside → call the scene with `t = time − start`.
- `steps(t, fps)` helper: quantises time for on-2s / 12 fps / 6 fps motion (`Math.floor(t * fps) / fps`).
- Errors inside a scene are caught per element and logged to the console (render keeps going; the stills check
  shows the blank panel).

### `pipeline/music-gen.py`
`vendor/mgaudio/.venv/bin/python pipeline/music-gen.py <slug>` → writes `projects/<slug>/music/bed.wav` and prints
one JSON line `{path, recipe, bpm, key, drop, cached}`.
- Inputs: `pack.json → sound.music.generate` (`recipe`, optional `key`, `bpm`, `prog`), the cut duration
  (`words_cut.json`), `storyboard.json` (chapters, `audio.sfx` cue times, optional top-level `hero` time).
- Mapping: `duration` = cut length; `drop` = `hero` if set, else the start of the first `full` chapter, else the
  recipe default; `hits` = SFX cue times (so the tempo fits them); `energy` = 0.4 under `split`/`face` chapters,
  0.8 in `full` chapters, 0.6 from the last chapter to the end; seed = slug.
- Export at −14 LUFS like library tracks (`render.mjs` applies `gainDb`, ducks under the voice and masters the mix).
- Cache: hash of the inputs above → skip if `bed.wav` exists with the same hash (stored beside it as `bed.json`).

### `pipeline/lib/media.mjs` + `assets.mjs`
- `resolveSfx(projectDir, key, pack)`: look up `packs/<pack>/sfx/index.json` (`[{key, file, sync, description}]`)
  first; else today's HyperFrames lookup. Returns `{path, sync, provider, description}`; `sync` defaults to 0.
- Cue placement: the audio cue starts at `at − sync`, so the transient/peak/hit lands on the storyboard time. A cue
  that would start before 0 is clamped and warned.
- `resolveMusic`: if `pack.sound.music.generate` exists, run `music-gen.py`; on any failure (venv missing, Python
  error, timeout 120 s) warn and fall through to the existing intent lookup, which then needs `sound.music.intent`.
  Packs with `generate` must also set `intent` as the fallback.
- Ledger: pack SFX → `source: "pack kit (mgaudio)"`, `license: "MIT code; VCSL samples CC0"`; the bed →
  `source: "generated (mgaudio)"`, same licence.

### Pack `sfx/kit.py`
Run with the vendored venv; writes `sfx/*.wav` (48 kHz, 24-bit, normalised by mgaudio's SFX levelling) and
`sfx/index.json`. Outputs are committed so building a reel never needs Python for SFX. Deterministic (seeded).

### Pack contents (beyond the standard pack files)
Every pack keeps the standing rules: a caption band per layout budgeted for two lines, captions never over the
face or any element, cropped faces eyes-to-chin with headroom, only facts the speaker said.

| pack | engine lifted from | signature layout / face treatment | components (new types) | captions | sound |
|---|---|---|---|---|---|
| `pixel-quest` | `demos/20-pixel/film.js` | `split` MG panel at 180×N internal px, integer-scaled, nearest-neighbour; face in a chunky 8-bit window frame | `dialog` (RPG box + typewriter), `quest` (list as quest log), `levelup` (stat + coin burst), `item` (chest reveal for a product/tool), `scene` (sprite hero over parallax, full) | the `dialog` box | `chiptune`; kit: blip, coin, jump, chest, levelup |
| `cel-boil` | `demos/05-cel-boil/js/engine.js` + `scene.js` | paper ground; face in a hand-inked boiling frame; motion on 2s | `doodle` (keyword as boiling ink icon), `title` (boiling hand lettering), `burst` (cel FX on a stat), `poof` (chapter transition) | hand-lettered, slight boil | `variety` (`flavor='bouncy'`; the film's own jazzy cue was hand-arranged, not a recipe); kit: strike, pop, poof, sparkle, fwoosh |
| `shape-morph` | `demos/08-morph/index.html` + `glyphs.json` | `chain`: one hero shape morphs through the reel's key nouns on the words that name them | `morph` (icon chain from storyboard keywords), `wipe` (colour-field chapter change), `stat` (number morphs out of the previous shape) | geometric sans | `future_bass`; kit: pitched whoosh per morph, pluck |
| `paper-collage` | `demos/06-collage/index.html` + `work/prep.py` | kraft/newsprint page; face as a taped photo with a white border (a frame, not a cut-out); 12 fps stepped elements with ±2 px jitter | `cutout` (B-roll/object → halftone sticker; background removal in `prepare.mjs`), `headline` (red/black constructivist diagonal), `clipping` (newsprint scrap), `hand` (manicule) | typed-label strips | `lofi` (`flavor='boombap'`, `keys='piano'`, `vinyl=True`, as the film used); kit: scissors, tape, slap, rustle, crackle |

Icons for `shape-morph` come from Lucide (ISC licence), vendored under the pack as SVG paths — the pipeline has no icon source today; morphs go through an
intermediate circle/capsule with vertex matching (flubber, vendored under the pack, as pixel-diorama vendors three).
`paper-collage` background removal: use the same matte tooling as `packs/cinematic-trend/matte.mjs` if it fits
stills; otherwise the fork reports the gap and uses images with plain backgrounds. Pack names are working names.

### Storyboard additions
- Optional top-level `hero` (seconds, cut timeline): the reel's peak moment. Used by `music-gen.py`; packs may also
  key a hero MG beat to it. Absent → fallbacks above. Documented in `references/examples.md` and each pack's
  `STORYBOARD.md`.

## Build order

**Phase 0 — shared infrastructure (main session; forks never edit `pipeline/*`)**
1. Clone mg-styles-15 at `49052d80` into `references/mg-styles-15/`.
2. Vendor mgaudio + samples into `vendor/mgaudio/` with LICENSE and CREDITS.md; `npm run setup:audio` creates the
   venv and installs `requirements.txt`; `.gitignore` the venv.
3. `mg-engine.mjs` and its inclusion in compose-kit's page shell (only when a pack declares `"engine": true`).
4. `music-gen.py`, the `media.mjs` / `assets.mjs` changes, the `hero` field.
5. `reel-pack/references/rubric.md`: the mg-styles jury adapted to reels — same seven dimensions and 1–10 scale,
   spec check becomes our output spec (1080×1920, 30 fps, −14 LUFS, −1 dBTP), plus a hard-fail line for the
   standing face/caption rules. Input: stills, a 0.5 s contact sheet and motion strips of the fastest moves.

**Phase 1 — `pixel-quest` alone.** Simplest engine (integer pixels, stepped time); proves the shim, the kit, the bed
and cue sync before anything runs in parallel. Measure render time against a non-engine pack.

**Phase 2 — `cel-boil`, `shape-morph`, `paper-collage` in parallel forks** via `references/fork-prompt.md`, extended
with: the mg-styles source path, the style's prompt (its Signature features are the fidelity checklist), Phase 1's
notes, the jury step and one revision round. Each fork owns only `packs/<name>/` and reports pipeline changes it
needs for the main session to apply.

**Phase 3 — recipe and publish.** Write `mg-convert.md` (engine refactor pattern: film timeline → per-row scenes;
layout choices; sound mapping; gotchas found) and add `--from-mg <demo>` to `/reel-pack`, which skips fetch/measure
and starts from the mg-styles prompt + source. Publish the four packs to the gallery, copy the demo renders to
`~/Downloads/reel-styles/`. The other eleven styles are a separate, later batch.

## Testing / done criteria (per pack)
- The shared demo project renders end to end with `/reel --pack <name>` (build + final render, no errors).
- **Determinism:** two renders of the same 3 s slice are byte-identical in the video stream (or ≥ 50 dB PSNR if
  the GPU path makes that impossible — record which); stills seeked out of order equal stills seeked in order.
- **Stills check:** face clean and fully visible in every layout; no caption over the face or any element; MG
  panels not blank.
- **Sound:** voice-muted slice — every SFX cue audible and on its visual hit (±1 frame); bed audible and ducked
  under speech; final at −14 LUFS ±1, ≤ −1 dBTP.
- **Fallback:** with the venv removed, the reel still builds with the intent-lookup music and a warning.
- **Jury:** style_fidelity ≥ 7 after one revision round; remaining gaps listed in the pack's `REFERENCE.md`.
- Render time per second of reel recorded in `REFERENCE.md`.

## Licences
mgaudio and the mg-styles engine code are MIT: keep the copyright notice in `vendor/mgaudio/LICENSE` and a header
comment in each `engine/*.js` naming the source file and commit. VCSL samples CC0. Fonts OFL via
`scripts/fetch-font.mjs`. Collage source images must be CC0/public domain and logged in the pack's `REFERENCE.md`.

## Cost
Packs ≈ USD 3–8 each in tokens (measured for `/reel-pack`), so about USD 15–35 for the pilot plus Phase 0.
Canvas-heavy packs render slower; Phase 1 measures it.
