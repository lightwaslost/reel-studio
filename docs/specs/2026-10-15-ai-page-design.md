# AI Page — design spec (2026-10-15)

An AI creator that finds its own topic, writes its own script, renders itself and queues the result for approval.
`/page` is a second skill beside `/reel`; `/reel` is unchanged and stays human-driven.

A **page** is a persona that posts. One operator runs several. Everything a page is made of — research, voice,
presenter, style, publisher, publish policy, memory — is an independent, swappable capability declared in a
manifest. There are no presets: a faceless page is a page whose presenter is `none`, and it may still carry a
cloned voice.

## Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Distribution | A free, open-source Claude Code skill that runs locally. No website, servers, accounts, multi-tenancy or billing. |
| 2 | Audience | Non-technical creators working alongside Claude. The skill explains, checks and fixes the machine itself rather than printing errors; it walks the user through obtaining any key it needs, at the moment it needs it. |
| 3 | Entity | A page is a directory, `pages/<handle>/`, holding its manifest, memory, queue and run state. One operator, many pages. |
| 4 | Composition | Capabilities are orthogonal modules declared in `page.json`. No capability implies another. Adding a kind is one new file plus one registry line. |
| 5 | Posts are projects | A post is an ordinary project in `projects/<slug>/`, so every pipeline stage works untouched and `gallery-sync.mjs` stays correct. Slug is `<handle>-<YYYYMMDD>-<topic>`. `pages/` never contains a project; it references slugs. |
| 6 | Brand | A page names a creator. `creators/<creator>/brand.json` supplies colours, fonts, caption defaults, `defaultPack`, `cta.format` and `dont` — what `loadBrand()` already expects — and `creators/<creator>/glossary.json` supplies ASR terms. `character` adds editorial identity on top. Where `character.never` and brand `dont` overlap, the union applies: both are prohibitions and neither overrides the other. |
| 7 | Faceless is work, not a flag | `presenter: none` requires a voice-only ingest path **and** per-pack faceless layout. `compose-kit.page()` already takes `faceless: true`, but no pack passes it today. See *Faceless* below. |
| 8 | Page design | A conversation, not a form. The user names reference creators; the skill studies their reels and proposes a character to approve or amend. |
| 9 | Fetch consent | Nothing is downloaded until the user has shared links. |
| 10 | First-run onboarding | Once per install, saved to `~/.reel-edit/profile.json`. |
| 11 | Runner | One agent performs an entire run end to end. Chosen for explicability and adaptability over cost: there is no pipeline of intermediate scripts for a non-technical user to understand or debug. |
| 12 | Publish policy | Per page. v1 implements `draft-queue` only. |
| 13 | Publisher | Per page. v1 ships only `folder`. Platform adapters are additive behind the same interface. |
| 14 | Memory | Three append-only JSONL files per page: topics covered, positions taken, series in progress. No analytics in v1 — there is no publisher to read them from. |
| 15 | Requirements | Every capability declares the binaries, environment keys and MCP servers it needs, plus per-use cost. A page's requirements are the union of its capabilities' — resolved at design time and again in preflight. |
| 16 | Quality gates | `/reel`'s human gates are replaced by the agent performing the same checks itself, as early as each can be performed, and the expensive ones **before** any paid render. The standing rules — captions never on a face or any element, cropped faces fully visible, only facts the speaker said, every asset sourced — hold unchanged. |
| 17 | Multiple posts | One post per run by default. More fans out to parallel subagents, one per post, each owning its own project slug. |
| 18 | Scheduling | Manual by default. The skill installs a schedule when asked. |

## Layout

```
.claude/skills/page/
  SKILL.md                      onboarding, design, run, queue, schedule
  references/
    page-design.md              the design conversation; studying reference creators
    onboarding.md               first-run flow; per-capability key help (anchors)
    run.md                      the run, step by step, with the decision contract
    capabilities.md             every capability, its requirements and cost
pipeline/page/
  capabilities/
    index.mjs                   registry: imports every module, exports by slot+kind
    schema.mjs                  page.json validation, including cross-slot rules
    research/{twitter,rss,none}.mjs
    voice/{tts,elevenlabs}.mjs
    presenter/{none,heygen}.mjs
    style/packs.mjs
    publisher/folder.mjs
    policy/draft-queue.mjs
    memory/standard.mjs
  scan.mjs                      runs script-side research adapters → candidates.json
  memory.mjs                    append, read, dedupe, contradiction lookup, --filter
  queue.mjs                     list | add | approve | reject
  requirements.mjs              resolve a page to bins, env, mcp and per-post cost
pages/<handle>/
  page.json
  memory/{covered,positions,threads}.jsonl
  run/
    candidates.json             transient, this run's scan output
    run.lock                    {pid, startedAt, slug}
  queue/<slug>/
projects/<slug>/                the post itself — an ordinary project
```

