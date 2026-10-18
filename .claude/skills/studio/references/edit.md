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

Files below are relative to `projects/<slug>/` unless they say otherwise.

1. **Ingest**: `node pipeline/ingest.mjs <video> --creator <h> [--slug <s>] [--pack <p>]` normalises to 30 fps and
   writes `media/source.mp4` and `media/source.wav`. Leave `--pack` out before G0; the pick sets it. If it warns about a low-resolution source (under 1080 wide),
   tell the creator now: the final will be upscaled and look soft.
2. **Transcribe**: `node pipeline/transcribe.mjs <slug> --provider whisper|elevenlabs` writes
   `transcript/words.json`.
   - The language comes from `state.json → language` (default `en`). For anything else, set it before this step.
     Whisper small is fine for English and unreliable for Hindi/Hinglish.
   - Names the model would mangle (ASML, Amkor, a brand) go in `creators/<h>/glossary.json` as
     `{ "terms": ["ASML", "Amkor"] }`, which biases recognition. You usually learn them only from the first
     transcript: fix them in `edits.json → fix` (stage 4), then add them to the glossary for the creator's next reel.
3. **Understand**: read the transcript and write `brief.json` and `notes.json` (shapes in examples.md). Notes are
   things the creator can act on: promises not kept, factual slips, length against a promised length.
4. **Rough cut**: put retakes, false starts and misheard words into `edits.json`, then run
   `node pipeline/roughcut.mjs <slug>`. It writes `transcript/words_cut.json` and `media/cut.mp4`, and automatically removes
   fillers (um, uh, er, hmm, ah, mm) and **shortens** pauses over 0.25 s instead of deleting them: about 0.4 s stays
   after a full stop, 0.24 s after a comma and 0.16 s between words (`pipeline/lib/pauses.mjs`). Collapsing every
   joint to the same 0.16 s made openai-spy-v3 sound breathless and broken. For a voice-over, TTS or avatar take,
   use `--pauses clean`, which trims only pauses over 0.6 s; the choice is saved in state.json. Never speed a voice up
   afterwards (`atempo`): it sounded rushed and robotic. Fix pace at the source (voice speed setting, a re-read).
   Show the cut summary in the "After Understand + first cut" format in examples.md.
   - A clean take with nothing to cut is normal. Say so.
   - If the cut runs over a length the creator promised, or over about 60 s for a reel, raise it as a note with a
     proposed trim. Never cut content silently.
