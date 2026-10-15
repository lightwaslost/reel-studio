# AI Page — design spec (2026-10-15)

An AI creator that finds its own topic, writes its own script, renders itself and queues the result for approval.
`/page` is a second skill beside `/reel`; `/reel` is unchanged and stays human-driven.

A **page** is a persona that posts. One operator runs several. Everything a page is made of — voice, presenter,
style, research, publisher, publish policy, memory — is an independent, swappable capability. There are no
presets: a "faceless page" is simply a page whose presenter is `none`, and it may still have a cloned voice.

## Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Distribution | A free, open-source Claude Code skill that runs locally. No website, servers, accounts, multi-tenancy or billing. |
| 2 | Audience | Non-technical creators, but working alongside Claude. The skill explains, checks and fixes the machine itself rather than printing errors; it walks the user through obtaining any key it needs, at the moment it needs it. |
| 3 | Entity | A page is a directory, `pages/<handle>/`. One operator, many pages. `creators/<handle>/brand.json` stays what it is — a brand kit for a real human — and a page may reference one. |
| 4 | Composition | Capabilities are orthogonal modules declared in `page.json`. No capability implies another. Adding a capability never requires editing another capability's code. |
| 5 | Page design | A conversation, not a form. The user names reference creators; the skill studies their reels with the existing `/reel-pack` machinery and proposes a character to approve or amend. |
| 6 | Fetch consent | Nothing is downloaded until the user has actually shared links. Reference study begins only after the user hands over URLs. |
| 7 | First-run onboarding | Once per install: what this does, a plain-language readiness check, what the user wants to make, key help, saved to `~/.reel-edit/profile.json` so it never asks twice. |
| 8 | Runner | One agent performs an entire run end to end. Chosen for explicability and adaptability over cost: there is no pipeline of intermediate scripts for a non-technical user to understand or debug. |
| 9 | Publish policy | Per page. v1 default `draft-queue`: the run does everything except publish, and the finished post waits for the operator. `auto` exists in the schema and is not implemented in v1. |
| 10 | Publisher | Per page. v1 ships only the `folder` adapter: approved posts land in a directory with their caption and hashtags. Platform adapters are a later, additive change behind the same interface. |
| 11 | Memory | Three append-only JSONL files per page: topics covered, positions taken, series in progress. No analytics in v1 — there is no publisher to read them from. |
| 12 | Key derivation | Every capability declares the binaries, environment keys and per-use cost it requires. A page's requirements are the union of its capabilities'. Checked when the page is designed, and again before a run spends anything. |
| 13 | Multiple posts | One post per run by default. More than one fans out to parallel subagents, one per post, each owning its own post directory — the pattern `/reel-pack` already uses for parallel pack builds. |
| 14 | Scheduling | Manual by default (`/page run <handle>`). The skill knows how to install a schedule and does so when the user asks for one. |
| 15 | Reuse | A run delegates to the existing pipeline for everything it already does: ingest, transcribe, roughcut, storyboard, assets, build, render, verify. `/page` adds the decisions in front of it and the queue behind it. |

## Layout

```
.claude/skills/page/
  SKILL.md                  the skill: onboarding, design, run, schedule
  references/
    page-design.md          the design conversation; studying reference creators
    onboarding.md           first-run flow and key help, per capability
    run.md                  the night run, step by step, with the decision contract
    capabilities.md         the registry: every capability, its requirements and cost
pages/<handle>/
  page.json                 the manifest (below)
  memory/
    covered.jsonl           topics already posted about
    positions.jsonl         claims made, so the page cannot contradict itself
    threads.jsonl           running series and their next hook
  references/               reference study output, written during page design
  posts/<slug>/             one post; a normal project dir, so pipeline stages work unchanged
  queue/                    finished posts awaiting approval
pipeline/page/
  scan.mjs                  research adapters → candidates.json
  memory.mjs                read, append, dedupe, contradiction lookup
  queue.mjs                 move an approved post to its publisher
  requirements.mjs          resolve a page's capabilities to binaries, keys and cost
```

`pages/` is gitignored, like `projects/` — a page holds a creator's voice and output, not source.

## The page manifest

`pages/<handle>/page.json`. Every capability is `{ "kind": "<id>", ...options }`; `kind: "none"` is always valid.