`pages/*/` is gitignored alongside `projects/*/`, with a `.gitkeep`.

## Faceless

`presenter: none` is the headline capability and the one with no existing run path. Making it real is two
contained pieces of work, both in M2.

**1 · Voice-only ingest.** `pipeline/ingest.mjs` requires a video (`args._[0]`) and encodes with libx264. It
writes two artifacts: `media/source.mp4` and `media/source.wav` (16 kHz mono). `transcribe.mjs` reads
`source.wav`; `roughcut.mjs` reads `source.mp4` and *produces* `media/cut.mp4`, which is what `build.mjs` copies
in and `compose-kit.page()` sources `#voice` from.

So ingest gains `--voice <audio>`, and it must emit **both** of ingest's normal artifacts: `source.mp4` (a black
1080×1920 / 30 fps video track matched to the audio duration, with the voice muxed as stream 1) and
`source.wav`. With those present, `transcribe` → `roughcut` → `build` → `stills` → `render` → `verify` run
unchanged and `cut.mp4` appears where it always does. No other stage changes.

**2 · Faceless packs.** 15 of 16 packs own their composition through `packs/<pack>/compose.mjs` → `page(api, …)`,
whose `faceless: true` branch omits the `#face` div while keeping `#voice`. No pack passes it today, and each
pack's `styles.css` positions `#face` itself, so a faceless layout is a per-pack change. `infographic-build` is
excluded: it is the one pack with no `compose.mjs`, rendering through `build.mjs`'s inline HTML around a
resolved `face` rect.

A faceless storyboard must also avoid the `face` layout itself. `verify.mjs` derives its face share from the
**storyboard layout timeline**, not the DOM, so a `face` chapter on a faceless pack is simply a black stretch
on screen that verify reports only as the WARN below. The run treats a `face` layout on a `presenter: none`
page as a storyboard defect and fixes it.

A pack declares `"facelessReady": true` in its `pack.json` once its compose passes the flag and its styles lay
out without a face. `schema.mjs` enforces the cross-slot rule: **a page with `presenter: none` may only list
packs that are `facelessReady`**, and the error names the offending packs. M2 ships this for the packs the first
page actually uses; the rest is an additive per-pack change, the same shape as any other pack edit.

`verify.mjs`'s `rest` leg scores face-only layout share and will WARN permanently on a faceless reel. That is a
warning, not a failure; the run reports it once and does not treat it as a defect.

`voice: none` is not a kind. A page must produce speech: `voice: none` with `presenter: none` yields no media at
all, and `words_cut.json` — required by `build`, `stills` and `render` — could never exist. A presenter that
speaks its own text is not in v1.

## The page manifest

`pages/<handle>/page.json`, validated by `capabilities/schema.mjs` on every read.

```jsonc
{
  "handle": "wiredup",
  "name": "Wired Up",
  "creator": "wiredup",              // creators/<creator>/brand.json — required, must exist
  "character": {
    "about": "What this page covers, in one paragraph.",
    "beliefs": ["Opinions it holds and will argue from."],
    "voice": "Register, sentence length, humour, what it never says.",
    "never": ["Topics or framings it refuses."],
    "caption": { "hashtags": 5, "style": "lowercase, no emoji" },
    "cadence": { "postsPerRun": 1, "targetSeconds": 45 }
  },
  "capabilities": {
    "research":  { "kind": "twitter", "queries": ["…"], "minLikes": 1500, "windowHours": 36 },
    "voice":     { "kind": "elevenlabs", "voiceId": "…" },
    "presenter": { "kind": "none" },
    "style":     { "kind": "packs", "packs": ["grid-collage", "archive-doc"], "pick": "agent" },
    "publisher": { "kind": "folder", "path": "~/Drafts/wiredup" },
    "policy":    { "kind": "draft-queue" },
    "memory":    { "kind": "standard", "recencyDays": 45 }
  },
  "references": { "batch": "wiredup-refs", "studied": "2026-10-15",
                  "creators": [{ "creator": "…", "url": "…", "usable": true }] },
  "createdAt": "2026-10-15"
}
```

