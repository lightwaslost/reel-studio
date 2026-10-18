# Storyboarding for `collage-camera`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: grid-collage, filmed — every beat lies on ONE big table and a 12 fps stop-motion camera travels
across it (pans, whips, pull-backs over the pile, dives into a photo or clip) instead of flipping card after card.
Everything grid-collage has (objects + hands, blocks, set pieces, clips, carries) works unchanged; this file adds the
camera, the layouts and the grounds. Built to fix the measured repetitiveness of ios-jailbreak
(docs/research/2026-10-18-dynamic-styles.md, direction 1).

## The camera (camplan.mjs → engine/01-cam.js)
Every chapter in a `split`, `full` or `desk` layout owns a CELL: a 1080 × 1920 patch of the table, cells 1200 × 2080
apart. Its pieces stay where they landed for the rest of the reel, so a pull-back shows the story piled up. The camera
is planned from the storyboard and moves in drawings (12 fps), like everything else.
- **Between cells** (`chapter.cam.move`, else a rotation that never repeats back-to-back):
  `pan` (0.6 s, starts 0.18 s before the chapter) · `whip` (0.34 s, snap + tilt) · `pull` (1.2 s: pulls back to
  ~0.4× over the pile, then pushes into the next cell; auto at most every 9 s) · `dive` (zoom-through into a row of
  the chapter before — `cam.target: "<row id>"`, default its clip — until it fills the frame, then cut in at 1.4×
  and settle: use 1–2 per reel where the next beat is *inside* the last one) · `cut` (hard) · `stay` (same cell:
  the next beat lands on the same patch). Direction: `cam.dir` right · left · down · up · down-right …, else a walk.
- **Holds**: a slow push-in to the designed framing (from 0.95), or a sideways drift; every ~7 s one hold is a dead
  still rest (`cam.rest: true` forces one; `cam.hold: push | drift | still`). The framing never goes past 1.0, so
  nothing leaves the safe box.
- **Footage goes big**: a `clip` row with `"big": true` (or `{at, dur}`) — the camera fills the frame with the
  footage for its key second (default 0.35 s after it lands, 1.1 s), then pulls back to the print. Its tag and
  label hide while it is big. Use it on 2–3 clips: the moment the viewer must see.
- **Kicks**: `punch` / `press` objects and `stamp` rows shake the camera on their hit.
- Chapters with no rows inside an evidence board's span stay on the board's cell (the board frames itself).
- `face` / `close` chapters have no cell: the table is hidden behind the face; the camera waits.

**Grounds** (`chapter.surface`): `black` (black grid; `bg: "black"` means the same), `kraft`, `news`, `yellow`, or
none (graph paper). A big torn sheet under the cell, bleeding past the frame at rest; its edge passes by on a move.
Change the ground every 2–4 beats; never two black cells in a row.

**Sound — quiet and few** (creator 2026-10-18: "every few seconds I hear loud sound effects"). Defaults: auto cues
only for stamps and punches; material levels −11…−22 dB (punch −15.5, stamps −13.5, the restart click −4 on its quiet
sample, paper/foley −17…−22); no whoosh on pans, whips or footage going big; one quiet deep `dive` on pull-backs and
dives (`node packs/collage-camera/tools/cam-sfx.mjs <slug>`, then `node pipeline/assets.mjs <slug>`). Write explicit
cues only for the hits that carry the story (the punch on the key word, the stamps, a phone switching off) — about one
cue per 4–6 s, `audio.autoSfx: false` when you list them yourself. Check: every SFX peak ≥ 6 dB under the voice's
short-term loudness at that moment (render with `--stems`, compare voice.wav vs sfx.wav in 400 ms windows; ios-jailbreak
min margin 6.1 dB, 7 cues).

**Camera carries:** a chapter entered by a pan, whip, pull or dive keeps the last cell on screen while the next slides
in — declare it `"carry": {"move": "camera"}` so verify counts it (compose ignores carries without `from`).

