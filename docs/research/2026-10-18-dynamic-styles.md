# Dynamic styles for tech-hack news reels (2026-10-18)

The ask: grid-collage (the evidence board, one card scene after another) now feels repetitive. The creator wants
edits where something is always happening, and is open to a new style altogether.

What was studied:
- Our latest reel, `projects/ios-jailbreak/out/final.mp4` (43 s): frames every 0.5 s, 10 fps bursts, cut and
  motion counts, and its `storyboard.json`.
- 27 Pinterest video pins and 5 X videos, each with a triage grid, cut counts, frame-difference motion, and 8 fps
  bursts for the strongest 14.
- YouTube Shorts are listed as links only. yt-dlp got "sign in to confirm you're not a bot" and HTTP 429, so they
  could not be downloaded or measured.

Media and contact sheets live in `projects/style-research-2026-10-18/` (gitignored, references only, never
published). Source URLs are in `refs/pin/refs.json` and `refs/x/refs.tsv`, and in the table at the end.

Contact sheets, one per direction (frames from the references, labelled):
| sheet | shows |
|---|---|
| `sheets/0-now-ios-jailbreak.jpg` | our reel today |
| `sheets/1-safe-grid-collage-camera.jpg` | direction 1 |
| `sheets/2-bold-floating-screens.jpg` | direction 2 |
| `sheets/3-kinetic-editorial.jpg` | direction 3 |
| `sheets/4-zoom-through.jpg` | direction 4 |
| `sheets/5-glitch-news.jpg` | direction 5 |
| `sheets/6-wild-3d-desk-world.jpg` | direction 6 |

---

## (a) Why ios-jailbreak feels repetitive

The reel does have pace: 18 chapters averaging 2.4 s, and 32 scene changes a minute. The problem is that every
change is **the same kind of change**. Seven concrete reasons:

1. **The camera never moves.** The frame is locked for all 43 s. The only motion is the paper "boil" (the 12 fps
   stop-motion jitter). It scores as busy on a frame-difference meter, even at 36×64 px. But a 10 fps burst
   (5.5–7.5 s) shows nothing new for 1.5 s except grain, then one card flips in. Motion with no direction reads
   as stillness.