All seven slots are required. `none` is a kind only where the table lists it; there is no implicit default,
because a page without a style or publisher cannot produce or deliver anything and a silent default would hide
that. Validation failures are hard errors naming the page, the slot and the fix in plain language.

## Capabilities

Each module exports a descriptor and an implementation. The descriptor makes requirement resolution and the
readiness check possible without running anything.

```js
export const descriptor = {
  id: "heygen",
  slot: "presenter",
  label: "HeyGen avatar",
  paths: [                                   // alternative ways to satisfy this capability
    { id: "api",  requires: { bins: ["heygen"], env: ["HEYGEN_API_KEY", "HEYGEN_AVATAR_ID"], mcp: [] },
      runner: "script", cost: { per: "post", usd: 1.73, note: "≈45 s, Avatar IV, prepaid API wallet" } },
    { id: "plan", requires: { bins: [], env: ["HEYGEN_AVATAR_ID"], mcp: ["heygen"] },
      runner: "agent",  cost: { per: "post", usd: 0, note: "plan credits, not the API wallet" } }
  ],
  setup: "references/onboarding.md#heygen"
};
```

`paths` exists because a capability can be satisfiable more than one way, and the way it is satisfied decides
**who runs it**. HeyGen bills either a prepaid API wallet through its CLI or plan credits through its MCP server
(`studio/references/topic.md` §3) — and a node script cannot call an MCP server, so the MCP path is necessarily
`runner: "agent"`. A capability with a single way to be satisfied declares one path. `requirements.mjs` reports
which path is active, its runner and its cost.

v1 ships:

| Slot | Kind | Path | Runner | Requires |
| --- | --- | --- | --- | --- |
| research | `twitter` | — | agent | mcp `tweetapi` |
| | `rss` | — | script | — |
| | `none` | — | script | operator supplies the topic |
| voice | `tts` | api | script | bin `heygen`, `HEYGEN_API_KEY` |
| | | plan | agent | mcp `heygen` |
| | `elevenlabs` | — | script | `ELEVENLABS_API_KEY` |
| presenter | `none` | — | script | packs must be `facelessReady` |
| | `heygen` | api | script | bin `heygen`, `HEYGEN_API_KEY`, `HEYGEN_AVATAR_ID` |
| | | plan | agent | mcp `heygen`, `HEYGEN_AVATAR_ID` |
| style | `packs` | — | agent | — |
| publisher | `folder` | — | script | — |
| policy | `draft-queue` | — | script | — |
| memory | `standard` | — | script | — |

Deliberately not in v1: `voice: recorded` and `presenter: footage`. A run writes a fresh script every night, so
pre-recorded audio cannot match it and operator clips cannot lip-sync it. They need their own design.

## Requirement resolution

`pipeline/page/requirements.mjs <handle> [--json]` resolves the manifest to the union of its capabilities'
requirements, picks the satisfied path per capability, and reports per-post and per-run cost.

**MCP legs are agent-checked.** `requirements.mjs` is node and `doctor.sh` is bash; neither can see which MCP
servers the agent's session has connected, and this repo has no `.mcp.json` — servers live in per-project
`mcpServers` blocks in the user's Claude config. So both report an mcp leg as `agent-checked: tweetapi`, and the
skill verifies it by confirming the tool is callable before the run proceeds. Preflight treats an unconfirmed
mcp leg exactly like a missing key: it fails before spending, naming the server. Tests assert the reporting
contract, not server presence.

`scripts/doctor.sh` gains a page section: one line per page under `pages/` — ready or not, the first unmet
requirement, the active path and the per-post cost. It stays correct with no pages present.

## First-run onboarding

Triggered when `~/.reel-edit/profile.json` is absent; `/page onboard` repeats it.

1. One sentence on what the skill does.
2. Readiness: run `scripts/doctor.sh`, report in plain words — *"ffmpeg is missing; want me to install it?"* — and offer `scripts/setup.sh`. Raw output only if asked.
3. Intent: edit a video I filmed (→ `/reel`), or make a page that posts for me (→ page design).
4. Keys: only those the chosen path needs, each with its cost and what happens without it. Starting with none is supported and is said so.
5. Save and never ask again.