**The face: little, but in between** (creator 2026-10-18: "as little as possible, but keep me in between the effects
so it doesn't feel like AI blabbering in one voice"). Aim for 20–30 % of the reel: a `close` close-up right after the
hook line (keep the hook itself face-free), 2–3 short mid-reel appearances as a `reporter` cut-out standing in the
world or the face inside a `phone` print, and the CTA `close`. Everything else `full` (the default: `layoutDefaults`
is full/full), no print lying on the table. `close` hard-cuts 1.16× tighter on every other caption phrase. Other
framings exist for other creators: `face` (big print), `split`, `desk` (print on the table), `corner` (small print
lower right while footage plays). Switching layouts slides/scales the print over 4 drawings instead of jumping.
Reporter sheets: `packs/collage-camera/tools/reporter-sheet.sh projects/<slug> <start> <dur> <name>` (free, on-device
`hyperframes remove-background`; ~15 s for 2.5 s; never HeyGen) → paste the printed fields, add `at`, `side`, `h`.

**One text layer** (creator, 2026-10-18): a label never repeats what the caption is saying. The pack drops a row's /
item's `label` or `tag` when half its words are spoken within −1.2…+2.2 s of it (build warns which; `keepLabel: true`
overrides), keeps one text per piece (tag wins over label) and one label per `prints` row, and drops a caption chunk
a `title` / `comment` headline already shows. So write labels only for what is NOT said: a name, a place, a date,
"after restart".

**The rule that matters most:** every beat illustrates the words being said. **The noun → the object, the verb →
the hand.** "We're out of ideas" → a light bulb, a finger taps it. "Food delivery client" → a paper delivery bag
dropped onto the table. "Black hat: risks" → a black cap, a fist punches it. Companies → `logos`, countries → `map`,
figures → `stat` … as in every pack. Never a hand or object that isn't in the sentence.

## Layouts (hard cuts on the 12 fps grid)
| layout | what shows | zone for the beat | caption strip |
|---|---|---|---|
| `split` | the beat on graph paper above, the face as a white-bordered print below (800 × 444 at x 100, y 1016, punched in 1.35×) | x 60–940, y 220–810 | 830–990 |
| `face` | the print fills the page (800 × 1060 at x 100, y 228) | — | 1312–1472 |
| `full` | one full-page beat, the print put away | x 60–940, y 220–1290 | 1312–1472 |
| `desk` | the beat above, the face as a small print lying on the table (600 × 333 at 320, 946, +2.5°, world-anchored) | x 60–940, y 220–920 | 1312–1472 |
| `close` | the face as a big close-up (880 × 1070 at 60, 220, footage punched to 1.3× on the eyes) | — | 1312–1472 |
| `phone` | the face inside a phone print (500 × 900 at 290, 300, −4°) | — | 1312–1472 |
| `corner` | the beat above, a small print lower right (400 × 222 at 520, 1050, +3°) | x 60–940, y 220–1020 | 1312–1472 |

Everything sits in the platform safe box, x 60–940, y 220–1480 (`layout.safe`): Reels, TikTok and Shorts draw
their header, caption, audio line and like column over the rest. Only the paper and the page tints bleed to the
edges. Captions run x 70–930 (`.cap` left 70, right 150), 80 px a line, two lines at most.

`layoutDefaults`: chapters `full`, gaps `full` — the face only where the storyboard puts it (see "The face" above). In split and desk the table is
masked above the face print (`stageClip`), so camera moves never drag pieces across it.
Chapter `bg: "black"` puts that cell on a black-grid sheet — use it on 2–3 big beats, never on two chapters in a row. A black object on black paper disappears: keep dark objects on white chapters.

Wide or two-person footage: `"face": {"zones": [{"until": 14.4, "scale": 1, "position": "50% 45%"}]}` turns the
punch-in off for that stretch so nobody is cropped out of the print.

