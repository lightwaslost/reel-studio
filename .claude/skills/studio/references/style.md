# Mode 3 · New style — reference reels in, a new style pack out

Arguments: `<links…> [--name <kebab-name>] [--demo chips-supply-chain] [--no-deploy]`.
A pack costs about USD 3–8 in tokens (measured 460–700k tokens, 18–32 min per pack agent). Mention it before a
batch so the user isn't surprised.

## Workflow

1. **Fetch** — `node pipeline/fetch-refs.mjs <batch> <links…>` → `references/<batch>/*.mp4` + `refs.json`.
   Pasted links are often glued together; the script splits them. Instagram blocks anonymous downloads, so it
   goes through free web downloaders (sssinstagram.com, then fastdl.app) in a headless browser — these sites
   die without notice, so if all fail, add a working one to `igSites()` in fetch-refs.mjs. Report any post
   that fails and carry on with the rest.

2. **Triage the batch** (style-analysis.md §0) — one grid with three frames per reel, labelled by id. Batches mix
   styles more often than not (one batch of 7 held 3), and some match packs we already have. Decide per cluster:
   new pack, upgrade an existing pack, or wait (e.g. needs a capability we don't have yet). Tell the user the
   plan and why before spending on agents.

3. **Build each pack in a background `fork` agent** — the work is long and reading-heavy and would flood this
   conversation. Fill `fork-prompt.md` and send it. The fork scaffolds from the bundled template
   (`scripts/new-pack.mjs`), measures with `scripts/analyze-ref.sh`, follows `style-analysis.md` and
   `pack-authoring.md`, renders the demo clip and reports. Several forks can run in parallel as long
   as each owns a different `packs/<name>/`.

4. **Publish** when a fork reports:
   - copy its `final.mp4` to `~/Downloads/reel-styles/<n>-<name> (<creator>).mp4`;
   - `node pipeline/gallery-sync.mjs`, then in `gallery/`: `npm run build` and
     `npx --yes vercel@latest deploy --prod --yes` (skip with `--no-deploy`); confirm
     `https://reelstudio-gallery.vercel.app/styles/<name>` answers 200 (old alias reel-styles.vercel.app);
   - relay the fork's honest fidelity gaps and known issues to the user;
   - apply the pipeline changes it asked for yourself (forks are scoped out of `pipeline/*` so parallel forks
     can't collide), and fold any new lesson into `style-analysis.md` or `pack-authoring.md` so the next
     pack doesn't rediscover it.

## Why the rules exist
- **Captions never on a face or any element; cropped faces fully visible** — the user rejected a render with
  captions over the face, and asked for both as standing rules. Every pack budgets a caption band per layout.
- **Only facts the speaker said** — reels are the creator's claims; invented numbers on screen damage trust.
- **SFX at −6…−14 dB** — cues at −24 dB were inaudible under the voice and the user noticed.
- **The gallery never hosts reference videos** — they belong to their creators; YouTube references are embedded
  from YouTube, the rest are linked. Only our own renders are hosted.
- **Pack names describe the style, not the creator** — packs get applied to other people's footage.

## Bundled resources (scripts/ and assets/ sit in the skill folder, `.claude/skills/studio/`)
| path | use |
|---|---|
| `style-analysis.md` | how to analyse references; lessons from past misses (read before any analysis) |
| `pack-authoring.md` | pack files, compose API, seek-safe motion, caption/face budgets, gotchas |
| `fork-prompt.md` | the prompt to send each pack-building fork |
| `scripts/analyze-ref.sh` | per-reel measurements, contact sheets, motion bursts, transcript |
| `scripts/new-pack.mjs` | scaffold `packs/<name>/` from `assets/pack-template/` |
| `scripts/fetch-font.mjs` | OFL fonts into a pack + register in pack.json |
| `scripts/demo-project.mjs` | copy the cut demo project for a new pack |
| `assets/pack-template/` | a working two-layout pack built on `pipeline/lib/compose-kit.mjs` |