```jsonc
{
  "handle": "wiredup",
  "name": "Wired Up",
  "character": {
    "about": "What this page covers, in one paragraph.",
    "beliefs": ["Opinions it holds and will argue from."],
    "voice": "How it talks: register, sentence length, humour, what it never says.",
    "never": ["Topics or framings it refuses."],
    "cadence": { "postsPerRun": 1, "targetSeconds": 45 }
  },
  "capabilities": {
    "research":  { "kind": "twitter", "queries": ["…"], "minLikes": 1500, "windowHours": 36 },
    "voice":     { "kind": "elevenlabs", "voiceId": "…" },
    "presenter": { "kind": "none" },
    "style":     { "kind": "packs", "packs": ["grid-collage", "archive-doc"], "pick": "agent" },
    "publisher": { "kind": "folder", "path": "~/Drafts/wiredup" },
    "policy":    { "kind": "draft-queue" },
    "memory":    { "kind": "standard" }
  },
  "references": [{ "creator": "…", "url": "…", "studied": "2026-10-15" }],
  "createdAt": "2026-10-15"
}
```

The manifest is validated against a schema on every read. An unknown `kind`, or a capability whose requirements
are unmet, is a hard error with a plain-language message naming the page and the missing piece.

## Capabilities

Each capability is a module exporting a descriptor and an implementation. The descriptor is what makes key
derivation and the readiness check possible without running anything.

```js
export const descriptor = {
  id: "elevenlabs",            // unique within its slot
  slot: "voice",               // research | voice | presenter | style | publisher | policy | memory
  label: "ElevenLabs clone",   // shown to the user
  requires: {
    bins: [],                  // executables that must be on PATH
    env: ["ELEVENLABS_API_KEY"],
    setup: "references/onboarding.md#elevenlabs"   // how the skill talks the user through it
  },
  cost: { per: "post", usd: 0.10, note: "≈45 s of speech" }
};
```

v1 ships these:

