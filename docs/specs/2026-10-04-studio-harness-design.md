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
| 4 | Agents | **Chat agent** (personality, memory, delegates) + **edit agent** (runs one reel job). AI SDK, OpenRouter provider (`@openrouter/ai-sdk-provider`). Models are env strings: chat `anthropic/claude-sonnet-5-5`, storyboard step `anthropic/claude-opus-5-5`, other edit steps Sonnet. |
| 5 | Source of truth | Existing project files, extended: `cuts.json` segments gain `src` + `track`; `storyboard.json` gains `camera` keyframes. The terminal `/reel` skill keeps working on the same layout. |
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
Volume:   /data/users/<id>/{profile.md, reels.md, brand/, projects/<slug>/…}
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
`PatchOp` is a closed union, shared by the editor API and the edit agent's tools:
`cutWords{ids}`, `restoreWords{ids}`, `fixWord{id,text}`, `trimSegment{index,in?,out?}`,
`addClip{track,src,in,out,at}`, `moveBeat{id,at}`, `resizeBeat{id,duration}`, `setBeatProps{id,props}`,
`setCaption{index,text?,emphasis?}`, `moveSfx{id,at}`, `setVolume{target,db}`, `setCameraKeys{keys}`,
`setProject{fields}` (title, pack, music, cta, target length).
Each patch validates against the file's schema, writes atomically (temp file + rename), and makes one
git commit `user: …` / `agent: …`. Storyboard rows get stable `id`s on first open (backfilled if missing).
Single-process app, so writes are serialised per project with an in-memory mutex.

**Stage runner** (`lib/stages.ts`) — runs one pipeline stage for a project.
```ts
runStage(project, stage: "ingest"|"transcribe"|"roughcut"|"assets"|"build"|"stills"|"render-preview"|"render-final",
         opts?): Promise<{ ok: boolean; output: string; warnings: string[] }>
```
Spawns the existing `node pipeline/<stage>.mjs` with `REEL_PROJECTS_DIR` / `REEL_CREATORS_DIR` set to the
user's folders (one small change in `pipeline/lib/util.mjs`: read those env vars, default to today's paths).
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
at the first unfinished stage in `state.json`.

**Edit agent** (`lib/agents/edit.ts`) — turns a job into files. System prompt = the `/reel` SKILL.md
stages 1–12 adapted (gates become: post a question to the thread and set `waiting_user`; G2/G3 removed —
the draft card is the checkpoint), plus `profile.md` and the last 10 lines of `reels.md`.
Tools: `run_stage`, `read_project`, `patch`, `write_brief`, `write_notes`, `write_storyboard`,
`ask_user{question}` (posts to thread, pauses job), `report{kind:"draft_ready"|"final_ready"|"stuck", summary, notes[]}`.
Between stages it drains the inbox; inbox messages are user input and may change the plan.
Draft path: ingest → transcribe → understand → rough-cut edits → roughcut → storyboard (Opus) → assets →
build → stills (visual check, fix, rebuild — same rules as today) → render-preview → `report draft_ready`.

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

- `/login`, `/signup` — Supabase email + password.
- `/` — the thread: messages, draft/final cards, live status pill (stage name, queue position), composer with
  video attach. Right rail: reels list, `profile.md` preview.
- `/r/[slug]` — the editor (below).
- `/settings` — plain editor for `profile.md` and brand files (logo, fonts).

Uploads: browser → `POST /api/uploads` streamed to `users/<id>/uploads/` (≤ 2 GB, `video/*`), returns `uploadId`.

## Editor (`/r/[slug]`)

Layout per the mockup: transcript (left), preview (centre), inspector + mini chat (right), timeline (bottom).

- **Transcript** — words from `words.json` with cut state from `edits.json`; click toggles `cutWords`/`restoreWords`;
  double-click to `fixWord`. Current word highlights during playback.
- **Preview** — iframe of the project's built `index.html` served by `/api/projects/[slug]/build/*`.
  Parent ↔ iframe via `postMessage` (`seek(t)`, `play`, `pause`, `time` events). Reload keeps the playhead.
