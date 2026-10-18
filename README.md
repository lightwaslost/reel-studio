<div align="center">

<img src="docs/assets/hero.webp" alt="One clip rendered in eight different styles" width="100%">

# reel-studio

**A short-form video studio that runs inside Claude Code. One command: `/studio`.**

Hand it a raw talking-head recording, or just a topic, and get back a finished, motion-graphic 9:16 reel.
Not subtitles on a video. It's a real edit:
- retakes and fillers cut, and word-synced captions;
- logos, maps and charts that illustrate what was actually said;
- music and sound effects mixed and mastered;
- in a style you pick, with the creator approving each round on a review page before anything proceeds.

No footage? It finds what's trending, writes the script, and presents it with your cloned voice and AI avatar.
Like someone else's look? It turns their reels into a new reusable style.

`edit · topic · new style · AI pages` · `16 styles` · `19+ graphic blocks` · `runs on your machine` · `no API key required`

Style gallery: [reelstudio-gallery.vercel.app](https://reelstudio-gallery.vercel.app)

```bash
git clone https://github.com/lightwaslost/reel-studio.git
cd reel-studio && bash scripts/setup.sh
```

[What it does](#what-it-does) · [The styles](#the-styles) · [How it works](#how-it-works) ·
[Requirements](#requirements) · [API keys](#api-keys) · [Quick start](#quick-start) · [What's inside](#whats-inside)

</div>

---

## What it does

You talk to Claude Code. It runs the pipeline, shows you the work, and waits for you at each gate.

| You say | What happens |
| --- | --- |
| `/studio my-recording.mp4` | Full edit: ingest → transcribe → rough cut → pick a direction → storyboard → assets → render → verify. Stops at four gates for your approval. |
| `/studio my-recording.mp4 --express` | Same, minus the storyboard gate. For when you trust the style already. |
| `/studio my-recording.mp4 --pack grid-collage` | Skips the direction gate — you already know the look you want. |
| `/studio` "make a reel about *&lt;topic&gt;*" | No footage needed. Ranks what's trending, verifies the facts, writes three scripts for text-to-speech, clones your voice, renders your AI avatar presenting it, then edits that. |
| `/studio <slug>` | Resumes an unfinished project at the first incomplete stage or open gate. |
| `/studio <links…>` | Downloads reels you admire, measures how they're edited, and builds a reusable new style from them. |

Every render is checked before you see it: the pipeline tiles stills and looks for captions over faces,
overlapping elements, cut-off text and empty zones, and fixes them first. A final `verify` pass scores
rhythm, rest, variety, carry, audio, speed and scene count, and fails the build rather than ship a bad cut.

## The styles

One demo clip, sixteen styles. Each is a **pack**: a layout grammar, a component set, caption rules, pacing
rules and sound rules — applied to whatever footage you give it.

<img src="docs/assets/styles-grid.webp" alt="All sixteen styles rendered from the same clip" width="100%">

<table>
<tr>
<td width="25%" valign="top"><img src="docs/assets/loop-grid-collage.webp" width="100%"><br><b>Grid Collage</b><br><sub>Minimal collage stop-motion on boiling graph paper. One real object per idea; a black-and-white hand does the verb.</sub></td>
<td width="25%" valign="top"><img src="docs/assets/loop-cel-boil.webp" width="100%"><br><b>Cel Boil</b><br><sub>Hand-drawn cel animation. Real logos on boiling ink cards, a hand-traced map that colours in the countries you name.</sub></td>
<td width="25%" valign="top"><img src="docs/assets/loop-pixel-diorama.webp" width="100%"><br><b>Pixel Diorama</b><br><sub>No face on camera. A cosy 3D voxel room acts out your script while the laptop screen explains it.</sub></td>
<td width="25%" valign="top"><img src="docs/assets/loop-product-dark.webp" width="100%"><br><b>Product Dark</b><br><sub>Dark, fast and product-y. Two-tone headlines, icon tiles and UI cards around a face card.</sub></td>
</tr>
</table>

<table>
<tr>
<td width="12.5%"><img src="docs/assets/styles/archive-doc.webp" width="100%"></td>
<td width="37.5%"><b>Archive Documentary</b><br><sub>A premium documentary on film paper: logos inked onto specimen cards, an old atlas that lights up the countries you name, archival photos with handwritten arrows.</sub></td>
<td width="12.5%"><img src="docs/assets/styles/paper-collage.webp" width="100%"></td>
<td width="37.5%"><b>Paper Collage</b><br><sub>Cut-and-paste magazine collage: scissor-cut logo stickers, countries cut from red paper onto a newspaper atlas, halftone photo cut-outs.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/styles/cyber-hud.webp" width="100%"></td>
<td><b>Cyber HUD</b><br><sub>Sci-fi heads-up display: logos locked in target brackets, a tactical map that locks onto countries, rolling readouts and red alerts.</sub></td>
<td><img src="docs/assets/styles/pixel-quest.webp" width="100%"></td>
<td><b>Pixel Quest</b><br><sub>8-bit pixel art: logos on pixel cards, a world map that lights up, dithered Game Boy photos and LEVEL-UP banners.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/styles/infographic-build.webp" width="100%"></td>
<td><b>Infographic Build</b><br><sub>Your face up top. Below it, an infographic builds itself word by word as you speak.</sub></td>
<td><img src="docs/assets/styles/sketch-split.webp" width="100%"></td>
<td><b>Sketch Split</b><br><sub>A hand-drawn paper infographic on top, you underneath, one serif word of caption at a time.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/styles/editorial-broll.webp" width="100%"></td>
<td><b>Editorial B-roll</b><br><sub>B-roll first: footage fills the screen, red tags and serif headlines land on the words, explanations move onto cream paper.</sub></td>
<td><img src="docs/assets/styles/split-broll.webp" width="100%"></td>
<td><b>Split B-roll</b><br><sub>Footage and logos on top, you underneath — with full-face punch-ins, giant stats and numbered list cards.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/styles/sticker-explainer.webp" width="100%"></td>
<td><b>Sticker Explainer</b><br><sub>An explainer board: everything you name lands as a die-cut sticker, linked by dashed arrows.</sub></td>
<td><img src="docs/assets/styles/shape-morph.webp" width="100%"></td>
<td><b>Shape Morph</b><br><sub>One shape becomes everything you name — the country, the company card, the photo, the number — in keynote-smooth morphs.</sub></td>
</tr>
<tr>
<td><img src="docs/assets/styles/cinematic-trend.webp" width="100%"></td>
<td><b>Cinematic Trend</b><br><sub>Big titles slide behind your head; glassy icons and serif type float around you.</sub></td>
<td><img src="docs/assets/styles/vlog-series.webp" width="100%"></td>
<td><b>Vlog Series</b><br><sub>Your video as a daily vlog episode — series card, hard cuts, stat cards and a mascot reaction gag.</sub></td>
</tr>
</table>

New styles are built by `/studio` (new style mode): give it links to reels you like and it measures their cut rhythm,
palette, motion and sound, then writes a pack that reproduces that grammar on your own footage.

## How it works

<img src="docs/assets/pipeline.svg" alt="The reel-studio pipeline: ingest, transcribe, understand, rough cut, storyboard, assets, build, render — with four creator gates" width="100%">

Each stage reads and writes `projects/<slug>/`, and `state.json` records what's done — so the pipeline is
resumable, inspectable, and survives a crashed session. Nothing is hidden in memory.

**The four gates** publish a review page (a Claude Artifact) that the creator opens in a browser. They pick a
direction, answer questions, flag beats, and leave timestamped comments on the preview. Approving wakes the
waiting Claude session and the edit continues.

### Rules that never bend

These are enforced in the packs and checked before you ever see a render:

- **Captions never sit on a face or any other element.** Every layout budgets a caption band of its own.
- **Cropped faces stay fully visible, with headroom.** No chopped foreheads, no chins at the frame edge.
- **Only facts the speaker actually said.** On-screen numbers read as the creator's claims; a wrong one costs
  their credibility. Researched facts are allowed only with enrichment on, and only with a source recorded per fact.
- **Every asset has provenance.** Each file in `assets.json` carries its source and licence — which is what
  keeps a creator's account safe from takedowns.
- **Sound effects at −6…−14 dB.** Quieter than that and they vanish under the voice. The final mix is
  mastered to −14 LUFS with a true-peak limiter.

## Requirements

Everything runs locally. `bash scripts/setup.sh` installs all of it on macOS or Debian/Ubuntu;
`bash scripts/doctor.sh` tells you at any time what's present and what each gap disables.

| Tool | Needed for | Install |
| --- | --- | --- |
| **Node ≥ 22** | everything | [nodejs.org](https://nodejs.org) |
| **ffmpeg / ffprobe** | every cut, mix, master and encode | `brew install ffmpeg` · `apt install ffmpeg` |
| **HyperFrames** + its Chrome | renders the HTML composition to video | `npx --yes hyperframes@0.8.124 browser ensure` |
| **Claude Code** | runs the `/studio` skill; the Artifact tools publish review pages | [claude.com/claude-code](https://claude.com/claude-code) |
| **whisper.cpp** (`whisper-cli`) + `ggml-small.bin` | local, free transcription. *Or* use an ElevenLabs key instead | `brew install whisper-cpp`; setup.sh fetches the 465 MB model |
| *yt-dlp* | `/studio` new-style mode only — downloading reference reels | `brew install yt-dlp` |
| *agent-browser* | `/studio` new-style mode only — Instagram references | optional |
| *Python 3 + `library/.venv-cutout`* | automatic background removal (rembg) for collage styles | setup.sh, optional |
| *Python 3 + `vendor/mgaudio/.venv`* | generated music beds | `npm run setup:audio` |
| *heygen CLI* | the HeyGen music and stock-still catalog | optional |
| *Vercel CLI* | publishing the public style gallery | optional |

Bold = required. *Italic* = optional; without it exactly one feature turns off and the rest still works.

## Your preferences

`/studio` remembers how you like things done in `.claude/skills/studio/preferences.md`: your voice and its
settings, your avatar, how much of your face to show, music moods, what it may spend, where finished files go.
Setup creates the file from `preferences.example.md`. It stays on your machine (gitignored). Claude reads it every
run and adds a line whenever you state a preference or pick one option over another. You can edit it by hand.

## API keys

**None are required.** With an empty `.env`, `/studio` transcribes locally with whisper.cpp, draws on the assets
already in `library/`, generates its own music bed, and renders a complete reel — for free, offline after setup.

Each key below buys one capability and nothing else. Copy `.env.example` to `.env` and fill in only what you want.

| Variable | Unlocks | Cost | Where |
| --- | --- | --- | --- |
| `ELEVENLABS_API_KEY` | Cloud transcription (noticeably better than whisper-small on Hindi/Hinglish) and voice cloning for topic-first reels | Usage-based; free tier available | [elevenlabs.io](https://elevenlabs.io) → Profile → API key |
| `OPENROUTER_API_KEY` | AI-generated images for storyboard `image` rows that carry a prompt. Without it those rows fall back to the local library | Pay per image; **hard-capped** by `OPENROUTER_MAX_IMAGES_PER_VIDEO` (6) and `OPENROUTER_MONTHLY_BUDGET_USD` (5) | [openrouter.ai/keys](https://openrouter.ai/keys) |
| `HEYGEN_API_KEY` + `HEYGEN_AVATAR_ID` | AI-avatar reels from a topic with no footage filmed; HeyGen's music and stock-still catalog | Credits; roughly 2× the video length for audio-driven avatar renders. Check `heygen user me get` before and after | [app.heygen.com](https://app.heygen.com) → Settings → API |
| `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The optional multi-user `studio/` web app only. The `/studio` skill never touches these | Free tier | [supabase.com](https://supabase.com) → Settings → API |

Pinterest asset search needs no key or account. Assets it finds are recorded as
`licence: "unverified"` and flagged before publishing — they are re-uploads whose owner is unknown.

> **A found key is not permission to spend it.** Image generation and avatar rendering are opt-in,
> budget-capped, and report their spend. `REEL_NO_GENERATE=1` disables generation entirely.

## Quick start

```bash
# 1 · install (macOS or Debian/Ubuntu; safe to re-run)
git clone https://github.com/lightwaslost/reel-studio.git
cd reel-studio
bash scripts/setup.sh

# 2 · check what's wired up
bash scripts/doctor.sh

# 3 · edit a reel
claude            # start Claude Code in this directory
> /studio my-recording.mp4
```

The skills in `.claude/skills/` are picked up automatically because you're running Claude Code inside this
repo — there is nothing to register. Start each reel in a fresh session: a long conversation is re-sent on
every step and costs more.

Individual stages can also be run by hand:

```bash
node pipeline/ingest.mjs my-recording.mp4 --creator me --pack grid-collage
node pipeline/transcribe.mjs <slug>
node pipeline/roughcut.mjs <slug>
node pipeline/build.mjs <slug>
node pipeline/render.mjs <slug> --preview     # 540p
node pipeline/render.mjs <slug>               # 1080×1920, −14 LUFS
node pipeline/verify.mjs <slug>
```

## What's inside

| Component | Count | Location |
| --- | --- | --- |
| Skill (`/studio`) | 1 | `.claude/skills/` |
| Style packs | 16 | `packs/<name>/` |
| Graphic block types | 19 | shared across packs |
| Pipeline stages and tools | 22 | `pipeline/` |
| Shared library modules | 15 | `pipeline/lib/` |
| Brand logos (SVG/PNG) | 18 | `library/logos/` |
| Catalogued cut-out assets | 2,896 | `library/assets/index.json` |

```
.claude/skills/
  studio/          SKILL.md (front door) + references: edit, topic, style, page modes; craft (hooks, scripts,
                   voice, analysis); pack-authoring, rubric, asset library; pack scaffolding scripts
pipeline/          ingest · transcribe · roughcut · direction · assets · build · stills ·
                   review · apply-review · render · verify · mix · music-gen · gallery-sync
  lib/             blocks, motion, sound, maps, logos, library, media, mix
packs/<name>/      pack.json · components.mjs · styles.css · runtime.js ·
                   STORYBOARD.md (the pack's own vocabulary) · engine/ · fonts/
library/           logos · fonts · music · models · assets (cut-outs, with provenance)
creators/<handle>/ brand.json — colours, fonts, caption defaults, CTA, don'ts (+ glossary.json)
projects/<slug>/   state.json · transcript · edits · storyboard · assets/ · build/ · out/
gallery/           Next.js style gallery (the public showcase)
studio/            optional multi-user web front end (Next.js + Supabase)
docs/specs/        design decisions, written before the code
vendor/mgaudio/    music generation (MIT code, CC0 samples)
```

## The optional studio

`studio/` is a Next.js app that wraps the same pipeline for people who don't live in a terminal: upload
footage, watch stages run, chat with an editing agent, approve gates in the browser. It needs Supabase and a
`DATA_DIR` volume; the `Dockerfile` at the repo root builds the whole thing — whisper.cpp, Chrome, pipeline
and app — into one container. **The `/studio` skill does not need any of it.**

## Acknowledgments

- Style packs were built by measuring publicly posted reels for their editing grammar — cut rhythm, layout,
  palette, motion and sound. **No third-party footage is used, hosted or redistributed**, and pack names
  describe the style, never the creator who inspired it. Reference videos stay with their creators: the
  gallery embeds YouTube sources and links the rest, and hosts only our own renders.
- [HyperFrames](https://hyperframes.heygen.com) renders every composition.
- [whisper.cpp](https://github.com/ggml-org/whisper.cpp) for local transcription.
- [Simple Icons](https://simpleicons.org), [Natural Earth](https://www.naturalearthdata.com) and
  [world-atlas](https://github.com/topojson/world-atlas) for brand marks and maps.
- `mgaudio` (MIT) with [VCSL](https://github.com/sgossner/VCSL) CC0 samples for generated music beds.
- Fonts under `library/fonts/` and `packs/*/fonts/` are licensed under the SIL Open Font License.

## License

Private. See [LICENSE](LICENSE) — all rights reserved, not currently licensed for public use.
Third-party dependencies, fonts, brand marks and samples carry their own terms.

<div align="center"><sub>© 2026 Tanishq Mehta</sub></div>
