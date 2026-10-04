# Reel Studio v1 — agent harness + editor (2026-10-04)

A web app where a creator edits reels by chatting with one agent that remembers them, and opens a
timeline editor when they want their hands on it. It wraps the existing `/reel` pipeline
(`docs/specs/2026-10-04-reel-edit-design.md`); the pipeline scripts and file formats stay the source of truth.

UX mockup: https://claude.ai/artifact/53VqJ66AfFs9utX8tAsWiw

## Scope

This spec covers sub-projects 1 + 2 of the product:

| # | Sub-project | In this spec |
|---|---|---|
| 1 | Harness: single-thread chat agent, background edit jobs, steering, memory, pipeline on a server | yes |
| 2 | Reel editor page: preview, timeline, transcript, inspector | yes |
| 3 | Accounts | minimal only: email + password, per-user folders, limits |
| 4 | Channels (iMessage, WhatsApp) | no — only the adapter interface is defined here |
| 5 | Billing | no |

Out of scope for v1: creator-review Artifact pages (the reviewer is the user), proactive suggestions,
background memory consolidation, multiple aspect ratios (pack work, see "Future-proofing").

## Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Product shape | Instinct-style: one ongoing chat thread per user is the home screen; anything visual is a link (the reel editor). No forms anywhere. |
| 2 | Flow | Send video → agent auto-drafts in the background → asks 0–2 questions only when `profile.md` can't answer → "draft ready" card with editor link → tweak by chat or timeline → final render posted to chat. |
| 3 | Steering | The user can message while a job runs. Messages go to the job's inbox and are applied at the next stage boundary; status questions are answered immediately by the chat agent. |
| 4 | Agents | **Chat agent** (personality, memory, delegates) + **edit agent** (runs one reel job). AI SDK, OpenRouter provider (`@openrouter/ai-sdk-provider`). Models are env strings (`CHAT_MODEL`, `EDIT_MODEL`, `STORYBOARD_MODEL`): Sonnet 5.5 for chat and edit steps, Opus 5.5 for the storyboard step — confirm the exact OpenRouter model ids when implementing. |
| 5 | Source of truth | Existing project files, extended. Edits only ever touch **input** files (`edits.json`, `storyboard.json`, `brief.json`, `notes.json`); `cuts.json`, `audio.json`, `words_cut.json`, `build/`, `out/` stay generated outputs. `edits.json` gains `overlays` (B-roll); `storyboard.json` gains `camera` keyframes, item `id`s and anchor words. The terminal `/reel` skill keeps working on the same layout. |
| 6 | Editor | Custom thin editor (no third-party editor framework). Manual edits: cut words/clips, retime beats, edit beat props (generic inspector), edit captions, move/level sound. |
| 7 | Preview | Live: the HyperFrames composition `build/index.html` in an iframe, seeked from the editor's playhead; rebuild on change. |
| 8 | Deploy | One Docker container on Railway: Next.js 16 + agents + job runner + pipeline (ffmpeg, whisper.cpp, Chromium) + a persistent volume. |
| 9 | Data | Supabase: auth (email + password), users, messages, jobs, reels, usage. Disk volume: media, project files, `profile.md`. |
| 10 | Multi-user | Open signup, per-user folders, agent tools take IDs never paths, render queue with concurrency 2, per-user daily limits. |
| 11 | Memory | Markdown files in a per-user git repo: `profile.md` + `reels.md`. Written by the chat agent when a correction sounds permanent; surfaced as a visible "Saved" chip. |

## Architecture

```
Browser ──► Next.js 16 app (studio/)
              ├─ Channel: web chat     (SSE stream of thread events)
              ├─ Chat agent            ── tools ──► Job runner / Project store / Memory
              ├─ Job runner (in-process queue)
              │    └─ Edit agent per job ── tools ──► Project store + Stage runner
              ├─ Stage runner          ── spawns pipeline/*.mjs (unchanged CLIs)
              ├─ Project store         ── users/<id>/projects/<slug>/ (+ git)
              └─ Editor API + SSE      ── same Project store patch functions
Supabase: auth · users · messages · jobs · reels · usage
Volume:   /data/users/<id>/{profile.md, reels.md, creators/me/{brand.json,glossary.json,…}, uploads/, projects/<slug>/…}
```

