---
name: reel
description: Edit a raw talking-head video into a finished 9:16 reel with captions and word-synced motion graphics, in a creator's brand and a chosen style pack. Use when the user gives a raw video and wants it edited ("edit this reel", "/reel <video>"), or wants to resume a reel project under projects/.
---

# /reel — raw talking head in, finished reel out

Pipeline lives in this repo. Every stage reads/writes files in `projects/<slug>/`; `state.json → stages`
records what is done, so re-running `/reel` on an existing slug resumes at the first unfinished stage.
Design decisions: `docs/specs/2026-10-04-reel-edit-design.md`.

Arguments: `<video path | slug> [--creator <handle>] [--pack <name>] [--asr whisper|elevenlabs]`.
Defaults: creator `default`, pack from the creator's `brand.json → defaultPack`.

## Stages (M1 — no review gates yet; ask the user in chat where a gate will later be)

1. **Ingest** — `node pipeline/ingest.mjs <video> --creator <h> --pack <p> [--slug <s>]`
   Normalises to 30 fps H.264 + 16 kHz wav. Slug defaults to `<date>-<filename>`.

2. **Transcribe** — `node pipeline/transcribe.mjs <slug> --provider whisper|elevenlabs`
   Word-level `transcript/words.json`. ElevenLabs needs `ELEVENLABS_API_KEY`; whisper uses
   `library/models/ggml-small.bin` (override with `WHISPER_MODEL`).

3. **Understand + interview** — read `transcript/transcript.txt` (and `words.json` for indices). Write a short
   brief for the user: topic, structure (hook / sections / payoff / CTA), entities (companies, countries,
   numbers), and **script notes** (promises the script doesn't keep, factual slips, length vs target).
   Then ask, in one message (quick mode):
   - target length (keep everything tightened / ≤60 s / ≤90 s)
   - style pack (only packs present in `packs/`)
   - graphics mode: `library` | `freeform` | `mixed` (M1 supports `library`)
   - research enrichment: yes / no
   Record answers in `state.json` (`targetLength`, `pack`, `graphicsMode`, `enrich`).

4. **Rough cut** — decide retakes, false starts and flubbed lines from the transcript; fix misheard
   words (use the creator's `creators/<h>/glossary.json` and context). Write `projects/<slug>/edits.json`:
   `{ "remove": [[from, to, "reason"]], "restore": [], "fix": { "<idx>": "Corrected" } }` (source word
   indices). Then `node pipeline/roughcut.mjs <slug>` (fillers + pauses > 0.25 s are automatic;
   `--max-gap` to change). Show the user `cutlist.md` stats and anything removed by judgement.
   If over target length, propose which sentences to cut — never cut content silently.
   Add new proper nouns you corrected to the creator's glossary.

5. **Storyboard** — read `packs/<pack>/STORYBOARD.md` and `pack.json`, then write
   `projects/<slug>/storyboard.json` from `transcript/words_cut.json` (cut-timeline times).
   Every `at` = onset of the word that names the thing. Summarise the beat sheet for the user as a table
   (time · spoken line · what appears) before building.

6. **Build** — `node pipeline/build.mjs <slug>`. Resolves logos (library → simple-icons → Wikidata →
   favicon → monogram), maps, captions, and writes the HyperFrames project to `projects/<slug>/build/`.
   Fix every `⚠` it prints that is a storyboard error (times outside chapters, too many rows, missing targets).

7. **Visual check** — `cd projects/<slug>/build && npx --yes hyperframes@0.8.124 snapshot --at <t1,t2,…> --no-end`
   at one moment per chapter (just after its last row lands), tile them
   (`ffmpeg -pattern_type glob -i 'snapshots/*.png' -vf scale=360:-1,tile=5x2 sheet.jpg`) and **look**:
   overlaps, text cut off, empty zones, logo quality, captions covering the face. Fix and rebuild.

8. **Render** — `node pipeline/render.mjs <slug> --preview` for a quick 540p look, then
   `node pipeline/render.mjs <slug>` for the 1080p final (`out/final.mp4`, −14 LUFS, plus `out/captions.srt`).

## Rules
- Never put a fact on screen the speaker did not say unless `enrich` is on and it carries a source.
- Never fetch music or images from random web sources; only `library/` or sources logged in `assets.json`.
- Times in storyboard.json are on the CUT timeline. Re-running the rough cut invalidates the storyboard —
  re-derive `at` values from the new `words_cut.json` (match by `src` word index).
