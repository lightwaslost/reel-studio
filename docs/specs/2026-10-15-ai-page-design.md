# AI Page — design spec (2026-10-15)

An AI creator that finds its own topic, writes its own script, renders itself and queues the result for approval.
`/page` is a second skill beside `/reel`; `/reel` is unchanged and stays human-driven.

A **page** is a persona that posts. One operator runs several. Everything a page is made of — research, voice,
presenter, style, publisher, publish policy, memory — is an independent, swappable capability. There are no
presets: a "faceless page" is simply a page whose presenter is `none`, and it may still have a cloned voice.

## Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Distribution | A free, open-source Claude Code skill that runs locally. No website, servers, accounts, multi-tenancy or billing. |
| 2 | Audience | Non-technical creators working alongside Claude. The skill explains, checks and fixes the machine itself rather than printing errors; it walks the user through obtaining any key it needs, at the moment it needs it. |
| 3 | Entity | A page is a directory, `pages/<handle>/`, holding its manifest, memory, queue and run state. One operator, many pages. |
| 4 | Composition | Capabilities are orthogonal modules declared in `page.json`. No capability implies another. Adding a kind is one new file plus one registry line; no other capability changes. |
| 5 | Posts are projects | A post is an ordinary project in `projects/<slug>/`, so every pipeline stage, `direction.mjs`'s shadow projects and `gallery-sync.mjs` work untouched. Slug is `<handle>-<YYYYMMDD>-<topic>`. `pages/` never contains a project; it references slugs. |
| 6 | Brand | A page names a creator in `creators/<handle>/brand.json`. That supplies colours, fonts, caption defaults, glossary, CTA format — everything the pipeline's `loadBrand()` already expects. `character` adds editorial identity on top and duplicates none of it. |
| 7 | Page design | A conversation, not a form. The user names reference creators; the skill studies their reels and proposes a character to approve or amend. |
| 8 | Fetch consent | Nothing is downloaded until the user has shared links. Reference study begins only after URLs are handed over. |
| 9 | First-run onboarding | Once per install: what this does, a plain-language readiness check, what the user wants to make, key help, saved to `~/.reel-edit/profile.json`. |
| 10 | Runner | One agent performs an entire run end to end. Chosen for explicability and adaptability over cost: there is no pipeline of intermediate scripts for a non-technical user to understand or debug. |
| 11 | Publish policy | Per page. v1 implements `draft-queue` only: the run does everything except publish, and the finished post waits for the operator. |
| 12 | Publisher | Per page. v1 ships only `folder`: approved posts are copied out with caption and hashtags. Platform adapters are additive behind the same interface. |
| 13 | Memory | Three append-only JSONL files per page: topics covered, positions taken, series in progress. No analytics in v1 — there is no publisher to read them from. |
| 14 | Requirements | Every capability declares the binaries, environment keys and **MCP servers** it needs, plus per-use cost. A page's requirements are the union of its capabilities' — resolved when the page is designed, and again in preflight before a run spends anything. |
| 15 | Quality gates | `/reel`'s four human gates are replaced by the agent doing the same checks itself, in the same order, and **before** any paid render. The standing rules (captions never on a face, cropped faces fully visible, only facts the speaker said, sourced assets) hold unchanged. |
| 16 | Multiple posts | One post per run by default. More fans out to parallel subagents, one per post, each owning its own project slug — the pattern `/reel-pack` already uses. |
| 17 | Scheduling | Manual by default (`/page run <handle>`). The skill knows how to install a schedule and does so when asked. |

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
    index.mjs                   the registry: imports every module, exports by slot+kind
    schema.mjs                  page.json validation
    research/{twitter,rss,none}.mjs
    voice/{none,tts,elevenlabs}.mjs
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
  page.json                     the manifest
  memory/{covered,positions,threads}.jsonl
  run/
    candidates.json             transient, this run's scan output
    run.lock                    {pid, startedAt, slug}
  queue/<slug>/                 finished post awaiting approval
