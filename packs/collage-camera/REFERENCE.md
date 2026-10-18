# Collage Camera — reference

**What it is:** grid-collage (below) filmed by a moving camera. Built 2026-10-18 from the style research
`docs/research/2026-10-18-dynamic-styles.md` (direction 1, "SAFE"): ios-jailbreak in grid-collage measured as one
camera, one card, one frame, one paper — a locked frame for 43 s, the same flip entrance on every beat, footage at
35 % width, the face gone for 12.7 s, 1 carried boundary of 17.
Refs for the camera grammar (references only, never published): x03 zoom into a phone layer by layer
(https://x.com/0xkerazcity/status/2111819623582552459), p17 pull back from one clip to a wall of clips, p25 slow 2.5D
push-in on a desk collage (EarnEdits, Pinterest).

| idea | how the pack does it |
|---|---|
| one big table | every graphics chapter owns a cell (camplan.mjs); pieces stay on the table for the rest of the reel |
| the camera travels | pan · whip · pull-back over the pile · dive (zoom-through) · cut, never the same twice in a row; 12 fps steps |
| holds breathe, rests are still | push-in to the designed frame (≤ 1.0, so the safe box holds), drift, a still rest every ~7 s |
| footage goes big | clip `big`: the camera fills the frame with the footage for its key second, then pulls back |
| varied ground | cell surfaces: black grid, kraft, newsprint, yellow riso, graph paper |
| the face, four ways | `close` close-up, `face` print, `split` print, `desk` print lying on the table (moves with the camera) |
| hits | punches, presses and stamps kick the camera (MOV.shake) |
| sound | whoosh / whip / deep dive cues from the same plan (tools/cam-sfx.mjs) |

Engine: `engine/01-cam.js` wraps `MG.scene` so every scene draws through the camera in its own zone coordinates;
canvases out of shot are skipped, so the reel-long table costs about one screen per frame.

---

## Inherited: Grid Collage reference

Source look: **Rafizal Fasha (@_rfzl), ".ANIMATION//MOTION STUDY"** — short collage stop-motion studies found on
Pinterest (the user's moodboard, 2026-10-14). Not measured from creator reels: the pack converts the studies' grammar
into a talking-head explainer, with the content-first rule (graphics illustrate what is said).

| pin | what it shows |
|---|---|
| [MOTION STUDY 03](https://in.pinterest.com/pin/701506079484616353/) | red retro TV on a side table, yellow starburst behind it; a B&W hand with a remote switches it on and off |
| [MOTION STUDY 04](https://in.pinterest.com/pin/701506079484616383/) | a ballot jar on a dark table; a B&W hand descends from a sky "portal" and pokes a finger into it |
| [MOTION STUDY 09](https://in.pinterest.com/pin/701506079485041854/) | a fist punches a stack of crates: crates jump, a yellow starburst slams in on the impact frame |
| [MOTION STUDY 05](https://in.pinterest.com/pin/701506079484616412/) | radio, alarm clock and camera card-flip in inside yellow rings; the page hard-cuts white grid → black grid |
| [background](https://in.pinterest.com/pin/922815779892015445/) | white graph paper whose flecks and lines are re-shot every frame |
| [New-year postcard](https://in.pinterest.com/pin/614741417912826269/) | a different creator, same hand + cut-out grammar in a vintage room (not used for the look) |

## Fundamentals (what the jury checks)
Measured from the pins (frame strips, tblend + signalstats cadence) and cross-checked with collage-animation
tutorials (Envato Tuts+, Motion Array, AEJuice — posterize time 12 fps + small wiggle):
1. **Everything is a photo cut-out**, never an illustration. Hands are greyscale photos; the hero object keeps its
   colour — the contrast says what matters.
2. **12 fps.** The studies are exported at exactly 12 fps; motion is stepped.
3. **Nothing is ever still (boil).** Held objects shift 1–2 px every drawing; the graph paper is re-shot every frame.
4. **Snap, don't slide.** Card flips from edge-on in ~4 drawings with a small tilt overshoot; hands arrive in 2–3
   drawings, hold, leave in 3; impacts land with a starburst on the same frame.
5. **One accent colour:** yellow (#F2B705) — starbursts, rings, sparks, scalloped lines. Everything else greyscale.
6. **One idea per shot:** one object, centred, standing on a table or floating in a ring; the hand performs the verb.
7. **Hard-cut page swaps** (white grid ↔ black grid) as the transition on big beats.

## How the pack maps it
| study | pack |
|---|---|
| graph paper, re-shot each frame | `GCC.gridPage`: three procedural scans (45 px squares, wobbly lines, fibre flecks) cycled per drawing, ±1 px shift, library paper/dust textures multiplied in (pack.json `library.texture`) |
| black-grid invert | chapter `bg: "black"` → the page hard-cuts to the dark scan for that chapter |
| hero object + hand doing the verb | component `object` (engine/20-object.js): `lib.object` (the noun) + `lib.hand` (the pose) from the asset library; verbs point · tap · press · punch · drop · pinch · hold · flick |
| card flip, pop, slam, drop | object entrances (`enter`), card-flip exit at the chapter end |
| starburst on impact, sparks, ring | `GCC.starburst / sparks / ring` (punch impact; `burst: true`; `stage: "ring"`) |
| table | `stage: "table"` — a dark tabletop across the frame, inside the beat's zone |
| B&W hand photos | library hands (keyed green-screen / cut-outs) → `GCC.greyHand` (desaturate + contrast); the fingertip and arm direction are measured from the cut-out (border centroid → furthest pixel), so any library hand works without hand-placed metadata |
| logos, maps, lists, chains, quotes, stamps, compare, CTA | forked from paper-collage's blocks, re-skinned: white paper cards, yellow riso for the accent (maps' named countries, headline bars, VS chips), black ink pen marks and stamps |

## Element sources and licences
| element | source | licence |
|---|---|---|
| engine core / blocks | forked from packs/paper-collage (itself from mg-styles-15 demos/06-collage @49052d80) | MIT |
| graph paper, grain, dust, starburst, rings | drawn in code | own |
| hands, objects, textures | `library/assets/` (pipeline/library.mjs) — Pinterest pins are **licence unverified** (assets.mjs warns per asset); missing objects are generated (OpenRouter) and added to the library as `generated` | see each record |
| fonts (Anton, Bebas Neue, IBM Plex Mono, Playfair Display, Caveat) | Google Fonts | OFL |
| SFX kit, music bed | vendored mgaudio (synthesised) | MIT |

## Not reproduced, and why
- The studies' sky "portal" the hand comes through — a one-off gag; hands enter from the frame edge instead.
- Scalloped yellow frame lines are in the kit (`GCC.scallops`) but no block uses them yet.
- The vintage-room set of the New-year postcard — a different, busier world.
