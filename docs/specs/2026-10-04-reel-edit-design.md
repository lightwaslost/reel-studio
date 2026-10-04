# Reel Edit — design spec (2026-10-04)

Raw talking-head footage in → creator Q&A → storyboard → assets → HyperFrames render → finished 9:16 reel.
Operated locally (Claude Code skills on one Mac); creators interact through Claude Artifact review pages.

## Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Audience | Multi-creator tool. Per-creator brand kit (upload or co-create). Interview has quick (~4 Q) and deep (~12 Q) modes. Review on a web page. |
| 2 | Runtime | Always local; operator runs `/reel`. Pipeline = resumable file-based stages in `projects/<slug>/` so it can move to a cloud worker later. |
| 3 | Styles | **Style packs** = layout grammar + component set + caption rules + pacing rules + sound rules + brand slots. Brand kit fills slots. v1 packs: `infographic-build` (Warikoo), `product-dark` (Kelano), `cinematic-trend` (Gaku/Marchal). Deep mode may mix packs. |
| 4 | Footage | Messy footage expected (retakes, filler, multiple clips, optional B-roll/screen recordings). Rough-cut stage: retake detection (keep last complete take), filler removal, pause tightening (150–250 ms, configurable). Approved before storyboard. Each pack declares how it hides jump cuts. |
| 5 | Language / ASR | English only in v1 (language stored as a field). ASR provider switch: local whisper.cpp or ElevenLabs Scribe, word timestamps required. LLM correction pass + growing per-creator glossary. |
| 6 | Assets | Free licences only. Logos (Simple Icons / Wikimedia / Brandfetch) cached in shared library; maps from Natural Earth → SVG; icons Lucide; photos Wikimedia or AI via **OpenRouter** (model configurable); stock video Pexels/Pixabay; music + SFX from a curated free local library. Two tiers: `library/` (shared) + `projects/<slug>/assets/` with `assets.json` recording source + licence. |
| 7 | Gates | G1 interview + rough-cut transcript + script notes → G2 storyboard (beat sheet with real rendered still per beat) → G3 540p preview with timestamped comments → final. Express mode skips G2. |
| 8 | Graphics | Per-video `graphicsMode`: `library` (typed components), `freeform` (Claude writes HTML per beat from the script), `mixed` (default). Every freeform beat goes through automated visual QA (render frames → check overlap/clipping/contrast). Proven custom beats get promoted to the library. Maps + charts are v1 must-haves. |
| 9 | Research | Interview asks whether to enrich. If yes: web research adds facts to graphics, each with a source URL, approved at G2 (never on screen unapproved). Fact-check notes are suggestions at G1. |
| 10 | Output | 9:16 1080×1920 H.264, −14 LUFS, platform safe zones (bottom 20 %, right 12 %, top 8 %). Plus `.srt`, cover image, post kit (caption, hashtags, CTA). Target length asked in interview; rough cut trims toward it and flags sections to cut. |
| 11 | Brand kit | One-time `/reel-onboard`. `creators/<handle>/brand.json`: identity, colours (bg/surface/text/accent/good/bad), fonts (display/body/emphasis), caption defaults, default pack, energy, music mood, CTA format, glossary, don'ts. Co-create from past reels, website, admired references, or starter palettes; live preview on review page. |
| 12 | Review page | Claude Artifact per video (db capability for answers/comments; assets for 540p previews and stills). Final 1080p lives on disk. |
| 13 | Order | M1 core pipeline (no gates, `infographic-build`, ~8 components) → M2 gates + review page → M3 assets + research → M4 more packs + freeform → M5 onboarding. |

## Layout

```
skills/        reel, reel-onboard, reel-library (Claude skills)
pipeline/      stage scripts (ingest, transcribe, roughcut, storyboard, assets, build, render)
packs/<name>/  pack.json + layout/caption/pacing rules + pack components
components/    shared HyperFrames components
library/       shared logos, music, sfx, fonts, maps
creators/      <handle>/brand.json + assets
projects/      <slug>/state.json, transcript, cut list, storyboard.json, assets/, build/, out/
```

## Pipeline stages (state machine in `state.json`)

1. `ingest` — probe, normalise orientation, extract 16 k mono wav, loudness stats.
2. `transcribe` — word-level JSON (whisper.cpp | ElevenLabs) → glossary-aware LLM correction.
3. `roughcut` — retakes / filler / pauses → `cuts.json` + cut video (EDL applied with ffmpeg); word timings remapped to the cut timeline.
4. `understand` — topic, entities (companies, countries, numbers), sections, script notes.
5. `[G1]` interview + rough-cut approval.
6. `storyboard` — `storyboard.json`: beats `{start, end, words, layout, component | custom, props, assets[]}` obeying the pack's pacing rules.
7. `assets` — resolve every asset ref into `assets/` + `assets.json`.
8. `[G2]` storyboard approval (rendered stills).
9. `build` — HyperFrames composition from storyboard + pack + brand kit.
10. `render` — 540p preview → `[G3]` → 1080p final + srt + cover + post kit.

## Reference style notes

Full analyses of the 7 reference reels (Warikoo ×4, Kelano, Gaku Lange, Marchal Mboumba) are condensed into the pack definitions under `packs/`.