The app lives in `studio/` in this repo (Next.js 16 / React 19 — read `node_modules/next/dist/docs/`
before writing Next code; route protection lives in `proxy.ts`). The Dockerfile at repo root builds
`studio/` and copies `pipeline/`, `packs/`, `library/`.

### Units

Each unit is a module under `studio/lib/` with the interface below. Nothing outside a unit reaches into its internals.

**Project store** (`lib/store.ts`) — the only code that resolves file paths and writes project files.
```ts
openProject(userId, slug): Project            // throws if not the user's
Project.read(file: "storyboard"|"cuts"|"edits"|"words_cut"|"state"|"brief"|"notes"|"assets"): Json
Project.patch(op: PatchOp, author: "user"|"agent"): { version: string; changed: File[] }
Project.history(limit): Commit[];  Project.undo(): Commit;  Project.redo(): Commit
Project.onChange(cb: (e: { version, changed, author, summary }) => void): Unsubscribe
```
`PatchOp` is a closed union, shared by the editor API and the edit agent's tools. Every op writes an
**input** file; outputs are regenerated by the rebuild rules (see Editor).

| Op | Writes |
|---|---|
| `cutWords{ids}` / `restoreWords{ids}` | `edits.json → remove` (as `[a,b,"user"]` ranges) / `restore` |
| `fixWord{id,text}` | `edits.json → fix` (also how caption wording is fixed) |
| `addOverlay{src,in,out,anchorWord,offset}` / `moveOverlay{id,…}` / `removeOverlay{id}` | `edits.json → overlays` (B-roll) |
| `moveItem{id,at}` / `resizeItem{id,duration}` / `setItemProps{id,props}` / `addItem` / `removeItem{id}` | `storyboard.json` (rows and nested timed items) |
| `setEmphasis{words}` | `storyboard.json → emphasis` |
| `addSfx` / `moveSfx{id,at}` / `removeSfx{id}` / `setVolume{target:"music"\|sfxId,db}` / `setMusic{intent\|null}` | `storyboard.json → audio` |
| `setCameraKeys{keys}` | `storyboard.json → camera` |
| `setProject{fields}` (title, pack, cta, target length) | `brief.json` (tracked, undoable) and mirrored into `storyboard.json` (`title`, `pack` — `build.mjs` reads `sb.pack` before `state.pack`) |

Footage trimming in the editor is word-granular: dragging a footage clip's edge emits `cutWords`/`restoreWords`
for the words it crosses. Captions are chunked automatically from `words_cut.json` at build time, so the
caption track edits wording (`fixWord`) and emphasis (`setEmphasis`) — no per-chunk caption file.

**Stable ids + anchors.** On first open the store backfills an `id` on every storyboard object that has an `at`
(rows and nested `countries[]`/`chips[]`/`items[]`), plus `w` = the source word index whose cut-timeline onset is
nearest at-or-before `at`, and `off = at − onset(w)`. All new items are written with `id`, `w`, `off`.

**Sound.** The first sound edit on a project materialises the resolved cues from `audio.json` into
`storyboard.audio.sfx` (each with `id`, `w`, `off`), copies `audio.json → music` (intent, gainDb) into
`storyboard.audio.music`, and sets `audio.autoSfx: false`, so `assets.mjs` no longer
regenerates them; from then on sound is edited in the storyboard like everything else.

Each patch validates against the file's schema, writes atomically (temp file + rename), and makes one
git commit `user: …` / `agent: …`. Single-process app, so writes are serialised per project with an
in-memory mutex.

**What git tracks.** Each project folder has a `.gitignore` that excludes everything except the inputs:
`edits.json`, `storyboard.json`, `brief.json`, `notes.json`. Media, `build/`, `out/`, `state.json` and other
generated files are never committed, so undo never moves pipeline state backwards. `undo`/`redo` return the
changed input files and go through the same rebuild rules as a patch (undoing a cut re-runs roughcut).

