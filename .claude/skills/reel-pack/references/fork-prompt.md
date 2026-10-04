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
