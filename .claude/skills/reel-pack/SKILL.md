---
name: reel-pack
description: Turn reference reels into a reusable editing style ("pack") for /reel — download them (YouTube, Instagram, X, TikTok), measure how they are edited, build a pack under packs/, render the shared demo clip in that style, and publish it to the style gallery. Use this whenever the user shares links to other people's reels/shorts and wants that look ("copy this style", "make a pack from these", "edit like this creator", "add this to the style library"), sends a batch of reference videos, or asks to upgrade an existing style with new references — even if they don't say "pack".
compatibility: Runs inside the reel-edit repo. Needs node ≥ 22, ffmpeg/ffprobe, whisper-cli (library/models/ggml-small.bin), yt-dlp, agent-browser (Instagram via sssinstagram.com, fastdl.app fallback), npx hyperframes@0.8.124, the heygen CLI signed in (music, stock stills), and the Vercel CLI logged in to publish the gallery.
---

# /reel-pack — reference reels in, a new style pack out

Arguments: `<links…> [--name <kebab-name>] [--demo chips-supply-chain] [--no-deploy]`.
A pack costs about USD 3–8 in tokens (measured 460–700k tokens, 18–32 min per pack agent). Mention it before a
batch so the user isn't surprised.

## Workflow

1. **Fetch** — `node pipeline/fetch-refs.mjs <batch> <links…>` → `references/<batch>/*.mp4` + `refs.json`.
   Pasted links are often glued together; the script splits them. Instagram blocks anonymous downloads, so it
   goes through free web downloaders (sssinstagram.com, then fastdl.app) in a headless browser — these sites
   die without notice, so if all fail, add a working one to `igSites()` in fetch-refs.mjs. Report any post
   that fails and carry on with the rest.

2. **Triage the batch** (ANALYSIS.md §0) — one grid with three frames per reel, labelled by id. Batches mix
   styles more often than not (one batch of 7 held 3), and some match packs we already have. Decide per cluster:
   new pack, upgrade an existing pack, or wait (e.g. needs a capability we don't have yet). Tell the user the
   plan and why before spending on agents.

3. **Build each pack in a background `fork` agent** — the work is long and reading-heavy and would flood this
   conversation. Fill `references/fork-prompt.md` and send it. The fork scaffolds from the bundled template
   (`scripts/new-pack.mjs`), measures with `scripts/analyze-ref.sh`, follows `ANALYSIS.md` and
   `references/pack-authoring.md`, renders the demo clip and reports. Several forks can run in parallel as long
   as each owns a different `packs/<name>/`.

4. **Publish** when a fork reports:
   - copy its `final.mp4` to `~/Downloads/reel-styles/<n>-<name> (<creator>).mp4`;
   - `node pipeline/gallery-sync.mjs`, then in `gallery/`: `npm run build` and
     `npx --yes vercel@latest deploy --prod --yes` (skip with `--no-deploy`); confirm
     `https://reelstudio-gallery.vercel.app/styles/<name>` answers 200 (old alias reel-styles.vercel.app);
   - relay the fork's honest fidelity gaps and known issues to the user;
   - apply the pipeline changes it asked for yourself (forks are scoped out of `pipeline/*` so parallel forks
     can't collide), and fold any new lesson into `ANALYSIS.md` or `references/pack-authoring.md` so the next
     pack doesn't rediscover it.

## Why the rules exist
- **Captions never on a face or any element; cropped faces fully visible** — the user rejected a render with
  captions over the face, and asked for both as standing rules. Every pack budgets a caption band per layout.
- **Only facts the speaker said** — reels are the creator's claims; invented numbers on screen damage trust.
- **SFX at −6…−14 dB** — cues at −24 dB were inaudible under the voice and the user noticed.
- **The gallery never hosts reference videos** — they belong to their creators; YouTube references are embedded
  from YouTube, the rest are linked. Only our own renders are hosted.
- **Pack names describe the style, not the creator** — packs get applied to other people's footage.

## Bundled resources
| path | use |
|---|---|
| `ANALYSIS.md` | how to analyse references; lessons from past misses (read before any analysis) |
| `references/pack-authoring.md` | pack files, compose API, seek-safe motion, caption/face budgets, gotchas |
| `references/fork-prompt.md` | the prompt to send each pack-building fork |
| `scripts/analyze-ref.sh` | per-reel measurements, contact sheets, motion bursts, transcript |
| `scripts/new-pack.mjs` | scaffold `packs/<name>/` from `assets/pack-template/` |
| `scripts/fetch-font.mjs` | OFL fonts into a pack + register in pack.json |
| `scripts/demo-project.mjs` | copy the cut demo project for a new pack |
| `assets/pack-template/` | a working two-layout pack built on `pipeline/lib/compose-kit.mjs` |