2. **One entrance grammar for everything.** Each beat is one cut-out, centred in the top zone, with a label strip
   under it and a card flip out. Hands are in 9 beats (point, tap, press, punch…). The same red rubber stamp
   lands 3 times (BROKEN INTO, STILL HACKED, DON'T TRUST IT). The same yellow tape title appears twice (THE CRAZY
   PART, DON'T PANIC YET). Once the viewer learns the trick, it stops surprising them by about the third beat.
3. **The best footage is small.** All 5 real clips (stage hack, restart, iMessage demo, laptop) sit in the same
   taped polaroid at about 35 % of the screen width. Real footage never fills the screen, though it is the most
   exciting material we have.
4. **Same world, same colour.** Off-white graph paper is the background in 15 of 18 chapters (3 are black).
   Nothing changes in scale, colour or depth from start to end.
5. **The face has one framing and is often gone.** The face is always the same landscape print (800×444). It is
   on screen 15 s of 43 (35 %) and missing for 12.7 s straight (18.6–31.3 s). There is no close-up, no full-face
   moment, and the face never interacts with the graphics.
6. **Things only change at chapter edges.** Inside a chapter, nothing new happens after the entrance. The board
   chapter (4.5–12.6 s) is the only one that keeps building. Only 1 of 17 chapter boundaries carries anything
   across (one iris). The blank paper-sheet wipe is used every time (at 4.5, 12, 18 and 40 s), and its empty
   frame is a dead beat in itself.
7. **Half the frame is empty paper.** In most `full` chapters the object sits at y 300–900, so the lower half is
   blank. The eye has nowhere to go.
8. *(minor)* Captions are the same small black chip every time. They never change size or emphasis on the
   punch word.

In one line: **one camera, one card, one frame, one paper**. The refs below vary at least three of those four
inside every 5 s.

---

## (b) Six style directions

Effort is given in pack-agent runs. One run is about USD 3–8 in tokens and 20–30 min of agent time (measured on
past packs). Nothing here needs paid generation to prototype.

What we already own, and nobody uses yet: `pipeline/lib/motion.js` (`window.MOV`) has a keyed **camera** (zoom
eased in log space), **depth parallax** (`view`, `dof`), a hand-held **operator** float, and **carry** moves
(`zoomThrough`, `morphRect`, `iris`, `hop`, `gather`). Only `pipeline/test/motion.test.mjs` calls the
camera and parallax functions. No pack does. That is the cheapest source of "always moving".

### 1 · SAFE: grid-collage with a moving camera
**Pitch:** the same collage look, but filmed: the camera glides across one big table and dives into photos,
instead of flipping card after card.
- Refs: x03 (zoom into a phone, layer by layer) https://x.com/0xkerazcity/status/2111819623582552459 ·
  p17 (pull back from one clip to a wall of clips) · p25 (slow 2.5D push-in, desk collage), from EarnEdits on
  Pinterest.
- Motion grammar:
  - All chapters sit on **one big table**. The camera *pans* from item to item (0.4–0.6 s, expoOut) instead of a
    flip-out and flip-in. Items stay where they were left, so the viewer sees the story pile up.
  - **Zoom-through** into a photo or phone screen becomes the next chapter (x03: a 2–3 s dive, scale counter).
  - A **slow push-in on every hold** (2–4 %/s), with a still rest every ~8 s (pack-authoring "rests are still").
  - **Footage goes big:** clips switch to full-bleed for their key second, then shrink back onto the table as
    a polaroid (morphRect).
  - **Face variants:** close-up face (`face` layout) on the punch lines, and the face as a cut-out print lying on
    the table.
  - **Mid-chapter events** every ~1–1.5 s: a highlighter swipe, a counter, a second item sliding in. One hit,
    not one per chapter.
  - Rotate transitions: pan, zoom-through, tape wipe (p08), hard cut. Never the same one twice in a row.
- Why it fits tech-hack news: the investigation look already suits "who did it, how". The camera turns it from a
  slideshow into a detective walking the evidence.
- Reuses: the whole grid-collage engine, the board set piece, `MOV.camera`/`view`/`zoomThrough`/`morphRect`,
  and the `carry` field.
- New to build: a reel-wide table canvas with world coordinates, a camera track from the storyboard (a `cam`
  key per chapter), a full-bleed clip mode, and the face-on-table print.
- Effort: about 1–1.5 pack-agent runs plus a pipeline touch (camera keys in the storyboard).
- Verdict: **upgrade grid-collage** (it is still the creator's look). Re-render ios-jailbreak to compare.

### 2 · BOLD: big face plus floating screens
**Pitch:** the speaker stays big, and the tweets, X clips and phone screens they talk about float around them in
3D, tilting and swapping on the words.
- Refs: p09 / p19 (face plus card swaps; these are editor portfolio "before/after" frames, so judge the inner
  edit) · p16 (chat bubbles float off a 3D phone) · p27 (slow face push plus serif word-pop) · p06 (UI icons
  laid over stage footage) · x04 top half https://x.com/rileybrown/status/2111616349071913051.
- Motion grammar:
  - The face fills 55–100 % of the frame. It **pushes in slowly all the time** (p27: about 3 % over 2 s). On
    punch lines it **hard-cuts to a tighter crop** (1.15–1.3×), so the face itself is an event.
  - **Cards** (tweet, X clip, phone screen, headline) enter with a 3D tilt (rotateY 20–35°) and a soft shadow,
    then float (operator drift) beside or above the head. Never over the face.
  - New card about every 1.5–2.5 s. The old one slides back into a **stack** rather than vanishing (carry).
  - X footage plays **inside** a phone or card at readable size, then the card **expands to full-bleed** for its
    key second (p19 card swap; p20 screenshot card).
  - Captions: 1–3 words, the key word bigger or in a second font (p27 serif / p19 colour word).
  - Sound: soft whoosh per card, a tick per word-pop (assumed from the cut rhythm; not measured by ear).
- Why it fits: tech-hack news *is* screens: tweets, demos, phone UIs. The avatar stays the anchor, which helps
  trust and fixes our "face gone for 12 s" problem.
- Reuses: split-broll / editorial-broll face layouts, cinematic-trend's person matte (`matte.sh`) for cards
  behind the head, product-dark UI cards, the `clip` block, `MOV.operator`, `morphRect`.
- New to build: CSS-3D card component (tilt, shadow, depth stack), a tweet card built from the tweet JSON, a
  phone frame that plays a clip, a punch-crop face track.
- Caveat: HeyGen UI exports come back landscape. A big face needs a portrait avatar render or a tight crop
  (1080 px tall source cropped to 9:16 is soft). Test one take first.
- Effort: about 1 pack-agent run.
- Verdict: **new pack** (mode 3). Suggested name: `floating-screens`.

### 3 · Kinetic editorial: type and objects that act out the words
**Pitch:** bold colour fields and huge words that physically do what's said: letters fall into a chart, crime
tape whips across "TARIFFS", a 3D chip pops on a burst.
- Refs: p08 (EarnEdits, "Apple just raised prices", 44 cuts/min) · p05 (AI prompt types, image swaps) · p10
  (EarnEdits, red, continuous camera drift).
- Motion grammar: a continuous slow camera drift through every shot (p10). Words build one by one. The
  background colour flips on each chapter (dark → teal burst → grey). Letters become data (p08: "QUADRUPLED"
  letters fall and become the dots of a price chart). Full-screen tape or burst wipes. 3D product renders as the
  only images. About 1 event per 0.7 s.
- Why it fits: money, price, "X just did Y" stories. Strong for the hook and stat beats.
- Weak spot: the refs are **faceless**. With an avatar, the face would have to come in as a cut-out on some
  beats.
- Reuses: product-dark `kineticType`/`headline`, shape-morph morphs, library 3D-looking cut-outs, `MOV.camera`.
- New to build: letter physics (text → particles → chart), colour-field and tape wipes, burst backgrounds.
- Effort: about 1 run.
- Verdict: **new pack**, or borrow its tape wipe and letter-to-chart move into direction 1 or 2.

### 4 · Zoom-through: one endless dive
**Pitch:** the reel never cuts. Every new idea is *inside* the last one: phone → screen → message → file →
hacker.
- Refs: x03 (powers-of-ten zoom with a scale counter) https://x.com/0xkerazcity/status/2111819623582552459 ·
  p12 (radial zoom-blur into a 3D cube, 66 cuts/min) · p17 (pull back to a wall of clips).
- Motion grammar: a constant zoom (log-space, so speed feels even). Each layer gets a label, as in x03 ("THE
  LOGIC BOARD", "THE CHIP"). A radial blur on fast pushes. The face sits in a fixed corner window, or the dive
  ends on the face.
- Why it fits: hacks are literally "getting inside" a device. The ios-jailbreak story maps onto it almost
  1-to-1 (stage → phone → iMessage → file → stranger).
- Reuses: `MOV.zoomThrough`, `camera`; library objects and photos as layers.
- New to build: nested-layer scene graph (each layer placed inside a rect of its parent), radial blur.
- Effort: about 1 run. Risky over a full 45 s (it gets dizzy): best as **a mode inside direction 1** for 1–2
  dives per reel.
- Verdict: **upgrade** (a grid-collage transition plus a reusable carry), not a pack.

### 5 · Glitch-cut news: footage full-bleed, fast
**Pitch:** real footage fills the screen, cuts are hard and fast, and titles decode in with glitches and RGB
splits.
- Refs: p06 ("Tech News: iOS 16", 41 cuts/min: glitch title, icons over the WWDC stage, map zoom) · p24 (FAKE
  stamps on AI stills, slow push) · x05 (flash-cut, 196 cuts/min for its burst section)
  https://x.com/TheWinstonmayo/status/2109891512670851204.
- Motion grammar: a hard cut every 1–1.5 s. Glitch or flash frames (1–3 frames) on chapter edges. A slow push
  on every still. UI icons and text pop over live footage. The face is in a small HUD window or appears in
  bursts.
- Why it fits: hacking, security and leaks, the genre's own visual cliché. Cheap, and loud.
- Weak spot: it can look like a template (p06 is a stock-looking tech-news channel).
- Reuses: cyber-hud (title decode, stamp, HUD frames), editorial-broll `cover`, split-broll punch-ins.
- New to build: glitch, flash and RGB-split transitions as one shared transition kit, a full-bleed clip layout in
  cyber-hud.
- Effort: about 0.5 run.
- Verdict: **upgrade cyber-hud**. Note that it first needs its safe-box geometry fixed (see pack-authoring "Open
  work").

### 6 · WILD: one 3D room, and the camera flies to each screen
**Pitch:** the avatar sits in a 3D studio. When they mention the hack, the camera flies across the room to a
monitor playing the X footage, then to a phone on the desk, then to a whiteboard.
- Refs: x04, Riley Brown, 17.7k views on X: an edit made with Claude + Blender, a talking head plus one 3D room
  https://x.com/rileybrown/status/2111616349071913051 · p16 (3D phone) · p23 (3D iPhone turntable).
- Motion grammar: one continuous set, never a fresh slide. The camera **dollies and pans** between props (1–2 s
  moves, ease-in-out), and **flies into a monitor** until the screen recording fills the frame. A red arrow
  points at where it will go next (x04 at 9 s). The face is in the top or bottom split as a real video, with the
  room above. Captions are 2–3 words with a yellow highlight on the spoken word.
- Why it fits: tech news is about devices and screens. Putting the real X clip on a 3D monitor makes footage feel
  like part of a world, and every topic gets "its" prop.
- Reuses: pixel-diorama's three.js runtime (`runtime-three.js` already maps a screen with perspective), the
  `dev-claude-reel` skill's headless three.js shot pipeline, `MOV.camera`.
- New to build: a realistic (not voxel) studio set with licensed or procedural models, video textures on
  screens, a shot list from the storyboard, and lighting that matches the avatar. Render time goes up a lot.
- Effort: about 2–3 runs. It is the biggest and riskiest of the six, and the most distinctive.
- Verdict: **new pack** (mode 3), after direction 1 or 2 proves out.

### What's genuinely new versus what we have
| idea | already in a pack? |
|---|---|
| camera moves, parallax, zoom-through, carries | in `motion.js`, unused by packs (direction 1 turns them on) |
| full-bleed footage | editorial-broll `cover`, split-broll; not in grid-collage |
| face punch-crops | split-broll, product-dark `fullFace`; not grid-collage |
| 3D-tilted floating cards around a big face | **new** |
| letters that become a chart / physical type | **new** (product-dark only rises text through masks) |
| glitch / flash / RGB transitions | partly (cyber-hud title glitch); no transition kit |
| one 3D world with screens | partly (pixel-diorama, voxel and faceless); realistic plus avatar is **new** |

---

## (c) Recommendation

- **Safe: direction 1**, grid-collage with a moving camera plus 1–2 zoom-through dives (direction 4) and big
  footage. Keeps the creator's look, uses tools we already wrote, about 1–1.5 runs. Proof test: re-render
  ios-jailbreak and compare side by side.
- **Bold: direction 2**, big face plus floating screens. A new pack, about 1 run. Best fit for avatar plus X
  footage, and it fixes the missing-face problem.
- **Wild: direction 6**, a 3D room with the camera flying to each screen. About 2–3 runs. Do it only after 1 or 2
  has shipped.

My pick to start: **1 now** (cheap, fixes points 1, 3, 5, 6 and 7 above), with **2 built in parallel** as a
second option for the next tech reel. Ingredients from 3 and 5 (tape wipe, letter-to-chart, glitch flash) can
be added to either as transitions.

---

## (d) Should the creator send their own reference reels?

**Yes, and it's the most useful next input.** Pinterest results are mostly editor portfolios and templates (the
"My Edit / Raw" frames, After Effects packs), not proven reels from creators in this niche. The creator's picks
tell us their taste, which no search can.

What to collect (Instagram, TikTok or X links work through `fetch-refs.mjs`; YouTube needs cookies here):
1. **5–10 reels they love**, ideally tech, AI or hacking news with a talking person plus screen footage.
2. For each, **one line: the exact moment** they love ("0:04, the tweet flies out of the phone"). The moment
   matters more than the reel.
3. **2–3 reels they dislike** or think are "too much". This sets the ceiling on chaos.
4. **Their own best and worst reel** (by views), so we can check whether the edit or the topic made the
   difference (craft/analysis.md §3).
5. Optional: 1–2 non-tech edits they'd love to "steal" a move from (a transition, a caption style).

Then run mode 3's triage (style-analysis.md §0) on that batch before building anything.

---

## Measured numbers (reference)
| ref | what | cuts/min | notes |
|---|---|---|---|
| ours | ios-jailbreak | 32 | page boil keeps motion high; content still for 1.5 s stretches |
| p06 | tech news iOS 16 | 41 | glitch titles, icons over footage |
| p08 | Apple prices (EarnEdits) | 44 | 63 % of frames in big motion; continuous |
| p12 | glitch / 3D type edit | 66 | radial zoom blur, 3D cube |
| p25 | inventions doc (EarnEdits) | 18 | continuous 2.5D push |
| p10 | AI motion design (EarnEdits) | 4 | few cuts, never still: camera drift |
| p09 / p19 | face plus cards | 0–2 | change comes from card swaps and word-pops, not cuts |
| x04 | Riley Brown 3D room | 1 | one set; the camera does the "cutting" |
| x03 | zoom into phone | 2 | one continuous dive |

Takeaway: the best refs are not the ones with the most cuts. **They never hold a frame still without a reason**,
and the kind of change keeps rotating (camera, card, type, colour, footage size).

Loudness of the refs is about −14 LUFS like ours. SFX was not separated or checked by ear in this round.

## Sources
Pinterest pins (pin URL plus downloaded MP4 in `refs/pin/refs.json`). Key ones:
- p06 Tech News iOS 16 (techphonesnews): https://www.pinterest.com/pin/e1_AfqPShxTFr-z2s4rJkYArpES3_fTK1e02kP2qoGy3kYW6HRRMvDR/
- p08 laptop prices / AI data centre (EarnEdits): https://www.pinterest.com/pin/e1_AfqPShztMejqxA8AirqX0csMfA51q8vmy2YXlIJgX0g8Y1NvvOoq7w/
- p10 AI and motion design (EarnEdits): https://www.pinterest.com/pin/e1_AfqPShyxB_6Xn52k5lPFawvTSWj3Yc1URtfNX_YHIws8NoB9fEt4jQ/
- p25 inventions doc (EarnEdits): https://www.pinterest.com/pin/e1_AfqPShyOkOzdj41gEi0sBaGxgVWR6yWLn5iDYyGQ91ABrnc3DRGggg/
- p05 cinematic AI motion (honeyycomps_): https://www.pinterest.com/pin/e1_AfqPShzKBUISSMxjLAxkIGah4BkNbRBhti1Sr2KHW3Gh7ysmAQHn/
- p09 talking head plus cards (prakharparsai7): https://www.pinterest.com/pin/e1_AfqPShwvHv3TiDUzIwqnqOBAbAqrDD0uIJEGbihjmTVcaDHJvIsq/
- p19 same editor: https://www.pinterest.com/pin/e1_AfqPShyDeJa0d9Icl_buHTPfVLhyFV6W7w0FHlmgZ4DOnoGqtxnL/
- p27 serif word-pop talking head (CREATIVE_KINGS_STUDIO): https://www.pinterest.com/pin/e1_AfqPShxfVtJDdDlcmT4bMfYMmcMMRz0bu1lKCwKCg7TWZwU3PlAV/
- p16 chats floating off a phone (TarZan_styles): https://www.pinterest.com/pin/e1_AfqPShx28120L4VgbSs4vHcXpT575l8nNuFtrRS4qKm3mavnXgrpBA/
- p12 glitch / 3D type (Jellomi_edit): https://www.pinterest.com/pin/e1_AfqPShx0VDnsxutruJh1woBxIvRSrlmxkaT0yD2Pb_88sBTiYVkS/
- p17 screen-in-screen wall (elle_him): https://www.pinterest.com/pin/e1_AfqPShxJlD6ERrPbpJTjGrZvIptEswojJ5MiHCxFwFaZDpcetl-V/
- p24 AI fake news (nextgen_decode): https://www.pinterest.com/pin/e1_AfqPShzRZg_gw62urgE6yZJt8bXAYtVGJbUCyySUE-kKiN6kf3RKJQ/
- p23 iPhone 16 Pro Max 3D (Tzu8X): https://www.pinterest.com/pin/e1_AfqPShzKLTKBzC_Awh4AYWwKg-Uv0OjPlTygXW42-lPsDmhLremC/

Worth following: **EarnEdits** on Pinterest posts the strongest tech-explainer edits in this batch (p08, p10, p14,
p25).

X:
- x03 zoom into a phone: https://x.com/0xkerazcity/status/2111819623582552459
- x04 Riley Brown, talking head in a 3D room: https://x.com/rileybrown/status/2111616349071913051
- x05 flash-cut edit: https://x.com/TheWinstonmayo/status/2109891512670851204
- x01 SaaS explainer recreation: https://x.com/cletus_oriakhi/status/2110343825692471576 (landscape, low fit)
- x02 simple motion trick: https://x.com/timikareem/status/2111503214063325574 (low fit)

YouTube Shorts (not downloaded or measured; worth a look in a browser):
- Fireship, "CrowdStrike attacks a clown website" (1.4M): https://www.youtube.com/shorts/tUjjsqRp3mg
- Mrwhosetheboss, "Which AI is smartest?" (36M): https://www.youtube.com/shorts/1xI_lsZ4sxI
- Johnny Harris, "Meta glasses? Woof." (141k): https://www.youtube.com/shorts/TAV5Prbponw
- ColdFusion, "Music is being stolen by AI": https://www.youtube.com/shorts/aGLsZCeblcs