```jsonc
// ~/.reel-edit/profile.json
{ "name": "…", "intent": "reel|page", "installedAt": "2026-10-15",
  "installed": ["ffmpeg", "whisper-cli"], "skipped": ["yt-dlp"], "version": 1 }
```

## Page design

`/page new [handle]` → a validated `page.json` and a studied reference set.

1. **Preflight the design.** Reference study needs `yt-dlp`, `whisper-cli` and `library/models/ggml-small.bin`. Check before asking for links, so the conversation cannot fail after the user has shared them. If missing, offer to install, or continue conversation-only.
2. **Who is this page?** Subject, audience, point of view, what it will not do.
3. **Who should it feel like?** The user names creators. Nothing is fetched yet.
4. **Study**, once links are shared: `pipeline/fetch-refs.mjs <batch> <urls…>` downloads to `references/<batch>/` (its own location — the manifest records the batch name, not a copy), then `pipeline/analyze-ref.mjs` measures each: length, words per second, cut rhythm, energy, hook shape, palette. Failed downloads are reported and skipped. Fewer than two usable references means the proposal is made from the conversation alone and says so.
5. **Brand.** Reuse an existing `creators/<creator>/brand.json` or create one from the study, plus `glossary.json` for names the page will say often. The pipeline requires a brand, so this is not optional.
6. **Propose**: the `character` block plus a capability set, each choice justified in one line from what was measured, with the resulting requirement list, active paths and per-post cost. If the proposal is faceless, only `facelessReady` packs are offered.
7. **Amend and approve.** Write `page.json`, seed empty memory files, state what the page can do today and what is still missing.

Shown in the conversation — page design is an operator task, not a creator gate.

## A run

`/page run <handle> [--posts n] [--topic "…"] [--dry-run]`

`--posts` overrides `character.cadence.postsPerRun`; `--topic` overrides the research capability for this run.

1. **Preflight.** Take `run.lock`. Resolve requirements and confirm agent-checked mcp legs; abort before any spend if unmet. Check the OpenRouter monthly cap by calling `imageUsage()` from `pipeline/lib/media.mjs` directly — `usage.mjs` only prints a human report and has no machine-readable output — and, on HeyGen's `api` path only, the wallet; on the `plan` path the wallet is not the budget that matters. These are read-only. `--dry-run` stops here and prints what the run would do and cost, having spent nothing.
2. **Scan.** `runner === "script"` → `pipeline/page/scan.mjs <handle>`; `"agent"` → the agent gathers candidates with its own tools. `research: none` is a script path that synthesises a single candidate from `--topic`, so steps 3–5 and 15 stay uniform. Output is always `pages/<handle>/run/candidates.json`.
3. **Filter.** `pipeline/page/memory.mjs <handle> --filter` annotates each candidate with what the page already knows.
4. **Decide.** The agent picks a topic and an angle, or decides none is worth posting. Skipping is a valid, logged outcome; the run never manufactures a post to fill an empty night. A candidate contradicting a recorded position must be addressed openly in the script or dropped — silent contradiction is a defect.
5. **Verify the facts** against the primary source, as `studio/references/topic.md` requires. An unsourceable claim does not go on screen; if the topic rests on it, the topic is dropped.
6. **Write** the script in the page's voice, for the ear, within `targetSeconds`.
7. **Choose a style** from the page's shortlist, with a one-line reason. This stands in for G0, but is weaker than it: real G0 (`direction.mjs`) renders engine stills of the creator's own footage, which requires `media/cut.mp4` and therefore the presenter spend. Style is chosen from text here, and the first visual evidence arrives at step 12.
8. **Voice** via the voice capability.
9. **Presenter.** For `heygen`, the run's first real spend (~$1.73 per 45 s on the api path); for `none`, `ingest --voice` takes the audio directly. Everything above this line is free. HeyGen's audio-driven render takes an `audio_url`, not a local file, so a wav from `voice: elevenlabs` is uploaded first with `heygen asset` — the `heygen` bin is already a declared requirement of the `api` path. Whether the `plan`/MCP path accepts caller-supplied audio at all is unverified; if it does not, `presenter: heygen` is `api`-path-only and `requirements.mjs` says so.
10. **Produce.** `ingest.mjs` (video, or `--voice <audio>` when faceless) `--creator <creator> --pack <pack> --slug <slug>` → `transcribe.mjs` → fix mangled brand words via `edits.json.fix` by word index, checking the index (whisper reliably mangles names on TTS audio) → `roughcut.mjs` → the agent authors `storyboard.json` from `packs/<pack>/STORYBOARD.md` and `words_cut.json` → `assets.mjs` (logos, images, SFX cues, music bed via `music-gen.py`) → `build.mjs`. For avatar footage, set `sb.face` per `studio/references/topic.md` §4. `/reel` stage 3 (`brief.json`, `notes.json`) is skipped deliberately: the agent wrote the script and has nothing to learn from reading it back.
11. **Check the stills.** `stills.mjs`, then the agent reads every one: captions over a face or any element, cut-off text, overlaps, empty zones, face crops without headroom. Fix and rebuild until clean. This is `/reel` stage 9 plus G2, and it happens before the final render.
12. **Preview, then render.** `render.mjs --preview` → the agent watches it (this is G3, and it is the only place reel-wide layers — carries, evidence boards — can be reviewed, because `stills.mjs` does not draw them) → `render.mjs` (mix and master via `mix.py`) → `verify.mjs`. A FAIL is fixed, not queued; the faceless `rest` WARN is reported once.
13. **Caption.** Write the caption, hashtags (`character.caption`) and CTA (`brand.json → cta.format`).
14. **Queue.** `pipeline/page/queue.mjs add <handle> <slug>` writes the video, caption, hashtags and a short note on why this topic and this angle into `pages/<handle>/queue/<slug>/`.
15. **Remember.** Append to `covered.jsonl`, `positions.jsonl` and, if part of a series, `threads.jsonl`. Release the lock.