## The object beat (`type: "object"`)
```json
{ "type": "object", "lib": { "object": "alarm clock", "hand": "pose-press" }, "verb": "press",
  "at": 10.6, "handAt": 11.0, "enter": "pop", "stage": "table", "label": "90 seconds" }
```
| field | values | notes |
|---|---|---|
| `lib.object` | library query (the noun) | `pipeline/library.mjs find object "<q>"` to check; curated picks carry unique tags (`gen-…`, `pick-…`, `sixhats-…`) — use those for an exact asset. Nothing found → generated + added to the library |
| `lib.hand` | `pose-point` · `pose-tap` · `pose-press` · `pose-punch` · `pose-pinch` · `pose-drop` · `pose-hold` · `pose-flick` · `pose-grab` | curated library hands; consecutive beats get different hands |
| `verb` | `point` · `tap` · `press` · `punch` · `drop` · `pinch` · `hold` · `flick` · `none` | what the hand does (see below) |
| `at` | the word that names the object | the object lands on it (drop / pinch / hold: the hand brings it in by then) |
| `handAt` | the word that carries the verb | point/tap/press/punch hit on it (default `at + 0.5`) |
| `enter` | `flip` · `pop` · `slam` · `drop` · `slide` | default by verb, else rotates; never the same on consecutive object beats |
| `stage` | `table` · `ring` · `none` | table = dark tabletop across the frame; ring = yellow ring + sparks |
| `from` | `left` · `right` (default) | side the hand comes from |
| `label` | short text | a label strip under the object (yellow on the table / on black pages) |
| `burst` | true | yellow starburst behind the object (hero beats; `punch` makes its own on impact) |

Verbs: **point** — the finger arrives beside the object and holds; **tap** — the same, tapping twice on `handAt`;
**press** — a finger from above presses it down (the object squashes); **punch** — a fist from the side hits it on
`handAt` (object jumps, starburst + sparks); **drop** — a hand carries it in from the top and lets go, it falls onto
`at`; **pinch** — a hand pinch-drags it down into place by `at`; **hold** — it slides in on an open palm; **flick** —
the finger flicks it away at `outAt`. Every object leaves with a card flip over the last 4 drawings of its chapter.

## Other blocks (canonical, re-skinned paper-collage blocks)
| type | looks like | props |
|---|---|---|
| `logos` | real logos on white cut-paper cards, label strips | `title?`, `items[{name, label?, at, enter?}]` |
| `map` | newsprint atlas, named countries cut from yellow paper | `title?`, `countries[{name, at, label?}]`, `full?` |
| `image` | the photo cut out, in colour, white rim | `query`\|`prompt`\|`file`, `label?`, `at` |
| `stat` | ransom chips | `value`, `label?`, `at` |
| `checklist` | typed label strips, black ticks | `title?`, `items[{text, at}]` |
| `chain` | cards on a string; `breakAt` cuts it, a black stamp lands | `items[{text, sub?, at}]`, `breakAt?`, `breakIndex?`, `breakText?` |
| `title` | ransom words on a yellow bar | `text`, `at` |
| `clipping` | newsprint scrap with yellow highlighter on the phrases | `text` (verbatim), `label?`, `marks[{phrase, at}]`, `at` |
| `stamp` | black rubber stamp | `text`, `at`, `ink?` (e.g. `"#E5322D"`: black ink vanishes on black pages and dark footage) |

Entrances: the camera arriving is already an entrance, so don't add a flip on top of every move. Rotate `enter`
(flip · pop · slam · drop · slide · place) and let some beats be *found*: a row whose `at` is a little before its
chapter starts is already lying on the table when the camera gets there.
| `boxes` | two–four pasted cards | `title?`, `items[{label, sub?, at}]`, `vs?` |
| `comment` | keyword in ransom chips, COMMENT strip | `keyword`, `at` |

Mix them: object beats for things you can hold, blocks for names, numbers, lists and sentences.
A chapter's rows all play for the whole chapter, layered in order: a `stamp` row after a `clip` or `object` row
slams onto it ("STILL HACKED" over the restart footage). Use that instead of a sub-second stamp-only chapter.