5. **G0 · direction**: the first gate. Skip it with `--express` or when the user already named a style.
   - **Pick 2–4 hero beats** from `transcript/words_cut.json`: one list or number, one object or photo, and one the
     topic hinges on.
   - **Pick 3 packs** from `packs.md`, each with a one-line why:
     - **safe**: the creator's `brand.json → defaultPack`, unless it clearly doesn't fit;
     - **bold**: a stronger look that suits the content;
     - **wild**: a surprising one.
   - **Write `direction/plan.json`** (shape in examples.md). Per direction, write chapters that cover only the hero
     beats, in that pack's own vocabulary (`packs/<pack>/STORYBOARD.md`). Rules:
     - `direction.mjs` takes **one still per row**. A row that looks empty on its own (a title) wastes a still, so
       put the hero content in one or two rows per chapter. In build-up packs (infographic-build), rows stack and
       the stills come out near-identical, so give each chapter one dense row.
     - The pack's tiling and density rules don't apply here, because G0 chapters cover only the hero beats.
     - Images: no `prompt` (generation is off before G0).
       - Library objects (`library/assets/object/…`, found with `node pipeline/library.mjs find object "<q>"`) are
         transparent cut-outs. Use them as `file` (absolute path) only in packs that cut out: grid-collage,
         paper-collage, archive-doc, sticker-explainer. infographic-build draws them on black.
       - For photo panels, use `query` (a stock still), preferring landscape.
     - Logos come by name as usual.
     - Put `shot` on a row to capture it after a slow reveal finishes.
     - Reel-wide `actions` (e.g. infographic-build's break and dim) go on the direction as `actions`.
   - **Build**: `node pipeline/direction.mjs <slug>`. It builds shadow projects `projects/<slug>--dir-<pack>`
     (delete them after the pick), the stills in `review/direction/`, and one contact sheet per style
     (`review/direction/<pack>-sheet.jpg`). It takes seconds and costs nothing.
   - **Check**: look at every sheet before anyone sees it. Fix overlaps, cut-off text, near-empty stills and
     colliding labels in the plan, then re-run with `--only <pack>[,<pack>]`; the other styles are kept.
     - Some defects live in the pack, not the plan: a washed-out logo, labels that collide whatever the order, a
       stamp that always lands on the same card (open ones: `pack-authoring.md`, end). Don't edit `packs/` in the
       middle of a reel. Swap that direction for another pack if the defect would decide the pick; otherwise
       mention it to the creator in one line. Log new ones at the end of `pack-authoring.md`.
   - **Publish**: run `node pipeline/review.mjs <slug> --gate g0`, then publish with the Artifact tool: the
     `file_path` and `files` it prints (absolute paths), `capabilities: {db: {}, user: {}, comments: {}}`,
     `icon: "video"` and a one-line `description` on the first publish. Write the returned URL into
     `state.json → review.url` yourself (no script does), and pass it as `url` on later gates. Tell the creator what
     each style is in one line with your pick, that nothing has been spent, and to share as **Contributor** if
     someone else votes.
   - **Collect**: when the approval arrives, `ArtifactData get` (a deferred tool: load it with ToolSearch first) `gates/g0` → `review/feedback-g0.json` →
     `node pipeline/apply-review.mjs <slug> g0 <file>`. That sets `state.pack` and `state.direction`
     {pick, moments, note}. Delete the `projects/<slug>--dir-*` shadow projects now. G1 then skips the style question, and the storyboard reuses the plan's hero-beat chapters.
6. **G1 · brief, interview, rough cut** — `node pipeline/review.mjs <slug> --gate g1`; publish to the same artifact
   as G0 (`url` from `state.json → review.url`; first publish: `capabilities: {db: {}, user: {}, comments: {}}`,
   `icon: "video"`). Tell the user to share it as **Contributor**, then
   wait. To collect: `ArtifactData get` `gates/g1` → `review/feedback-g1.json` →
   `node pipeline/apply-review.mjs <slug> g1 <file>` → act on its `todo`.
7. **Storyboard** — read `packs/<pack>/STORYBOARD.md` + `pack.json`; write `storyboard.json` from `words_cut.json`.
   **The script decides the visuals, not the pack's menu** (creator, 2026-10-18: ios-jailbreak leaned on stock
   blocks: a game controller for "full control", VS cards, a generic title). Before picking any block:
   - Write a visual brief per spoken line in `storyboard.brief.md`: what the line literally says → the most
     specific picture of it. Order of preference: real footage or screenshots of that exact thing (the
     research media) → a generated image of that exact thing → a library object → a stock block. A metaphor
     (controller, VS card) only where the line itself is a metaphor.
   - Test each beat with the sound off: would a viewer know what is being said? If not, change the visual.
   - If no block can show it, build the component (pack-authoring.md), as the `clip` block was built for
     ios-jailbreak. A missing component is a reason to make one, not to fall back to a stock card.
   - No more than two stock blocks (title, boxes, checklist, stamp) in a row.
   With `enrich` on, research entities and add only facts that sharpen what was said, each with `source`.
   Show the beat sheet table (examples.md) before building.
8. **Assets + build** — `node pipeline/assets.mjs <slug>` (logos, images, SFX cues, music → `assets.json` with
   source + licence), then `node pipeline/build.mjs <slug>` (runs the pack's `prepare.mjs` first if it has one).
   Fix every storyboard `⚠`; tell the user about anything missing (e.g. no music track).
9. **Visual check** — `node pipeline/stills.mjs <slug>`, tile a few stills and look: overlaps, cut-off text,
   empty zones, logo quality, captions touching the face or a graphic, face crops. Draw the safe box on the tiles
   (`drawbox=x=60:y=220:w=880:h=1260` at 1080 × 1920; `30:110:440:630` on 540 × 960 stills): every caption, label,
   stamp, clip print, board view, CTA and the face print sits inside it. Platform UI covers the rest. A hand may
   reach in from the edge, but its fingertip or fist and the object it acts on stay inside. Reel-wide layers
   (boards, carries) are missing from stills: check those on preview frames. Fix and rebuild before anyone
   sees it — the creator should only ever review a clean storyboard.
10. **G2 · storyboard** (skip with `--express`) — `review.mjs --gate g2`, publish to the same artifact, wait,
   collect `gates/g2` → `apply-review.mjs g2` → revise flagged beats; republish with `--round <n+1>` if changed.
11. **Preview + G3** — `node pipeline/render.mjs <slug> --preview` (540p); `review.mjs --gate g3`; collect
    `gates/g3` + `comments` → `apply-review.mjs g3`; fix each note and mark it `resolved`; repeat until approved.
12. **Final** — `node pipeline/render.mjs <slug>` → `out/final.mp4` (1080×1920, −14 LUFS) + `captions.srt`.
    Then `node pipeline/verify.mjs <slug>` (rhythm, rest, variety, carry, audio, speed, scenes, safe): fix any FAIL,
    mention WARNs in the report.
    Report in the format from examples.md and offer to copy it to `~/Downloads`.