Memory is written only on success, so a failed run's retry sees the same world.

`--posts n` (n > 1): the agent picks n distinct topics at step 4, then spawns one subagent per post for steps
5–14. Each owns its own `projects/<slug>/` and nothing else. Memory is appended by the parent after they return,
so concurrent writes cannot interleave.

### candidates.json

```jsonc
{ "generatedAt": "2026-10-15T22:00:00Z", "source": "twitter|rss|topic", "handle": "wiredup",
  "candidates": [
    { "id": "…", "topic": "…", "summary": "…", "url": "…", "score": 4200,
      "entities": ["OpenAI", "Anthropic"], "assets": ["https://…/media.jpg"],
      // added by `memory.mjs --filter`:
      "seen": { "covered": { "date": "2026-09-02", "angle": "…", "slug": "…" } | null,
                "positions": [{ "claim": "…", "stance": "against", "slug": "…" }] } }
  ] }
```

## Approval

- `/page queue <handle>` — list what is waiting.
- `/page approve <handle> <slug>` — `queue.mjs approve` calls the page's publisher. With `folder`, copies the video, caption and hashtags to the configured path.
- `/page reject <handle> <slug> [reason]` — discard, and record the topic as covered with `outcome: "rejected"` and the reason, so it is not immediately re-proposed and the operator can see what the page keeps getting wrong.

Both take the handle: with many pages, a slug alone is not unique. `queue.mjs` is the only caller of a
publisher; the run never publishes.

After approve or reject, `projects/<slug>/build/` and intermediate renders are deleted, leaving `out/final.mp4`,
the transcript and the storyboard. `/page prune <handle> [--older-than 90d]` removes old post projects entirely.
Daily posting otherwise accumulates 1080p renders without bound.

## Memory

Append-only JSONL, read whole — a year of daily posting is a few hundred lines.

```jsonc
// covered.jsonl
{ "date": "2026-10-15", "topic": "…", "angle": "…", "slug": "…",
  "outcome": "queued|approved|rejected", "reason": "…" }
// positions.jsonl
{ "claim": "…", "stance": "for|against|uncertain", "confidence": "high|medium|low",
  "slug": "…", "source": "https://…" }
// threads.jsonl
{ "series": "…", "part": 2, "nextHook": "…", "slug": "…" }
```

Deduplication is by normalised topic plus entity overlap within `memory.recencyDays`. A near-match is surfaced
to the agent as "you covered this on <date> from <angle>" rather than dropped — a genuine follow-up is a
legitimate post, and callbacks are the point of having memory.

## Errors and edge cases

