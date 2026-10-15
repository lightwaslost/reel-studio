Distilled 2026-10-15 from the realistic-ugc-video skill; the originals are not needed by /studio.

# Making a HeyGen presenter read as human

The source skill builds talking heads from Nano Banana stills + 10 s Kling clips. Only what transfers to a
**HeyGen avatar render that we then edit** is kept. HeyGen render parameters and costs: `../topic.md` §3.
Unless marked [measured], everything here is the source skill's advice, untested on HeyGen.

## 1 · The tells, ranked (fix in this order)
| Tell | Fix in our pipeline |
|---|---|
| Voice too clean / robotic cadence | TTS-clean script + best of 3 takes (`voice-elevenlabs.md`), room tone, see §6 |
| Hands (morphing fingers, alien gestures) | frame them out or keep them still; cover with a cut-away (§2, §5) |
| Presenter too still | `motion_prompt` with active idle + sparse gestures (§3) |
| Inconsistent or rushed pacing | 3.3–3.5 words/s; 55–60 syllables per 10 s (§4) |
| One unbroken locked-off shot | punch-ins and B-roll on a cadence (§5) |
| Too-perfect skin, studio light, blurred set | only matters when we create the avatar look (§7) |

## 2 · Framing
- **Head and shoulders** for 9:16 (also HeyGen's own guidance). Hands either out of frame or entering only
  for a gesture. The skill's hard rule: hands are the #1 AI tell; keep them out or static.
- Avatar footage puts the eyes ≈ 15–20 % from the top [measured, openai-spy]. Pack punch-ins built for
  filmed footage crop the forehead; set `sb.face.objectPosition ≈ "50% 16%"` and check headroom on stills.
- Leave the layout's caption band and graphic zones free of face and hands (standing rule). If a
  gesture enters the caption band, cut to B-roll there rather than moving captions over the face.

## 3 · Motion prompt (HeyGen `motion_prompt`)
Real people are never static: micro-sway from breathing, head tilts, nods, blinks, weight shifts.
Write the prompt as a base state plus a few emphasis moments, tied to the script's beats:
- **Active idle** base: "relaxed, slight natural sway, occasional head tilts and nods, natural blinks every
  3–5 seconds, steady eye contact with the lens."
- **Gestures only for emphasis**, then back to base. 1 gesture per beat at most; many big gestures read
  theatrical. If hands are in frame, prefer small contained ones (a brief open palm, a short point) over
  counting on fingers.
- **Match tone**: conversational = more tilts, nods, smiles; urgent = forward lean, minimal smiling, quick
  decisive nods, small head shakes on negations; authority = measured, few movements, steady gaze;
  excited = raised brows, wider eyes, faster tempo.
- **Pre-roll**: a calm first ~0.5 s (eyes on lens, head still) gives a clean first frame and a cut point.
- Content patterns to borrow per section: hook = engaged look, raised brows, slight lean in; problem = brows
  furrow, head shake; solution = open gesture, eyes widen, smile emerges; CTA = direct gaze, decisive nod.
- Do not describe the avatar's appearance in the prompt (HeyGen guidance); describe movement only.
- Vary it: the same movement repeated every few seconds reads robotic. Add "small natural hesitations".
- `expressiveness: "medium"` is Avatar IV photo-avatars only. Gesture-reactive graphics need gestures at
  known times: log where gestures actually land from the render (they will not match the prompt exactly).
Untested here: whether HeyGen honours timestamped clusters ("[3.0–6.0 s] …") as Kling does. Try once with
beat-anchored phrasing ("on the line about the TV remote, a small open-palm gesture") and record the result.

## 4 · Pacing
- The skill's rule is **55–60 syllables per 10 s** (< 45 slow and AI-feeling, > 70 unintelligible). In
  words that is our 3.3–3.5 words/s. Pace comes from the voice take; HeyGen lip-syncs whatever we send.
- Avoid long internal pauses in the take (> 0.5 s); an avatar holding still in silence is a strong tell.
  `roughcut.mjs` tightens TTS pauses (45.0 → 42.5 s on openai-spy [measured]).
- Filler sentences the source uses to hit syllable counts ("Here's the thing.") are a Kling-clip artefact;
  we render one continuous take, so do not add them.

## 5 · Cuts and B-roll cadence
- A single locked-off avatar shot for 45 s is the second-biggest visual tell. Break it: alternate full
  presenter, punch-in, and full-screen graphic/B-roll. Change something every ~3–5 s (pack decides exact
  cadence).
- **Cover any glitch** (hand morph, mouth smear, odd blink, a lurch) with a cut-away: start the B-roll
  **0.5 s before** the glitch and end **0.5 s after**.
- **Zoom punch**: cut to 110–120 % scale on an emphasis word, then return; reads intentional.
- Text/graphic overlays also pull the eye off a weak moment.
- Transitions: hard cut, zoom, or a ≤ 0.1 s dissolve. No swipes, spins or glitch transitions; they read
  as "edited by a template".
- Before building the storyboard, scrub the avatar render at full speed and note glitch timestamps; plan
  B-roll there first, then on the script's set pieces.

## 6 · Audio
- AI voice tells: too studio-clean, no room, too even. Fixes in order:
  1. Best take + good settings (`voice-elevenlabs.md`).
  2. **Room tone** under the voice at **−20…−30 dB** (HVAC hum, faint traffic, air). Record 10 s in a real
     room or use a licensed library room tone; log it in `assets.json`. Pick the room to match the
     avatar's set.
  3. Optional enhancement pass (Adobe Podcast Enhance) only if the clone itself is noisy; check lip-sync
     and loudness against the original take after.
- The source suggests music at −20…−25 dB and no whooshes/dings; that is for undecorated UGC ads. Our packs
  own music and SFX levels (SFX −6…−14 dB, master −14 LUFS); follow the pack.

## 7 · When we create the avatar look (photo avatar from a generated image)
Only applies if the creator has no digital twin and we generate a still for a HeyGen photo avatar.
- Imperfection over beauty: visible pores, natural T-zone shine, fine lines for the age, 2–3 small flaws
  (light stubble, faint dark circles, slight asymmetry). Never "beautiful skin" or "perfect smile".
- Available, mixed light: cool window daylight one side, warm lamp the other; asymmetric soft shadows. Never
  "studio lighting", "softbox", "three-point".
- Phone-camera look: 26 mm-equivalent lens, mild edge softness, ISO noise 500–900, light grain, slight
  vignette. No cinematic bloom.
- **Readable background** (bookshelf with spines, plant, monitor edge), not heavy bokeh; a little
  foreground clutter (mug, notebook).
- Head-and-shoulders crop with hands out of frame, eye level, 9:16.
- Use only with consent; the look must be of the creator or an invented persona, never a real other person.

## 8 · Polish and check
- Colour: if avatar footage looks flat or plasticky, desaturate 10–15 % and add slight warmth and fine
  grain so it sits with the graphics and B-roll.
- Final check on the 540p preview at full speed: no visible hand or mouth glitch uncovered; no locked shot
  longer than the pack's cadence; face fully visible with headroom whenever on screen; voice has room;
  pacing even from hook to CTA.
