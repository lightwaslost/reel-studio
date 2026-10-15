# CLAUDE.md

Guidance for Claude Code working in this repository.

## What this repo is

A local studio for short-form 9:16 video: edit a creator's recording into a finished reel, make a reel from a topic
with their cloned voice and HeyGen avatar (or faceless), build new style packs from reference reels, and (in
progress) run AI creator pages. One skill drives it all: **`/studio`** in `.claude/skills/studio/`. Read its
`SKILL.md` first. It routes to one mode file in `references/`, which holds the steps, formats, rules and measured
numbers.

Design decisions live in `docs/specs/2026-10-04-reel-edit-design.md` — read it before changing pipeline shape.

## Running things

```bash
bash scripts/doctor.sh          # what's installed, what each gap disables — run this first when something fails
bash scripts/setup.sh           # install/repair the toolchain (idempotent)
npm test                        # node --test pipeline/test/*.test.mjs
node pipeline/<stage>.mjs <slug>
```

Every stage reads and writes `projects/<slug>/`, and `state.json → stages` records what is done, so a stage can
always be re-run. `projects/` is gitignored — never commit a creator's footage.

## Rules that are not negotiable

These came from real rejected renders. Packs enforce them; the visual check catches violations.

- **Captions never overlap a face or any other element.** Each layout budgets its own caption band.
- **Cropped faces stay fully visible, with headroom.**
- **Only facts the speaker said.** Researched facts need enrichment on and a `source` per fact, or the build refuses them.
- **Every asset records its source and licence** in `assets.json`.
- **SFX at −6…−14 dB**; the final mix masters to −14 LUFS with a true-peak limiter.

## Conventions

- Pack names describe the **style**, never the creator who inspired it — packs get applied to other people's footage.
- A pack owns `packs/<name>/` only. Parallel pack work must not touch `pipeline/*`, other packs, `.claude/`,
  `gallery/` or `vendor/` — that is how several pack agents run at once without colliding.
- When you learn something while editing a reel or building a pack, write it back into the owning file of the
  studio skill (`SKILL.md`, the mode file, `references/craft/`, `style-analysis.md` or `pack-authoring.md`) and
  commit it, so the next run doesn't rediscover it.
- Secrets live in `.env` (gitignored). `.env.example` documents every variable the code reads — keep it in sync.

## Layout

```
.claude/skills/   studio  (the one entry point: edit · topic · new style · page)
pipeline/         stage scripts + lib/ (blocks, motion, sound, maps, logos, media, mix)
packs/<name>/     pack.json, components.mjs, styles.css, runtime.js, STORYBOARD.md, engine/, fonts/
library/          logos, fonts, music, whisper models, cut-out assets (with provenance)
creators/<handle>/brand.json
projects/<slug>/  per-reel working state (gitignored)
gallery/          Next.js public style gallery
studio/           optional multi-user web front end (Next.js + Supabase) — the skills don't use it
docs/specs/       design docs, written before the code
```