| Situation | Behaviour |
| --- | --- |
| A requirement is unmet | Fail in preflight, before spending. Name the page, the capability and the fix. Never fail mid-run. |
| An mcp leg cannot be confirmed | Treated as unmet, naming the server and how to configure it. |
| `presenter: none` with a pack that is not `facelessReady` | Rejected by schema validation, at design time and on every read, naming the packs. |
| Research returns nothing usable | Log the skip with the reason. Do not post. |
| Everything is already covered | Report and skip, offering a wider window or a follow-up angle on the closest match. |
| A candidate contradicts a recorded position | Address the change openly or drop the topic. |
| A fact cannot be verified at the primary source | It does not go on screen; if the topic rests on it, skip the topic. |
| The stills check cannot be made clean | Do not queue. Report which rule failed on which beat. |
| Reference download fails during page design | Report which, continue with the rest; below two usable, say the proposal is conversation-only. |
| Render or verify fails | Keep `projects/<slug>/`, report the stage and error, leave memory untouched. |
| `projects/<slug>/` already exists | `queue.mjs`/the run resolve the slug **before** calling `ingest.mjs`, which overwrites silently. Suffix `-2`. A retry never overwrites a previous attempt. |
| Queue already holds the slug | Suffix likewise; never overwrite a post awaiting approval. |
| Budget cap or empty wallet | Preflight refuses and says what it would have cost. |
| Two runs for one page at once | `run.lock` holds pid and start time. A second run exits naming the first. |
| A stale lock from a crashed run | If the pid is gone, or the lock is older than 6 h, `/page run` reports and clears it after confirming. `/page unlock <handle>` forces it. |

## Testing

`node --test pipeline/test/*.test.mjs`, following the existing pattern.

- **schema**: valid manifests pass; unknown kinds, missing slots, a missing `creator`, bad types, and `presenter: none` with a non-`facelessReady` pack each produce the stated error
- **requirements**: a capability set resolves to the right union; the satisfied path is chosen and reported with its runner and cost; mcp legs are reported as agent-checked; a missing requirement carries its setup anchor
- **memory**: append and read-back; exact and near-duplicate detection; the recency window; contradiction lookup; rejection bookkeeping
- **scan**: `rss` parses a fixture into the candidates schema; `none` synthesises one candidate from a topic; an `agent`-runner capability is never invoked by `scan.mjs`
- **slug resolution**: an existing `projects/<slug>/` yields a suffixed slug before ingest is called
- **queue**: add, list, approve, reject; slug collision suffixing; approve calls the publisher exactly once
- **dry-run**: reaches preflight and makes no paid call (read-only checks allowed and asserted as such)

No automated test spends money. Paid capabilities are covered through their descriptors and `--dry-run` only.

## Out of scope for v1

Platform publisher adapters (YouTube, Instagram, TikTok); performance and analytics memory; the `auto` publish
policy and any scoring layer behind it; `voice: recorded`, `presenter: footage` and presenters that speak their
own text; faceless support for every pack (v1 does the packs the first page uses); multi-tenancy, accounts,
payments or hosting; formats other than 9:16 video; a web UI for the queue; cross-page coordination. Each is
additive behind an interface defined above.

## Build order

Three milestones, each independently useful and separately plannable.

**M1 — substrate.** `capabilities/index.mjs` and `schema.mjs` (including the faceless cross-slot rule);
`requirements.mjs`; `memory.mjs`; `pages/*/` in `.gitignore`; the `doctor.sh` page section; tests for schema,
requirements and memory. Every capability module is created in M1 but **exports its descriptor only** — the
implementation is a stub that throws "not implemented in M1". That is what lets M1 validate a manifest and
resolve requirements before any capability can run. M2 and M3 fill the implementations in. A page can be
described, validated and checked; nothing runs.

**M2 — a page that posts.** Capability modules `research/none`, `voice/elevenlabs`, `presenter/none`,
`presenter/heygen`, `style/packs`, `publisher/folder`, `policy/draft-queue`, `memory/standard`. The faceless
work from *Faceless*: `ingest.mjs --voice`, and `facelessReady` for the packs the first page uses. `/page new`
(design conversation, reference study, brand). `/page run` with `--topic`, through produce, stills check,
preview, render, caption and queue. `queue.mjs` with `approve`/`reject`/`prune`, and `/page unlock`. One
operator-chosen topic becomes a queued post.

**M3 — autonomy.** `research/twitter` (agent, `tweetapi`) and `research/rss`; `voice/tts`; first-run onboarding;
`--posts n` subagent fan-out; scheduling help.
