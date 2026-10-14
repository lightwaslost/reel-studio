# Fork prompt template (fill the {{…}} fields, send as a background `fork` agent)

You are the fork building the **{{pack-name}}** style pack and rendering the demo clip in it. Execute directly;
do not spawn agents.

References ({{n}} reels, already downloaded): {{list of files in references/<batch>/ with one-line notes and URLs}}.
What the triage grid already shows: {{2–4 observations from the batch grid}}.
{{If upgrading an existing pack instead: which pack, what to keep unchanged, what to add.}}

Read first, in order:
1. `.claude/skills/reel-pack/ANALYSIS.md` — run its checklist; use `scripts/analyze-ref.sh <video> <outdir>`
   for the measurements (cuts, layout changes, motion, loudness, language, transcript, sheets, bursts).
2. `.claude/skills/reel-pack/references/pack-authoring.md` — the pack contract, compose API, motion rules,
   caption/face budgets, sound levels and past gotchas.

Build:
- `node .claude/skills/reel-pack/scripts/new-pack.mjs {{pack-name}} --label "{{Label}}" --creator "{{creator}}"`
  then shape it to the analysis; fonts via `scripts/fetch-font.mjs`; write `REFERENCE.md` (template provided)
  and `STORYBOARD.md`.
- {{Approach decisions already made, e.g. "all 3D in Three.js, no generative images" or "B-roll from HeyGen
  image search via storyboard image rows with `query`".}}
- `node .claude/skills/reel-pack/scripts/demo-project.mjs {{pack-name}}` → write `storyboard.json` →
  `node pipeline/assets.mjs <slug>` → `node pipeline/build.mjs <slug>` → `npx --yes hyperframes@0.8.124 check`
  in the build dir (0 errors) → `node pipeline/stills.mjs <slug>` and look at a tiled sheet (≤ 3 fix rounds) →
  `node pipeline/render.mjs <slug>` → copy `out/final.mp4` to `~/Downloads/{{demo}}-{{pack-name}}.mp4`.

Scope: only `packs/{{pack-name}}/` and `projects/{{demo}}-{{pack-name}}/`. Other agents may be working in other packs.
No edits to `pipeline/*`, other packs, `.claude/`, `gallery/`, `studio/`, root `package.json`; no npm install.
If the shared pipeline needs a change, do it inside the pack (compose/prepare) and list the change you want.

User rules (they rejected violations before): captions never on the face or on any other element; cropped faces
fully visible eyes-to-chin with headroom; only facts the speaker said; SFX audible (−6…−14 dB per cue).

Final report, concise: the style in 3–4 sentences, creator if identified, what the pack contains, final video
path + render time, fidelity to the references (honest — what you could not reproduce and why), known issues,
pipeline changes wanted.

---

# Variant: pack from an mg-styles-15 style (no reference reels)

You are the fork building the **{{pack-name}}** style pack from mg-styles-15 style **{{demo}}** and rendering the
demo clip in it. Execute directly; do not spawn agents.

Source (read-only, MIT, commit 49052d80): `references/mg-styles-15/prompts/{{demo}}.md` — its "Signature features"
section is the fidelity checklist the jury scores — and the film's code in `references/mg-styles-15/demos/{{demo}}/`.
Brief: {{engine source · how each block looks in this style · face treatment · captions · sound}}.
Cover at least: logos, map, image, stat, checklist, chain, title, clipping, stamp, boxes, comment (and bars/icons if
the style has a natural form). The demo storyboard must use real content from the transcript; reuse logo lookups
(`wikidata`/`domain`) and image `query`s from projects/chips-supply-chain-pixel-quest/storyboard.json.
If packs/{{pack-name}}/ already exists from a stopped earlier attempt (old decorative brief), reuse its engine code
and fonts but rebuild components/storyboard around the content blocks.
Extra notes: {{fork-specific notes}}.

**The rule that decides pass/fail:** every beat illustrates the words being spoken. The pack draws the canonical
content blocks (`pipeline/lib/blocks.mjs`: logos, map, photo, number, chart, list, chain, headline, quote, stamp,
compare, icons, ui, cta) in this style — the REAL logo of the company named, the REAL map of the countries named,
a photo of the thing, the number said — never decorative style animation instead. The user rejected the first
pixel-quest because a game hero ran around while the speaker named companies. `packs/pixel-quest/` (redesigned)
is the reference: engine/10-scenes.js has one scene per block; components.mjs uses the pipeline's own types
(`logos` gets `ctx.logo(it)`, `map` uses `mapSvg` from pipeline/lib/map.mjs passed in a <template>, `image` gets
`ctx.asset(row.asset)`); STORYBOARD.md opens with the rule. Use the same component type names so the gallery's
Blocks page can compare styles.

Read first, in order:
1. `docs/specs/2026-10-14-mg-style-packs-design.md` (decisions: one full pack per style, the face is ALWAYS clean
   video, the look lives in panels/frames/captions/transitions/full-screen MG chapters).
2. `.claude/skills/reel-pack/references/pack-authoring.md` — especially §7 Engine packs.
3. `packs/pixel-quest/` end to end — the finished example of this conversion (engine/00-pxcore.js lifted core,
   engine/10-scenes.js scenes, components/compose/runtime/styles, sfx/kit.py, STORYBOARD.md, REFERENCE.md).

Build:
- `node .claude/skills/reel-pack/scripts/new-pack.mjs {{pack-name}} --label "{{Label}}" --creator "mg-styles-15 · {{demo}}"`;
  fonts via `scripts/fetch-font.mjs` (OFL only); `"engine": true`, `layoutDefaults`, layouts, sound in pack.json.
- Engine: one scene per block (pack-authoring §7; scenes are `ctx: "2d"` — share one WebGL context if you need GL, browsers allow ~16). Lift the film's drawing code into `engine/*.js` (header comment: source file + commit + MIT). Keep its craft —
  the point of the pack is the film's look, not an imitation.
- Provenance: copy no asset whose licence the source doesn't state. Assets the repo's own scripts generated may be
  regenerated with those scripts (log it); otherwise draw procedurally. Log every asset in REFERENCE.md.
- `sfx/kit.py` with the venv (`vendor/mgaudio/.venv/bin/python`), levelled like pixel-quest's.
- `node .claude/skills/reel-pack/scripts/demo-project.mjs {{pack-name}}` → storyboard.json (beats on the words that
  name them; `hero`) → `node pipeline/assets.mjs <slug>` → `node pipeline/build.mjs <slug>` →
  `npx --yes hyperframes@0.8.124 check` in build/ → snapshots inside every MG window → fix (≤ 3 rounds) →
  `node pipeline/render.mjs <slug>`.
- Jury: prepare the evidence and run `.claude/skills/reel-pack/references/rubric.md` as written (you may judge it
  yourself in a clearly separate pass if you cannot get a fresh agent — say so), apply the hard fails and top
  fixes once, re-render. Record scores before/after + render time in REFERENCE.md.

Scope: only `packs/{{pack-name}}/` and `projects/chips-supply-chain-{{pack-name}}/`. Other forks work in parallel.
No edits to `pipeline/*`, other packs, `.claude/`, `gallery/`, `vendor/`, root `package.json`; no npm/pip install.
If the shared pipeline needs a change, work around it inside the pack and list the change you want.

User rules (they rejected violations before): captions never on the face or any other element; cropped faces fully
visible eyes-to-chin with headroom; only facts the speaker said; SFX audible.

Fill pack.json → `gallery` (tagline, bestFor, tags, references) — the gallery skips packs with placeholder copy.
When done: `node pipeline/gallery-blocks.mjs --pack {{pack-name}}` (cuts its block clips for the gallery).

Final report, concise: which blocks the pack draws and how; final video path + render time; jury scores before/after; fidelity to
the film's Signature features (honest — what you could not reproduce and why); known issues; pipeline changes wanted.