| Slot | Kinds |
| --- | --- |
| research | `twitter` (the queries and ranking already proven in `generated-presenter.md`), `rss`, `none` (operator supplies the topic) |
| voice | `none`, `tts` (HeyGen TTS), `elevenlabs` (clone), `recorded` (operator's own files) |
| presenter | `none` (faceless), `heygen` (avatar), `footage` (operator's clips) |
| style | `packs` (a shortlist from the 16; the agent picks per post, or `pick: "fixed"`) |
| publisher | `folder` |
| policy | `draft-queue` |
| memory | `standard`, `none` |

A slot with no entry defaults to `none`. Adding a kind means adding one file and listing it; nothing else changes.

## First-run onboarding

Triggered when `~/.reel-edit/profile.json` is absent. Runs once; `/page onboard` repeats it on demand.

1. One sentence on what the skill does.
2. Readiness: run `scripts/doctor.sh`, then report it in plain words — *"ffmpeg is missing; want me to install it?"* — and offer to run `scripts/setup.sh`. Never show raw output unless asked.
3. Intent: edit a video I filmed (→ `/reel`), or make a page that posts for me (→ page design).
4. Keys: only those the chosen path needs, each with what it costs and what happens without it. Starting with nothing is a supported answer and is stated as such.
5. Save name, intent and what was installed. Never ask again.

## Page design

`/page new [handle]`. Produces a validated `page.json` and a studied reference set.

1. **Who is this page?** Subject, audience, point of view, what it will not do.
2. **Who should it feel like?** The user names creators. Nothing is fetched yet.
3. **Study**, once links are shared: `pipeline/fetch-refs.mjs` downloads them, `reel-pack`'s `analyze-ref.sh`
   measures each — length, words per second, cut rhythm, hook shape, palette, caption style. Posts that fail to
   download are reported and skipped; the study proceeds with the rest. Fewer than two usable references means
   the proposal is made from the conversation alone, and says so.
4. **Propose a character**: the `character` block plus a recommended capability set, each choice justified in one
   line from what was measured, and the resulting key list and per-post cost.
5. **Amend and approve.** Write `page.json`, seed empty memory files, confirm what the page can do today and what
   is still missing a key.

The proposal is shown in the conversation. No review page: page design is an operator task, not a creator gate.

## A run

`/page run <handle> [--posts n] [--topic "…"] [--dry-run]`

One agent performs the run, delegating the deterministic work to existing scripts:

1. **Preflight** — resolve the page's requirements; abort before any spend if something is missing. Check the
   OpenRouter monthly cap and, if the presenter is `heygen`, the wallet balance. `--dry-run` stops here and prints
   what the run would do and cost.
2. **Scan** — `pipeline/page/scan.mjs <handle>` runs the research adapter and writes `candidates.json`.
3. **Filter** — `pipeline/page/memory.mjs <handle> --filter` drops anything already covered and annotates each
   remaining candidate with any position the page has already taken on it.
4. **Decide** — the agent picks a topic and an angle, or decides none is worth posting. Skipping is a valid,
   logged outcome; the run never manufactures a post to avoid an empty night. A candidate that contradicts a
   recorded position must either be addressed openly in the script or dropped — never silently contradicted.
5. **Verify the facts** against the primary source, as `generated-presenter.md` already requires. A claim that
   cannot be sourced does not go on screen.
6. **Write** the script in the page's voice, for the ear, within `targetSeconds`.
7. **Choose a style** from the page's shortlist, with a one-line reason.
8. **Produce** — voice via the voice capability; presenter via the presenter capability; then the normal pipeline:
   ingest → transcribe → roughcut → storyboard → assets → build → stills → render → verify. Gates are skipped:
   the page's manifest already answers what G0 and G1 ask a human.
9. **Queue** — `pipeline/page/queue.mjs` writes the post, its caption, hashtags and a short note on why this topic
   and this angle, into `pages/<handle>/queue/<slug>/`.
10. **Remember** — append to `covered.jsonl`, `positions.jsonl` and, if part of a series, `threads.jsonl`.

Memory is written only on success. A failed run leaves memory untouched so a retry sees the same world.

`--posts n` with n > 1 fans out: the agent picks n distinct topics in step 4, then spawns one subagent per post
for steps 5–10. Each subagent owns `pages/<handle>/posts/<slug>/` and nothing else; memory is appended by the
parent after they return, so concurrent writes cannot interleave.

## Approval

`/page queue <handle>` lists what is waiting. `/page approve <slug>` hands the post to the publisher; with the
`folder` publisher that means copying the video, caption and hashtags to the configured directory.
`/page reject <slug> [reason]` discards it and records the topic as covered with `outcome: "rejected"` and the
reason, so the page does not immediately propose it again and the operator can see what it keeps getting wrong.

## Memory

Append-only JSONL. Read whole — these are small, a year of daily posting is a few hundred lines.

```jsonc
// covered.jsonl
{ "date": "2026-10-15", "topic": "…", "angle": "…", "slug": "…", "outcome": "queued|approved|rejected", "reason": "…" }
// positions.jsonl
{ "claim": "…", "stance": "for|against|uncertain", "confidence": "high|medium|low", "slug": "…", "source": "https://…" }
// threads.jsonl
{ "series": "…", "part": 2, "nextHook": "…", "slug": "…" }
```

Deduplication is by normalised topic plus entity overlap, with a recency window from the manifest. A near-match
is surfaced to the agent as "you covered this on <date> from <angle>" rather than silently dropped — a genuine
follow-up is a legitimate post, and a callback is the point of having memory.

## Errors and edge cases

| Situation | Behaviour |
| --- | --- |
| A required key or binary is missing | Fail in preflight, before spending. Name the page, the capability and the fix. Never fail mid-run. |
| Research returns nothing usable | Log the skip with the reason. Do not post. |
| Everything is already covered | Report it and skip, offering a wider window or a follow-up angle on the closest match. |
| A candidate contradicts a recorded position | The agent must address the change openly or drop the topic. Silent contradiction is a defect. |
| A fact cannot be verified at the primary source | It does not go on screen. If the whole topic rests on it, skip the topic. |
| Reference download fails during page design | Report which, continue with the rest; below two usable references, say the proposal is conversation-only. |
| Render or verify fails | Keep the post directory, report the stage and the error, leave memory untouched. |
| Budget cap or empty wallet | Preflight refuses the run and says what it would have cost. |
| Two runs for one page at once | A lock file in `pages/<handle>/`; the second run exits with a clear message. |
| Queue directory already holds the slug | Suffix the slug; never overwrite a post awaiting approval. |

## Testing

`node --test pipeline/test/*.test.mjs`, following the existing pattern:

- manifest validation: good manifests pass; unknown kinds, missing slots and bad types produce the stated errors
- requirement resolution: a page's capability set yields the right union of binaries, env keys and per-post cost
- memory: append and read-back; exact and near-duplicate detection; the recency window; contradiction lookup
- queue: slug collision suffixes; approve and reject transitions write the expected memory rows
- `--dry-run` reaches preflight and spends nothing (no network, no renders)

Capabilities that call paid services are exercised only through `--dry-run` and their descriptors; there is no
automated test that spends money.

## Out of scope for v1

Named so they are not quietly assumed: platform publisher adapters (YouTube, Instagram, TikTok); performance and
analytics memory; the `auto` publish policy; a scoring or policy layer for automatic publishing; multi-tenancy,
accounts, payments or any hosted service; formats other than 9:16 video; a web UI for the queue; cross-page
coordination. Each is additive behind an interface this spec already defines.

## Build order

1. Manifest, schema and `requirements.mjs`; `doctor.sh` becomes page-aware. Nothing runs yet, but a page can be
   described and checked.
2. Memory module and its tests.
3. `/page new` — the design conversation, reference study, a written page.
4. `/page run` with `research: none` and an operator-supplied topic: the decision, script, style and produce path,
   end to end, into the queue.
5. `research: twitter`, using the queries and ranking already proven in `generated-presenter.md`.
6. Queue, approve and reject; the `folder` publisher.
7. First-run onboarding.
8. Subagent fan-out for `--posts n`.