**Stage runner** (`lib/stages.ts`) — runs one pipeline stage for a project.
```ts
runStage(project, stage: "ingest"|"transcribe"|"roughcut"|"assets"|"build"|"stills"|"render-preview"|"render-final",
         opts?): Promise<{ ok: boolean; output: string; warnings: string[] }>
```
Spawns the existing scripts (`render-preview` → `render.mjs --preview`, `render-final` → `render.mjs`, the
rest → `pipeline/<stage>.mjs`) with `REEL_PROJECTS_DIR=/data/users/<id>/projects` and
`REEL_CREATORS_DIR=/data/users/<id>/creators` (one small change in `pipeline/lib/util.mjs`: read those env
vars, default to today's paths). Every project is ingested with `--creator me`, so brand and glossary resolve
to `users/<id>/creators/me/`. One creator per user in v1.
Stages the old skill did by hand — understand (`brief.json`, `notes.json`), first rough-cut edits
(`edits.json`), storyboard — are LLM steps done by the edit agent through store patches/writes, not scripts.
Timeout per stage (render 20 min, others 5 min).

**Job runner** (`lib/jobs.ts`) — queue, concurrency, restart recovery.
```ts
enqueue(userId, { kind: "draft"|"revise"|"final", slug, request }): Job
inbox(jobId).push(message);  status(jobId): JobStatus;  cancel(jobId)
```
Jobs live in Supabase `jobs` (`queued|running|waiting_user|stuck|done|failed|cancelled`, `stage`, `position`).
Render stages take a slot from a semaphore (`RENDER_CONCURRENCY=2`); LLM and patch work does not.
One active job per user; more requests queue behind it. On boot, `running` jobs are re-queued and resume
at the first unfinished stage in `state.json → stages`. The full ordered stage list for a draft is:
`ingest, transcribe, understand, edits, roughcut, storyboard, assets, build, visual, preview`
(`final` for a final job). Scripts already mark their own stages (`render.mjs` marks `preview`/`final`);
the LLM stages (`understand`, `edits`, `storyboard`, `visual`) are marked by the edit agent's `mark_stage`
tool after their files are written. Resuming at an LLM stage re-runs that step from its inputs.
Every job records its planned stage list in `jobs.plan` and its position in `jobs.stage`; boot recovery resumes
from `jobs.stage`, not from `state.json` (which a finished draft has fully marked). In addition, each patch
clears downstream marks in `state.json` (cut/overlay → `roughcut` onward; storyboard → `assets` onward;
sound → `assets` onward) so `state.json` never claims a stale output is current.

**Edit agent** (`lib/agents/edit.ts`) — turns a job into files. System prompt = the `/reel` SKILL.md
stages 1–12 adapted (gates become: post a question to the thread and set `waiting_user`; G2/G3 removed —
the draft card is the checkpoint), plus `profile.md` and the last 10 lines of `reels.md`.
Tools: `run_stage`, `read_project`, `patch`, `write_brief`, `write_notes`, `write_storyboard` (validated;
assigns `id`/`w`/`off`), `mark_stage{stage}`, `look{rows?}` (runs `stills.mjs`, tiles the stills with ffmpeg
into contact sheets and returns them to the model as images — the visual check),
`ask_user{question}` (posts to thread, pauses job), `report{kind:"draft_ready"|"final_ready"|"stuck", summary, notes[]}`.
Between stages it drains the inbox; inbox messages are user input and may change the plan.
Draft path: ingest → transcribe → understand → rough-cut edits → roughcut → storyboard (Opus) → assets →
build → `look` (visual check, fix, rebuild — same rules as today) → render-preview → `report draft_ready`.
A `revise` job skips to what the request needs (patches → rebuild → `look` → render-preview).

**Chat agent** (`lib/agents/chat.ts`) — one call per incoming user message batch.
Context: compacted thread summary + last ~40 messages + `profile.md` + `reels.md` tail + active job status.
Tools: `start_reel{uploadId, request}`, `steer_job{message}`, `job_status`, `revise{slug, request}`
(enqueues a `revise` job for edits that need the agent), `render_final{slug}`, `undo{slug}`,
`remember{line, section}` (writes `profile.md`, emits a "Saved" chip), `open_editor{slug}` (sends a link card).
Style rules in its prompt: short replies, no progress narration, emoji reaction instead of a reply when an
acknowledgement is enough, confident, asks at most one question per message.
Messages arriving while it is mid-reply are batched into the next call (auto-steer).

**Memory** (`lib/memory.ts`) — `readProfile(userId)`, `appendProfile(userId, section, line)`,
`appendReelLog(userId, line)`. Files in `users/<id>/`, committed to that folder's git repo.
`remember` only fires on corrections phrased as standing rules ("always/never/from now on") or the same
fix requested twice; one-off changes stay in the reel.

**Channel adapter** (`lib/channels/web.ts`) — the seam for iMessage later.
```ts
interface Channel { deliver(userId, event: ThreadEvent): Promise<void> }   // outbound
// inbound: POST /api/thread/messages → thread.receive(userId, { text?, uploadId? })
ThreadEvent = text | reaction | memoryChip | draftCard{slug,title,duration,notes,poster} | finalCard{slug,url} | status
```
Web: events stored in `messages`, streamed over SSE `/api/thread/stream`.

### Pages

- `/login`, `/signup` — Supabase email + password. Signup seeds `users/<id>/` (git init, empty `profile.md`/
  `reels.md`, `creators/me/` copied from `creators/default/`) so the first draft has a brand and default pack.
- `/` — the thread: messages, draft/final cards, live status pill (stage name, queue position), composer with
  video attach. Right rail: reels list, `profile.md` preview.
- `/r/[slug]` — the editor (below).
- `/settings` — plain editor for `profile.md` and brand files (logo, fonts).

Uploads: browser → `POST /api/uploads` streamed to `users/<id>/uploads/` (≤ 2 GB, `video/*`), returns `uploadId`.

## Editor (`/r/[slug]`)

Layout per the mockup: transcript (left), preview (centre), inspector + mini chat (right), timeline (bottom).

- **Transcript** — words from `words.json` with cut state from `cuts.json → removed` (includes automatic filler
  removal) overlaid with `edits.json`; click toggles `cutWords`/`restoreWords`; double-click to `fixWord`.
  Current word highlights during playback.
- **Preview** — iframe of the project's built `index.html` served by `/api/projects/[slug]/build/*`.
  Parent ↔ iframe via `postMessage` (`seek(t)`, `play`, `pause`, `time` events). Reload keeps the playhead.
- **Timeline** — tracks: Camera (keyframe diamonds), Footage (`cuts.json` segments, read-only display;
  edge-drag = word-level cut/restore), B-roll (`cuts.json → overlays`, edited via `edits.json → overlays`),
  Graphics (storyboard rows; nested timed items shown as markers inside their row), Captions (chunks from
  `words_cut.json`; select → edit wording/emphasis), Sound (SFX + music bed from `audio.json`). Drag = move,
  edge-drag = resize, zoom, click-to-select. Each interaction emits one `PatchOp` on pointer-up.
  Component: try `@xzdarcy/react-timeline-editor` (MIT); if it can't render our tracks cleanly, write our own
  (~300 lines: absolutely positioned clips, `left = t * pxPerSec`).
- **Inspector** — fields generated from the selected item's props (string → text, number → number,
  enum from the pack's component schema → select). New packs need no new forms.
- **Mini chat** — same thread, scoped hint "editing <slug>".
- **Sync** — SSE `/api/projects/[slug]/events` relays `Project.onChange`. On change: refetch files, rebuild
  status chip, reload preview. Agent changes show a chip ("Editor: map height 520").
- **Rebuild rules** — graphics/captions/camera patch → `build` (debounced 600 ms, coalesced);
  sound patch → `assets` → `build`; cut/transcript/overlay patch → `roughcut` → remap every storyboard `at`
  to `onset(w) + off` on the new `words_cut.json` (if `w` was cut, the next kept word) → `build`.
  A rebuild in progress is cancelled by a newer one.
- **While a job runs on this reel** (draft or revise), the editor is read-only with a banner
  ("Your editor is working on this…") and unlocks when the job reports; this avoids the agent's whole-file
  `write_storyboard` racing manual patches.
- **Undo/redo** — buttons + ⌘Z map to `Project.undo/redo` (git). Chat "undo that" uses the same.

## Data model

Supabase tables (RLS: a user sees only rows with their `user_id`):
- `profiles(user_id pk, created_at, limits jsonb)`
- `messages(id, user_id, role: user|assistant|event, kind, body jsonb, job_id?, created_at)`
- `thread_summaries(user_id pk, summary text, through_message_id)`
- `reels(id, user_id, slug, title, status: drafting|draft|final|failed, duration, created_at, updated_at)`
- `jobs(id, user_id, reel_id, kind, status, plan text[], stage, position, error, created_at, updated_at)`
- `job_inbox(id, job_id, text, consumed_at?)`
- `usage(user_id, day, drafts, finals, llm_usd)`

The server uses the service key and always filters by the session's user id; the browser only talks to
Supabase for auth.

Project file extensions (backward compatible; old projects read as no overlays, no keyframes):
- `edits.json`: add `overlays: [{ id, src, in, out, w, off }]` (`src` relative to the project, e.g. an upload
  copied into `media/`). `roughcut.mjs` reads them and writes `cuts.json → overlays: [{ id, src, in, out, at }]`
  with `at = onset(w) + off` on the cut timeline. A-roll (single source) is unchanged.
- `build.mjs`: renders `cuts.json → overlays` as full-frame video layers above the face and below graphics/captions.
- `storyboard.json`: add `camera: [{ id, at, w, off, scale, x, y, ease? }]`; `build.mjs` animates the face layer
  between keys with GSAP. Every object with an `at` gains `id`, `w`, `off`. `audio.sfx[]` entries gain the same.

## Failures

| Failure | Handling |
|---|---|
| Stage exits non-zero or prints ⚠ | Output goes back to the edit agent as the tool result; one fix-and-retry. Second failure → job `stuck`, one plain chat message naming the problem and the options. |
| Restart mid-job | Boot re-queues `running` jobs; resume from `state.json`. |
| Missing asset | Existing fallbacks (monogram, no music); listed on the draft card. |
| Bad upload | Rejected client- and server-side (size, mime). Ingest normalises orientation/codec. |
| LLM error | 3 retries with backoff; then job `waiting_user` with "having trouble, retrying in a few minutes" and a 5-minute retry timer. |
| Concurrent edits | Editor is read-only while a job runs on the reel. Otherwise patches are field-level and serialised by the project mutex; both writes are in git history. |
| Disk | Delete `media/source.*`, intermediates and `uploads/` 14 days after a reel's final; keep final, project JSON, git. |
| Limits hit | `DRAFTS_PER_DAY=5`, `FINALS_PER_DAY=10`, one active job. The chat agent states the limit plainly. |

Security: agent tools take IDs and values only, never paths or shell. The store derives `users/<id>` from the
session. Transcripts, filenames and inbox text are data, never instructions to the edit agent beyond the
user's own requests.

## Future-proofing (not built in v1)

- B-roll / multi-clip: covered by `edits.json → overlays` (more overlay tracks = an extra field).
- Zoom/punch-in/pan: covered by `camera` keys.
- 16:9 / 1:1: needs per-aspect layouts in each pack; editor and data model are position-free.
- Packs from the UI: the edit agent can call `fetch-refs.mjs` + the `/reel-pack` flow as tools.
- Scale: the job runner's render slot is the seam — swap for Vercel Sandbox or a worker queue.
- Channels: implement `Channel` + an inbound webhook.

## Testing

- `node:test` unit tests for the Project store: every `PatchOp` → file contents + one commit; undo/redo;
  storyboard remap after a cut; path isolation (another user's slug throws).
- Job runner: fake stage that crashes once → retry; process restart → resumes at the right stage.
- End-to-end in the Docker image (CI): the packs' 10 s demo clip → draft job → `preview.mp4` exists →
  final job → `final.mp4` is 1080×1920.
- Agent behaviour: scripted chats checked by hand — "never use music" writes `profile.md`; a message during
  a job changes the result; a status question gets a one-line answer.

## Build order

Two implementation plans:

**Plan A — engine (no UI)**
1. `util.mjs` env overrides; `edits.json → overlays`, ids/anchors, `camera` in the pipeline; Project store + tests.
2. Stage runner + job runner + edit agent, triggerable from a CLI script → a draft from the demo clip.

**Plan B — app**
3. Spike: iframe seek of a HyperFrames composition; timeline component choice.
4. Supabase auth + thread page + chat agent + SSE.
5. Editor page.
6. Dockerfile + Railway deploy.
