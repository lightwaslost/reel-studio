# Storyboarding for `kinetic-editorial`

You turn `transcript/words_cut.json` (cut-timeline times) into `storyboard.json` for this pack.
The look in one line: a tech explainer that never holds still — the camera drifts through every shot, key words
build and *act out* what they mean, the background flips colour per chapter, real footage goes big, and the face
shows up only a few times, each time in a different framing.

Worked example: `projects/ios-jailbreak--kinetic/research/storyboard-kinetic.mjs` (a generator script; re-run it,
then `assets.mjs`, then `build.mjs`).

## Grammar
- **Chapters** tile the timeline (`ch[n].end === ch[n+1].start`). One idea per chapter, 1–4 s. Each chapter sets:
  - `layout` = the face framing: `none` (no face — the default), `face` (close-up card 820 × 980, slow push,
    `punch: [{at, k?, fy?}]` hard cuts tighter), `cut` (the speaker matted out and standing in the scene, words
    behind the head), `phone` (the face inside an iPhone screen — CTA), `bubble` (corner circle; avoid, see below).
    `faceIn: "swing" | "cut"` changes how the card arrives (default: it morphs from the previous framing).
  - `bg`: `dark` · `dark2` · `light` · `red` · `blue` · `burst-red` · `burst-blue` (rotating rays) · `black`.
    Flip it every chapter or two (dark → burst → light). `in`: `cut` · `wipe` · `wipeL` · `iris` (`inAt: [x, y]`) ·
    `flash`. Mid-chapter flips: `bgFlips: [{at, bg, in}]` (e.g. black for a power-off, red on the hero slam).
  - `kinetic: [[t0, t1]]` — the words spoken in this window are shown as kinetic type INSTEAD of the caption (the
    caption hides). Every spoken word in the window must appear in a `words` row, so sound-off viewers get it.
  - `rest: true` stills the camera and the face push (give the reel one ≥ 1.5 s still face stretch).
  - `cam: {zoom: [z0, z1], dx, dy}` overrides the default drift (zoom 1 → 1.06, ±14 px).
- **Face budget (creator, 2026-10-18): 20–30 % of the reel.** A close-up when the face first appears (never in the
  first 4.6 s of a re-voiced HeyGen hook), 2–3 short mid-reel appearances in *different* framings (`cut` standing in
  the scene, `face` with a punch-in), and the CTA (`phone`). Everywhere else `none`. The corner bubble exists but
  reads as "always on"; use it only if a creator asks.
- **`at` = the onset of the word** (words_cut.json). Something meaningful changes about every 0.7–1.2 s.
- Geometry: graphics live in x 60–940, y 220–1280 (centre x 500). Captions own y 1300–1416. Nothing that matters
  goes outside (platform safe box). Full-bleed footage (`frame: "bleed"`) may fill the canvas; it gets a scrim.

## Row types (`type`)
| type | use for | key props |
|---|---|---|
| `words` | kinetic type that acts out the word | `y, x?, w?, align?, layer? (back = behind the cut-out, top = above the face)`, `lines: [[{t, at, f: display\|serif\|mono, size, color, fx, out?}]]`, `exit: {at, how}` |
| `footage` | real clips, big | `src, from, dur?, at, until?, rect, rot?, frame: card\|phone\|bleed, focus: [x%, y%], push: [{at, s, ease}], morph: [{at, rect, rot, radius}], dim, tag: {text, at}, enter, exit` |
| `image` | a still or a cut-out object | `file, matte?, frame: card?, rect, rot, at, enter, exit, float, crack: {at, x, y}, shards: {at, flyAt}, fling: {at, dx, dy, r}, flingIn: {at, dx, dy, r}, jolts: [t], dim, cls (glowred, silhouette)` |
| `tape` | caution tape whipped across | `at, y, angle, text (not spoken: SCAM, FAKE…), dir` |
| `check` | a tick badge that draws itself | `at, rect, color?` |
| `chip` | a label pill — only what isn't said (an event name, a date) | `text, at, rect: {x, y}, cls: dark?` |
| `fileicon` | a document that pops then hops into something | `at, rect, hopAt, hopTo: {x, y, s}` |
| `logo` | an app mark with a pulse ring | `file, at, rect` |
| `bubbles` | chat bubbles (no readable text) flying off | `at, n, from, to, awayAt, away` |
| `redact` | a document blacking itself out (secret / not shared) | `at, rect, barsAt, lockAt` |
| `browser` | a fake site (scam warnings) with a cursor click | `at, rect, url, title, sub, button, pulseAt, cursorAt, clickAt, shakeAt` |
| `comment` | the CTA keyword typed into a comment bar | `at, keyword, typeAt, sendAt, rect` |

Word `fx`: `rise` (default) · `slam` (+ camera shake; `flash` adds a white hit) · `glitch` (slam + RGB split,
`spikes: [t]`) · `stamp` (letters drop in) · `jitter` (letters can't sit still — "crazy") · `type` · `flipX` ·
`blurin`. Word `out` / row `exit`: `blur` · `shatter` (letters fly apart) · `flipOut` (pair with a `flipX` word in
the same place: OFF → ON) · `up` · `whipL/R` · `fade` · `cut`.
Enters: `cut rise whipL whipR swing slam slap pop drop flipY flipX blurin zoom crtOn`. Exits: `cut fade whipL whipR up
down blur back crtOff flipOut zoomOut`. Rotate them: never the same entrance twice in a row.

## Making words act (pick the verb, not a template)
hacked → glitch + shatter · broke → crack + shards · off / on → CRT off, OFF flips to ON · kicks out → fling ·
still in → fling back in + STILL IN slam on a red flip · stranger → the word blurs into a silhouette · secret →
redaction bars · scam → caution tape · updated → tick draws · a name → stamp.

## Rules (hard)
1. Captions never cover the face or a graphic: they own y 1300–1416; graphics stay above 1280.
2. On-screen text never repeats the caption: kinetic words *replace* it for their window; labels only add what
   isn't said. At most one text element besides the caption.
3. Graphics illustrate what is said — real footage of the exact thing first, then the exact object, then a symbol.
4. Every image / clip records its source + licence in `assets.json` (footage rows aren't seen by assets.mjs —
   add them yourself, see the example project's `research/provenance-kinetic.mjs`).

## Sound
Subtle: put cues in `audio.sfx` yourself (`autoSfx: false`, `thin: false`) — only on meaningful hits. Levels:
ambient moves −17…−19 dB, hits −14…−16, one hero boom −11…−12. Risers sync at their END (land the key on the
reveal). Kit: `packs/kinetic-editorial/sfx/index.json` (whoosh, whip, swish, riser, riser-long, slam, boom, hit,
glitch, crack, tape, tick, type, click, ding, powerdown, powerup, pop, blur).
