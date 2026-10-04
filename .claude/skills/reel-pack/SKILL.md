---
name: reel-pack
description: Turn reference reels (YouTube, Instagram, X, TikTok links) into a new editing style pack for /reel — analyse them, build packs/<name>/, render the shared demo clip in that style, and publish it to the style gallery. Use when the user shares reference videos and wants their style copied ("make a pack from these", "copy this style", "/reel-pack <links>").
---

# /reel-pack — reference reels in, a new style pack out

Arguments: `<links…> [--name <kebab-name>] [--demo chips-supply-chain] [--no-deploy]`.
Costs ≈ USD 3–8 in tokens per pack (measured: 460–630k tokens, 18–32 min) — say so before starting a batch.

## Steps

0. **Read `ANALYSIS.md`** (same folder) — the checklist and the lessons from past misses.
1. **Fetch** — `node pipeline/fetch-refs.mjs <tmp-name> <links…>` → `references/<tmp-name>/*.mp4` + `refs.json`.
   Instagram uses fastdl.app through `agent-browser`; if a post fails, report it and continue with the rest.
   If the links clearly hold more than one style (different creators, layouts), say so and split them into
   one pack each.

2. **Build in a fork** — the work is long and reading-heavy, so run it in a background `fork` agent with:
   - the reference files and URLs;
   - scope: only `packs/<name>/` and `projects/<demo>-<name>/`; no edits to `pipeline/*`, other packs,
     `.claude/`, `gallery/`, root `package.json`; fonts as OFL woff2 into `packs/<name>/fonts/`;
   - the analysis method: **`.claude/skills/reel-pack/ANALYSIS.md` (mandatory — read it first)**: triage grid,
     motion bursts + cut/layout-change rates, element-source decomposition, caption-vs-face check, measured
     sound levels, language check → `packs/<name>/REFERENCE.md` with measured numbers;
   - the pack contract: `pack.json` (canvas, layout, pacing incl. `captionMaxWords`, motion, `sound.auto`
     at audible −6…−14 dB per cue, `sound.music` intent, `components`, `gallery` {tagline, bestFor, tags,
     references}), `STORYBOARD.md`, `components.mjs`, `styles.css`, `runtime.js`, optional `compose.mjs`
     (see `packs/product-dark`, `packs/sketch-split`) and optional `prepare.mjs` for slow media prep that
     build runs automatically (see `packs/cinematic-trend` — person matte for text behind the head);
   - the hard user rules: captions never on the face or any other element; cropped faces fully visible
     with headroom; only facts the speaker said;
   - the demo edit: copy `projects/<demo>/{media,transcript,cuts.json,edits.json,brief.json,notes.json,state.json}`
     to `projects/<demo>-<name>/` (set slug + pack), storyboard → `pipeline/assets.mjs` → `pipeline/build.mjs`
     → `hyperframes check` (0 errors) → `pipeline/stills.mjs` + look (≤3 fix rounds) → `pipeline/render.mjs`;
   - a final report: style summary, creator, fidelity gaps, known issues, pipeline changes wanted.

3. **Publish** — when the fork reports back:
   - copy `projects/<demo>-<name>/out/final.mp4` to `~/Downloads/reel-styles/<n>-<name> (<creator>).mp4`;
   - `node pipeline/gallery-sync.mjs`, then in `gallery/`: `npm run build` and
     `npx --yes vercel@latest deploy --prod --yes` (skip with `--no-deploy`); verify
     `https://reel-styles.vercel.app/styles/<name>` returns 200;
   - relay the fork's fidelity gaps and known issues to the user; apply any pipeline changes it asks for
     yourself (the fork may not touch `pipeline/*`).

## Rules
- The gallery never hosts the reference videos themselves — only our renders; references are embedded from
  their platform (YouTube) or linked (Instagram, X, TikTok).
- Pack names describe the style, not the creator.
