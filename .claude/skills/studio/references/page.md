# Mode 4 · Run a page: an AI creator that finds topics and queues posts for approval

A **page** is a persona that posts, and one operator can run several. Its research, voice, presenter (HeyGen
avatar or `none` for faceless), styles, publisher, publish policy and memory are swappable capabilities declared in
`pages/<handle>/page.json`. Every post is an ordinary project in `projects/<handle>-<YYYYMMDD>-<topic>/`, so a run
is mode 2 done by the agent, with the human gates replaced by the agent's own checks and a draft queue at the end.
Full design: `docs/specs/2026-10-15-ai-page-design.md`.

## What exists today (2026-10-15)
Milestone **M1, the substrate**, is built and tested. It lets a page be described, validated and checked:
- `pipeline/page/capabilities/` holds the registry, the `page.json` schema (including the faceless rule: a
  `presenter: none` page may only use packs marked `facelessReady`) and one descriptor per capability. The
  implementations are stubs that throw.
- `node pipeline/page/requirements.mjs <handle>` lists the tools, keys and MCP servers a page needs, and the cost
  per post.
- `pipeline/page/memory.mjs` handles the per-page memory files: topics covered, positions taken, series in progress.
- `bash scripts/doctor.sh` has a Pages section.

**Not built yet.** M2 is a page that posts: `ingest.mjs --voice` for faceless reels, `facelessReady` packs, the
`/page new` design conversation, `run`, and the queue with approve/reject. M3 adds autonomous research, multiple
posts per run and scheduling.

## What to do when the user asks for a page now
1. Say plainly what exists and what doesn't. A page can be designed and checked, but it can't post on its own yet.
2. If they want posts now, make them by hand with **mode 2** (`topic.md`), using the page's character for topic,
   voice and style. That is exactly the path a run will automate.
3. If they want the autopilot built, the next step is M2. Plan it from the spec's *Build order* and *A run*
   sections before writing code.

## The run, once built (summary of the spec)
1. Preflight: lock, requirements, budget. `--dry-run` stops here.
2. Scan for candidates.
3. Filter against memory.
4. Decide on a topic, or skip; skipping is valid.
5. Verify the facts.
6. Write the script in the page's voice.
7. Choose a style from the page's shortlist.
8. Voice the script.
9. Presenter: the first spend.
10. Produce (edit stages 1–8).
11. Check the stills (stands in for G2).
12. Preview, render and verify (stands in for G3).
13. Write the caption.
14. Queue the post.
15. Remember: write to memory only on success.

The standing rules in `SKILL.md` hold unchanged. The expensive checks run **before** any paid render. The run never
publishes; only `queue.mjs approve` calls the publisher.