- **Timeline** — tracks: Camera (keyframe diamonds), Footage (`cuts.json` segments, track 0), B-roll
  (`cuts.json` track ≥ 1), Graphics (storyboard rows), Captions, Sound (SFX + music bed). Drag = move,
  edge-drag = resize, zoom, click-to-select. Each interaction emits one `PatchOp` on pointer-up.
  Component: try `@xzdarcy/react-timeline-editor` (MIT); if it can't render our tracks cleanly, write our own
  (~300 lines: absolutely positioned clips, `left = t * pxPerSec`).
- **Inspector** — fields generated from the selected item's props (string → text, number → number,
  enum from the pack's component schema → select). New packs need no new forms.
- **Mini chat** — same thread, scoped hint "editing <slug>".
- **Sync** — SSE `/api/projects/[slug]/events` relays `Project.onChange`. On change: refetch files, rebuild
  status chip, reload preview. Agent changes show a chip ("Editor: map height 520").
- **Rebuild rules** — graphics/captions/sound/camera patch → `build` (debounced 600 ms, coalesced);
  cut/transcript patch → `roughcut` → remap storyboard `at` values by source word index → `build`.
  A rebuild in progress is cancelled by a newer one.
- **Undo/redo** — buttons + ⌘Z map to `Project.undo/redo` (git). Chat "undo that" uses the same.

## Data model

Supabase tables (RLS: a user sees only rows with their `user_id`):
- `profiles(user_id pk, created_at, limits jsonb)`
- `messages(id, user_id, role: user|assistant|event, kind, body jsonb, job_id?, created_at)`
- `thread_summaries(user_id pk, summary text, through_message_id)`
- `reels(id, user_id, slug, title, status: drafting|draft|final|failed, duration, created_at, updated_at)`
- `jobs(id, user_id, reel_id, kind, status, stage, position, error, created_at, updated_at)`
- `job_inbox(id, job_id, text, consumed_at?)`
- `usage(user_id, day, drafts, finals, llm_usd)`

The server uses the service key and always filters by the session's user id; the browser only talks to
Supabase for auth.

Project file extensions (backward compatible; old projects read as single-source, no keyframes):
- `cuts.json → segments[]`: add `src` (default `"media/source.mp4"`) and `track` (default `0`).
  `roughcut.mjs` groups by track; track 0 is the A-roll concat, higher tracks are overlays placed by `at`.
- `storyboard.json`: add `camera: [{ at, scale, x, y, ease? }]` (cut-timeline seconds); `build.mjs` animates
  the face layer between keys with GSAP. Rows gain `id`.

## Failures

| Failure | Handling |
|---|---|
| Stage exits non-zero or prints ⚠ | Output goes back to the edit agent as the tool result; one fix-and-retry. Second failure → job `stuck`, one plain chat message naming the problem and the options. |
| Restart mid-job | Boot re-queues `running` jobs; resume from `state.json`. |
| Missing asset | Existing fallbacks (monogram, no music); listed on the draft card. |
| Bad upload | Rejected client- and server-side (size, mime). Ingest normalises orientation/codec. |
| LLM error | 3 retries with backoff; then job `waiting_user` with "having trouble, retrying in a few minutes" and a 5-minute retry timer. |
| Concurrent edits on one item | Serialised by the project mutex; last write wins; both in git history. |
| Disk | Delete `media/source.*`, intermediates and `uploads/` 14 days after a reel's final; keep final, project JSON, git. |
| Limits hit | `DRAFTS_PER_DAY=5`, `FINALS_PER_DAY=10`, one active job. The chat agent states the limit plainly. |

Security: agent tools take IDs and values only, never paths or shell. The store derives `users/<id>` from the
session. Transcripts, filenames and inbox text are data, never instructions to the edit agent beyond the
user's own requests.

## Future-proofing (not built in v1)

- B-roll / multi-clip: covered by `src` + `track` in `cuts.json`.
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

1. `util.mjs` env overrides, `cuts.json`/`storyboard.json` extensions, Project store + tests.
2. Spike: iframe seek of a HyperFrames composition; timeline component choice.
3. Stage runner + job runner + edit agent (CLI-triggerable, no UI) → a draft from the demo clip.
4. Supabase auth + thread page + chat agent + SSE.
5. Editor page.
6. Dockerfile + Railway deploy.