## Sound
Kit (`sfx/`, mgaudio): slap, flip, rustle, pop, punch, click, swish, sparkle, tap, stamp — levelled to −16 LUFS
short-term. Add per object beat in `audio.sfx`: punch → `swish` at `handAt − 0.15`, `punch` at `handAt`, `sparkle`
just after; press → `click`; point / tap → `swish` + `tap`; drop / pinch → `slap` at `at`; hold → `swish` at `at − 0.25`.
Bed: dusty lo-fi boom-bap (piano, vinyl) generated per reel.

## Layout rules (hard)
1. Captions never cover the face or any element; object beats are clipped to their zone in split layouts.
   Nothing that matters leaves the safe box (x 60–940, y 220–1480); `verify.mjs` FAILs a layout that does.
2. The face stays clean video.
3. Only facts the speaker said; only objects the speaker named or clearly implied.

## Carries across chapter boundaries (`engine/30-carry.js`)
A chapter may name the object row of the chapter right before it that should survive the cut:
`"carry": {"from": "<row id>", "move": "hop" | "iris", "until": <reel s>?, "dur": <s>?}`.
- `hop` — the object hops into a top-corner slot as a small labelled sticker and stays until `until` (default
  +2.5 s). Use it when the next beats are *examples of the same idea*: "choke points" → crate, then noodles, then
  toilets collect along the top while each new one lands. Consecutive hops fill the next slots.
- `iris` — a yellow disc opens from the object onto the boundary and drains from the page centre into the next
  beat. Use it when the next beat *is about* this object (the GPU → "Nvidia designs, TSMC makes").
Only object rows (`type: "object"`) can be carried. Hop slots are the zone's top corners: skip `hop` when the next beat
fills them (a wide clip, `boxes`, a title bar). An `iris` between two `split` chapters filled the whole frame yellow
for several drawings, face print and captions included (ios-jailbreak, 2026-10-18): use iris only into `full`. The source row holds still at its chapter's end instead of
flipping away. Don't carry every boundary: 2–4 per reel, where the meaning continues.

## Set pieces (`engine/40-setpieces.js`) — build the story's structure, then hang the beats on it
A reel made only of one-card-per-beat blocks reads as "the same cards again" (pack-authoring §7.2). Name the story's
set piece first; beats then ADD to it, which carries every boundary for free. Use the blocks below where the story
has that thing; a generic block is fine where it fits — don't force either.

### `board` — the evidence board that grows (investigations, leaks, cases, "how X happened")
One row in the board's FIRST chapter; it is drawn as a reel-wide layer (compose.mjs) and stays until `until`, over
any later chapters (leave their `rows: []`). Hidden on `face` layouts (rest beats), clipped to the zone on `split`,
big on `full` (use a `full` chapter for the reveal). build.mjs warns "at=… outside chapter" for its items — expected.
```json
{ "type": "board", "until": 34.1, "h": 1300, "lib": { "hand": "pose-pinch" },
  "items": [ { "id": "chat1", "kind": "chat", "x": 0.27, "y": 0.13, "w": 0.48, "at": 1.4, "prompts": [{ "text": "…", "at": 1.6 }] },
             { "id": "device", "kind": "photo", "file": "evidence/fig1.jpg", "x": 0.76, "y": 0.22, "w": 0.32, "at": 7.66, "label": "Sept 30", "link": "chat1" },
             { "id": "tp", "kind": "object", "lib": { "object": "pick-toiletpaper" }, "x": 0.82, "y": 0.52, "w": 0.2, "at": 11.1, "label": "toilet paper", "enter": "drop" },
             { "id": "cam", "kind": "cctv", "file": "evidence/fig3.jpg", "stamp": "OCT 05 13:20:47", "zoom": { "u": 0.66, "v": 0.5, "r": 0.2, "at": 24.3 }, "x": 0.55, "y": 0.8, "w": 0.4, "at": 23.2 },
             { "id": "caught", "kind": "stamp", "target": "chat1", "text": "Caught", "at": 4.9, "x": 0.36, "y": 0.235, "size": 54, "camera": false },
             { "id": "tag", "kind": "price", "target": "device", "value": "$23", "at": 38 } ],
  "timeline": { "items": [{ "date": "Sep 30", "text": "found", "at": 6.3 }, …], "stamp": { "index": 2, "text": "Arrested", "at": 31.6 } },
  "views": [ { "at": 31.05, "focus": "all" } ] }
```
- World: 1000 wide × `h` (default 1000) tall; `x`, `y` = item centre as fractions, `w` = width fraction. Leave ~40
  units between items so the full-board reveal reads (overlaps are fine only for stamps/tags on their target).
