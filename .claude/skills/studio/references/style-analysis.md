# Analysing reference reels — checklist and lessons

Every pack analysis follows this. Each lesson below came from a real miss in this project.

## 0. Triage the batch before any deep work
- **One grid, three frames per reel** (8 % / 45 % / 80 % of duration), labelled by id. Cluster by look
  before building anything. *Lesson: a batch of 7 Instagram links held 3 different styles, two of which
  overlapped existing packs (`product-dark`).* Map each cluster to: new pack / upgrade existing pack / skip.
- **Who made it?** Read the on-screen intro, the caption text, the voiceover's first line. *Lesson: the
  "Behind AI" batch turned out to be the user's own series — that changes what "faithful" means.*

## 1. Motion, not just frames
- Stills lie. For every reel, measure motion: frame-to-frame difference
  (`fps=10,tblend=all_mode=difference,signalstats` → mean YAVG) and look at a **4–10 fps burst** of
  2–3 s, not only 1–2 fps sheets. *Lesson: "pixel diorama" looked like still illustrations at 1 fps;
  it was continuous 3D animation (bobbing characters, animated UI, camera drift).*
- Count **hard cuts** (`select='gt(scene,0.25)'`) *and* **layout changes** separately — a single take can
  change layout every 2 s with zero cuts (Gaku: 5 cuts but ~20 layout changes; Warikoo: 1 cut, 22 graphic
  events in 29 s). Report both per minute.

## 2. Decompose every element by how we would make it
For each recurring visual, decide its source — this decides tools and cost:
| Looks like | Usually is | We build it with |
|---|---|---|
| Charts, boxes, Venn, timelines, UI panels, checklists | designed graphics | HTML/SVG + GSAP |
| Logos, product shots of real brands | official assets | logo resolver / creator files — never AI |
| Pictorial illustrations (castle, sunken capsule, isometric chip) | custom art | AI image (OpenRouter), styled to match |
| Lit 3D scenes, voxel/clay characters | 3D renders | Three.js (procedural) — not AI stills |
| Real-world footage (planes, rooms, products in use) | stock / B-roll | HeyGen catalog stills + Ken Burns, or creator B-roll |
| Text behind the subject | matte | `prepare.mjs` person matte (cinematic-trend) |
Lighting, depth of field and shadows mean 3D or footage; flat pastel fills with wobbly outlines mean
illustration; pixel-perfect type and alignment mean HTML-reproducible.

## 3. Captions — measure, and check against the user's rules
- Font family (look closely at letterforms), weight, case, words per chunk, position (y %), box/stroke,
  emphasis method, entry animation.
- Note where captions sit **relative to the face**. The user's rule: captions never on the face or on any
  other element; cropped faces fully visible with headroom. If the reference breaks this, the pack does
  not copy that part — say so in REFERENCE.md.
- **No captions in the references?** Decide explicitly and write it down. *Lesson: the vlog-series refs
  (footage-driven vlogs) had none; the demo is a talking-head explainer, so the pack added small low
  captions with a `captions: false` switch.*

## 4. Sound — measure it, don't guess
- Music: present? genre, level under voice (dB), ducking.
- SFX: detect with a high-pass energy check on gaps, then verify by ear-equivalent: **render a slice of
  our build with the voice muted** and read cue peaks. *Lesson: cues set at −24…−26 dB were completely
  inaudible under the voice. Cues must peak roughly 4–12 dB below voice peaks (pack gains ≈ −6…−14 dB).*
- Integrated loudness (`ebur128`).

## 5. Language and transcript
- Whisper `small` handled English but produced garbage on Hindi (Warikoo). Detect the language first;
  for Hindi/Hinglish use burned-in captions/OCR as the transcript or a stronger ASR, and say which.
- Hinglish that is mostly English gets auto-detected as Hindi and transcribed as garbage. Re-run whisper
  with `-l en` when the speech is mostly English (vlog-series refs).

## 6. Write it down with numbers
`packs/<name>/REFERENCE.md`: per-reel notes with timestamps, then the consolidated spec with measured values
(sizes in px at 1080 wide, y %, hex colours ±10 %, durations in ms, cuts/min, layout changes/min, events per
10 s, SFX/music levels), a "what we can't reproduce and why" list, and the element-source table from §2.