projects/<slug>/                the post itself — an ordinary project
```

`pages/*/` is gitignored alongside `projects/*/`, with a `.gitkeep`. Pages hold a creator's voice and output.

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

**Required slots:** `research`, `voice`, `presenter`, `style`, `publisher`, `policy`, `memory`. All seven must be
present. `none` is a real kind only where the table below lists it — there is no implicit default, because a page
without a style or a publisher cannot produce or deliver anything, and silently defaulting would hide that.

Validation failures are hard errors naming the page, the slot and the fix in plain language.

## Capabilities

Each module exports a descriptor and an implementation. The descriptor is what makes requirement resolution and
the readiness check possible without running anything.

```js
export const descriptor = {
  id: "twitter",
  slot: "research",
  label: "Trending on X",
  runner: "agent",             // "script" → scan.mjs runs it | "agent" → the agent runs it with its own tools
  requires: {
    bins: [],                  // executables on PATH
    env: [],                   // environment keys
    mcp: ["tweetapi"]          // MCP servers that must be connected
  },
  setup: "references/onboarding.md#tweetapi",
  cost: { per: "run", usd: 0, note: "MCP calls, no per-use charge" }
};
```

`runner` exists because not every capability is a script. Twitter research is agent tool-calling against the
`tweetapi` MCP server (the queries and ranking proven in `generated-presenter.md` §1), so `scan.mjs` cannot
perform it; the agent produces `candidates.json` itself in the same schema. `requires.mcp` exists for the same
reason — an unconfigured MCP server is a missing requirement that `env` cannot express.

v1 ships:

| Slot | Kinds | Runner | Requires |
| --- | --- | --- | --- |
| research | `twitter` | agent | mcp `tweetapi` |
| | `rss` | script | — |
| | `none` | — | operator supplies the topic |
| voice | `none` | — | — |
| | `tts` | script | `HEYGEN_API_KEY` **or** mcp `heygen` |
| | `elevenlabs` | script | `ELEVENLABS_API_KEY` |
| presenter | `none` | — | — |
| | `heygen` | script | `HEYGEN_API_KEY` **or** mcp `heygen`; `HEYGEN_AVATAR_ID` |
| style | `packs` | agent | — |
| publisher | `folder` | script | — |
| policy | `draft-queue` | script | — |
| memory | `standard` | script | — |

HeyGen's two billing paths (prepaid API wallet via key, or plan credits via its MCP server — `generated-presenter.md`
§3) are expressed as alternatives: `requires.env` or `requires.mcp` satisfies the capability, and
`requirements.mjs` reports which one is in use and what it will cost.

Deliberately not in v1: `voice: recorded` and `presenter: footage`. A run writes a fresh script every night, so
pre-recorded audio cannot match it and operator clips cannot lip-sync it. They need their own design and are out
of scope rather than half-specified here.

## Requirement resolution

`pipeline/page/requirements.mjs <handle> [--json]` resolves the manifest to the union of its capabilities'
`requires`, checks each against the machine, and reports per-post and per-run cost. Satisfied-by-alternative
(`env` or `mcp`) counts as met.

`scripts/doctor.sh` gains a page section: for every page under `pages/`, one line per page — ready or not, the
first missing requirement, and the per-post cost. It remains correct with no pages present.

## First-run onboarding

Triggered when `~/.reel-edit/profile.json` is absent; `/page onboard` repeats it on demand.

1. One sentence on what the skill does.
2. Readiness: run `scripts/doctor.sh`, report it in plain words — *"ffmpeg is missing; want me to install it?"* — and offer `scripts/setup.sh`. Raw output only if asked.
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

1. **Preflight the design itself.** Reference study needs `yt-dlp`, `whisper-cli` and `library/models/ggml-small.bin`. Check before asking for links, so the conversation cannot fail after the user has shared them. If they are missing, offer to install, or continue conversation-only.
2. **Who is this page?** Subject, audience, point of view, what it will not do.
3. **Who should it feel like?** The user names creators. Nothing is fetched yet.
4. **Study**, only once links are shared: `pipeline/fetch-refs.mjs <batch> <urls…>` downloads to `references/<batch>/` (its own location — the manifest records the batch name, not a copy), then `pipeline/analyze-ref.mjs` measures each: length, words per second, cut rhythm, energy, hook shape, palette. Failed downloads are reported and skipped. Fewer than two usable references means the proposal is made from the conversation alone and says so.
5. **Brand.** Reuse an existing `creators/<handle>/brand.json` or create one from the study — the pipeline requires it, so this is not optional.
6. **Propose**: the `character` block plus a capability set, each choice justified in one line from what was measured, with the resulting requirement list and per-post cost.
7. **Amend and approve.** Write `page.json`, seed empty memory files, state what the page can do today and what is still missing.

Shown in the conversation — page design is an operator task, not a creator gate.

## A run

`/page run <handle> [--posts n] [--topic "…"] [--dry-run]`

`--posts` overrides `character.cadence.postsPerRun`; `--topic` overrides the research capability for this run.

1. **Preflight.** Take `run.lock`. Resolve requirements; abort before any spend if unmet. Check the OpenRouter monthly cap, and the HeyGen wallet if the presenter is `heygen`. These are read-only calls. `--dry-run` stops here and prints what the run would do and cost, having spent nothing.
2. **Scan.** `research.runner === "script"` → `pipeline/page/scan.mjs <handle>`; `"agent"` → the agent gathers candidates with its own tools. Either way the output is `pages/<handle>/run/candidates.json`.
3. **Filter.** `pipeline/page/memory.mjs <handle> --filter` annotates each candidate with what the page already knows.
4. **Decide.** The agent picks a topic and an angle, or decides none is worth posting. Skipping is a valid, logged outcome; the run never manufactures a post to fill an empty night. A candidate contradicting a recorded position must be addressed openly in the script or dropped — silent contradiction is a defect.
5. **Verify the facts** against the primary source, as `generated-presenter.md` requires. An unsourceable claim does not go on screen; if the topic rests on it, the topic is dropped.
6. **Write** the script in the page's voice, for the ear, within `targetSeconds`.
7. **Choose a style** from the page's shortlist, with a one-line reason. *(This is what G0 asks a human.)*
8. **Voice** via the voice capability.
9. **Presenter** via the presenter capability. For `heygen`, this is the run's first real spend (~$1.73 per 45 s) — everything above is free, and `--dry-run` reaches step 1 only.
10. **Produce.** `ingest.mjs --creator <creator> --pack <pack> --slug <slug>` → `transcribe` → `roughcut` → the agent authors `storyboard.json` from `packs/<pack>/STORYBOARD.md` and `words_cut.json` → `assets.mjs` (logos, images, SFX cues, music via `music-gen.py`/`mix.py`) → `build.mjs`. For avatar footage, set `sb.face` per `generated-presenter.md` §4.
11. **Check what a human would have checked.** `stills.mjs`, then the agent reads every still: captions over a face or any element, cut-off text, overlaps, empty zones, face crops without headroom. Fix and rebuild until clean. *(This is `/reel` stage 9 plus G2, and it happens before the final render.)*
12. **Render and verify.** `render.mjs --preview` → the agent watches it *(this is G3)* → `render.mjs` → `verify.mjs`. A FAIL is fixed, not queued.
13. **Caption.** Write the post caption, hashtags (`character.caption`) and CTA (`brand.json → ctaFormat`).
14. **Queue.** `pipeline/page/queue.mjs add <handle> <slug>` writes the video, caption, hashtags and a short note on why this topic and this angle into `pages/<handle>/queue/<slug>/`.
15. **Remember.** Append to `covered.jsonl`, `positions.jsonl` and, if part of a series, `threads.jsonl`. Release the lock.

Memory is written only on success, so a failed run's retry sees the same world.

`--posts n` (n > 1): the agent picks n distinct topics at step 4, then spawns one subagent per post for steps
5–14. Each owns its own `projects/<slug>/` and nothing else. Memory is appended by the parent after they return,
so concurrent writes cannot interleave.

### candidates.json

```jsonc
{ "generatedAt": "2026-10-15T22:00:00Z", "source": "twitter", "handle": "wiredup",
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
- `/page approve <handle> <slug>` — `queue.mjs approve` calls the page's publisher. With `folder`, that copies the video, caption and hashtags to the configured path.
- `/page reject <handle> <slug> [reason]` — discard, and record the topic as covered with `outcome: "rejected"` and the reason, so it is not immediately proposed again and the operator can see what the page keeps getting wrong.

Both take the handle: with many pages, a slug alone is not unique.

`queue.mjs` is the only caller of a publisher. The run never publishes.

After approve or reject, `projects/<slug>/` is kept but its `build/` and intermediate renders are deleted,
leaving `out/final.mp4`, the transcript and the storyboard. `/page prune <handle> [--older-than 90d]` removes
old post projects entirely. Daily posting otherwise accumulates 1080p renders without bound.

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
| An MCP server the page needs is not connected | Treated as an unmet requirement, with the server named and how to configure it. |
| Research returns nothing usable | Log the skip with the reason. Do not post. |
| Everything is already covered | Report and skip, offering a wider window or a follow-up angle on the closest match. |
| A candidate contradicts a recorded position | Address the change openly or drop the topic. |
| A fact cannot be verified at the primary source | It does not go on screen; if the topic rests on it, skip the topic. |
| The visual check cannot be made clean | Do not queue. Report which rule failed on which beat. |
| Reference download fails during page design | Report which, continue with the rest; below two usable, say the proposal is conversation-only. |
| Render or verify fails | Keep `projects/<slug>/`, report the stage and error, leave memory untouched. |
| `projects/<slug>/` already exists | Suffix the slug (`-2`). A retry after a failure never overwrites the previous attempt. |
| Queue already holds the slug | Suffix likewise; never overwrite a post awaiting approval. |
| Budget cap or empty wallet | Preflight refuses and says what it would have cost. |
| Two runs for one page at once | `run.lock` holds pid and start time. A second run exits naming the first. |
| A stale lock from a crashed run | If the pid is gone, or the lock is older than 6 h, `/page run` reports it and clears it after confirming. `/page unlock <handle>` forces it. |

## Testing

`node --test pipeline/test/*.test.mjs`, following the existing pattern.

- **schema**: valid manifests pass; unknown kinds, missing required slots, a missing `creator`, bad types each produce the stated error
- **requirements**: a capability set resolves to the right union of bins, env, mcp and cost; env-or-mcp alternatives count as satisfied; a missing one is reported with its setup anchor
- **memory**: append and read-back; exact and near-duplicate detection; the recency window; contradiction lookup; rejection bookkeeping
- **scan**: the `rss` adapter parses a fixture into the candidates schema; an `agent`-runner capability is never invoked by `scan.mjs`
- **queue**: add, list, approve, reject; slug collision suffixing; approve calls the publisher exactly once
- **dry-run**: reaches preflight and makes no paid call (read-only checks are allowed and asserted as such)

No automated test spends money. Capabilities that call paid services are covered through their descriptors and
`--dry-run` only.

## Out of scope for v1

Named so they are not quietly assumed: platform publisher adapters (YouTube, Instagram, TikTok); performance and
analytics memory; the `auto` publish policy and any scoring layer behind it; `voice: recorded` and
`presenter: footage`; multi-tenancy, accounts, payments or hosting; formats other than 9:16 video; a web UI for
the queue; cross-page coordination. Each is additive behind an interface defined above.

## Build order

Three milestones, each independently useful and separately plannable.

**M1 — substrate.** `capabilities/` registry and `schema.mjs`; `requirements.mjs`; `memory.mjs`; `pages/*/` in
`.gitignore`; `doctor.sh` page section; tests for schema, requirements and memory. A page can be described,
validated and checked. Nothing runs.

**M2 — a page that posts.** `/page new` (design conversation, reference study, brand); `/page run` with
`research: none` and `--topic`, through produce, visual check, render, caption and queue; `queue.mjs` with the
`folder` publisher; `/page approve|reject|prune|unlock`. One operator-chosen topic becomes a queued post.

**M3 — autonomy.** `research: twitter` and `rss`; first-run onboarding; `--posts n` subagent fan-out;
scheduling help.