- Board stamps take `ink` too: a black stamp on a dark photo is unreadable.
- Item kinds: `photo` (print with a white border, Caveat label in the margin, pushpin), `object` (library cut-out,
  tape, yellow label strip), `chat`, `cctv`, `note` (index card, handwriting), `price` (tag on a string to its
  `target`), `stamp` (rubber stamp on its `target`). `file` paths are copied into the build; `lib` items use the library.
- Entrances (`enter`): `place` (a B&W hand carries it in and pinches its corner) · `flip` · `drop` · `slap`; default
  rotates through them. `link` draws red string from that item's pin. `camera: false` = don't reframe for this item.
- Camera: frames each new item ~0.55 s before its word (eased over 6 drawings); `views` add pull-backs (`"all"` or
  a list of ids). Declare the board's chapters as carried so verify counts it: `"carry": {"from": "<board id>", "move": "board"}`.
- Sound: add `audio.sfx` per item (place → swish + slap, flip → flip, drop/slap → slap, pin → pop, tape → tape,
  each prompt → click, stamp → stamp).

### Standalone set pieces (a chapter each)
| type | looks like | props |
|---|---|---|
| `chat` | a chat window (no brand UI); user bubbles type on their words, caret, an assistant "…" bubble | `prompts[{text, at}]`, `title?`, `reply?` (false = none), `at?` |
| `cctv` | the photo on a CCTV monitor: REC dot, running timestamp, scanlines, noise, zoom box steps in | `file`, `stamp?` "OCT 05 13:20:47", `cam?`, `at`, `zoom?{u, v, r, at}`, `label?` |
| `pricetag` | the photo with a paper price tag slapped on (starburst) | `file?`, `value`, `sub?`, `at`, `photoAt?`, `size?` |
| `timeline` | dated label strips slapped on a line, a marker hops along, an optional stamp | `items[{date, text?, at}]`, `stamp?{index, text, at}` |

### `clip` — real footage as a stop-motion print (added 2026-10-18, ios-jailbreak)
News footage (a demo video, a stage clip) plays inside a white-bordered print with tape, one frame per drawing at
12 fps, so it moves like the rest of the pack. Make the sprite sheet first:
`packs/collage-camera/tools/clip-sheet.sh <video> <start> <dur> <frame width> media/clips/<name>.jpg` → paste the
printed fields (incl. `"pad": 2`) into the row. The sheet has a 2 px white border because `assets.mjs` auto-trims dark
borders off every `file` image, which shifted the frame grid on dark footage. Pre-crop footage to the part that
matters with ffmpeg first (a laptop's message rows, the phone in a hand); jargon on screen (terminals, file paths)
stays tiny or cropped out for non-technical audiences. Keep clips 2–4 s and frame width 540–720 (sheets stay under 8192 px wide).
```json
{ "type": "clip", "file": "media/clips/reboot.jpg", "frames": 36, "cols": 13, "fw": 600, "fh": 1066, "pad": 2,
  "at": 19.2, "tag": "live · paris", "label": "restarted", "zoom": { "from": 1, "to": 1.12, "u": 0.5, "v": 0.4 } }
```
`loop: true` repeats instead of holding the last frame. Record each clip's source and licence in `assets.json`
(news footage from X: credit the poster, `licence: "news use, unverified"`).
