# Mode 1 · Edit my video — raw talking head in, finished reel out

Also the shared back half of every mode: topic reels and page posts join these stages once they have a video.

The pipeline lives in this repo. Every stage reads/writes `projects/<slug>/`, and `state.json → stages` records
what is done, so `/studio <slug>` resumes at the first unfinished stage or open review gate.
Design decisions: `docs/specs/2026-10-04-reel-edit-design.md`. Shapes of every file and the formats to show the
user: `examples.md`. Collage parts (backgrounds, cut-out objects, hands…): `asset-library.md`.

Arguments: `<video | slug> [--creator <handle>] [--pack <name>] [--asr whisper|elevenlabs] [--express] [--chat]`.
Defaults: creator `default`, pack from `brand.json → defaultPack`. `--express` skips the storyboard gate;
`--chat` runs the gates in this conversation instead of a review page (quick solo edits).
Run each reel in a fresh session where possible — a long conversation is re-sent on every step and costs more.

## Stages

1. **Ingest** — `node pipeline/ingest.mjs <video> --creator <h> --pack <p> [--slug <s>]` (normalises to 30 fps).
2. **Transcribe** — `node pipeline/transcribe.mjs <slug> --provider whisper|elevenlabs`. Check the language first:
   whisper small is fine for English but unreliable for Hindi/Hinglish.
3. **Understand** — read the transcript; write `brief.json` and `notes.json` (examples.md). Notes are things the
   creator can act on: promises not kept, factual slips, length vs a promised length.
4. **Rough cut** — retakes, false starts and misheard words into `edits.json`, then `node pipeline/roughcut.mjs
   <slug>` (fillers and pauses > 0.25 s are automatic). Show the cut summary; propose cuts if over target length
   rather than cutting content silently.
5. **G0 · direction** (the first gate; skip with `--express` or when the user already named a style) — pick 2–4
   hero beats from `words_cut.json` (one list/number, one object or photo, one the topic hinges on) and 3 candidate
   packs that fit the content: one safe, one bold, one wildcard, each with a one-line why. Write
   `direction/plan.json` (examples.md): per direction, chapters covering only the hero beats in that pack's own
   vocabulary (`packs/<pack>/STORYBOARD.md`), library/logo assets only (no `prompt` images; prefer landscape
   images for photo panels), `shot` on a row to capture after slow reveals finish. Then `node pipeline/direction.mjs
   <slug>` (shadow builds + engine stills, seconds, $0), look at every still and fix overlaps or cut-off text in the
   plan before anyone sees it, then `review.mjs --gate g0` and publish like G1 (it becomes the review page's first
   tab). Collect `gates/g0` → `apply-review.mjs g0`: it sets `state.pack` and `state.direction` {pick, moments, note};
   G1 then skips the style question, and the storyboard reuses the plan's hero-beat chapters.
6. **G1 · brief, interview, rough cut** — `node pipeline/review.mjs <slug> --gate g1`; publish with the Artifact
   tool (`file_path` + `files` as printed, `capabilities: {db: {}, user: {}, comments: {}}`, `icon: "video"` on first publish;
   reuse `state.json → review.url` and save new URLs there). Tell the user to share it as **Contributor**, then
   wait. To collect: `ArtifactData get` `gates/g1` → `review/feedback-g1.json` →
   `node pipeline/apply-review.mjs <slug> g1 <file>` → act on its `todo`.
7. **Storyboard** — read `packs/<pack>/STORYBOARD.md` + `pack.json`; write `storyboard.json` from `words_cut.json`.
   With `enrich` on, research entities and add only facts that sharpen what was said, each with `source`.
   Show the beat sheet table (examples.md) before building.
8. **Assets + build** — `node pipeline/assets.mjs <slug>` (logos, images, SFX cues, music → `assets.json` with
   source + licence), then `node pipeline/build.mjs <slug>` (runs the pack's `prepare.mjs` first if it has one).
   Fix every storyboard `⚠`; tell the user about anything missing (e.g. no music track).
9. **Visual check** — `node pipeline/stills.mjs <slug>`, tile a few stills and look: overlaps, cut-off text,
   empty zones, logo quality, captions touching the face or a graphic, face crops. Fix and rebuild before anyone
   sees it — the creator should only ever review a clean storyboard.
10. **G2 · storyboard** (skip with `--express`) — `review.mjs --gate g2`, publish to the same artifact, wait,
   collect `gates/g2` → `apply-review.mjs g2` → revise flagged beats; republish with `--round <n+1>` if changed.
11. **Preview + G3** — `node pipeline/render.mjs <slug> --preview` (540p); `review.mjs --gate g3`; collect
    `gates/g3` + `comments` → `apply-review.mjs g3`; fix each note and mark it `resolved`; repeat until approved.
12. **Final** — `node pipeline/render.mjs <slug>` → `out/final.mp4` (1080×1920, −14 LUFS) + `captions.srt`.
    Then `node pipeline/verify.mjs <slug>` (rhythm, rest, variety, carry, audio, speed, scenes): fix any FAIL,
    mention WARNs in the report.
    Report in the format from examples.md and offer to copy it to `~/Downloads`.
