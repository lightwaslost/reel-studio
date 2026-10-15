# Reel jury rubric

A second, independent judge for a pack's demo render, adapted from the mg-styles-15 jury (`rubric.md` there, MIT).
Run it in a **fresh subagent** that did not build the pack, then hand its review back to the builder for one round
of fixes. Scores are recorded in the pack's `REFERENCE.md`.

## Prepare the evidence (builder does this, judge looks at it)

```bash
S=projects/<slug>; F=$S/out/final.mp4; J=$S/review/jury; mkdir -p $J
ffmpeg -v error -y -i $F -vf "fps=2,scale=270:-1,tile=8x<ceil(2*duration/8)>" -frames:v 1 $J/contact.jpg   # every 0.5 s
for t in <6–8 key times: hook, each layout, hero, end>; do
  ffmpeg -v error -y -ss $t -i $F -frames:v 1 $J/still-$t.png; done                   # full-res stills
for t in <starts of the 3 fastest moves>; do
  ffmpeg -v error -y -ss $t -i $F -vf "scale=360:-1,tile=6x2" -frames:v 1 $J/strip-$t.jpg; done   # 12-frame strips
ffprobe -v error -show_entries stream=width,height,r_frame_rate:format=duration -of json $F > $J/probe.json
ffmpeg -i $F -af ebur128=peak=true -f null - 2> $J/loudness.txt
```

## Measured legs (run before the judge)

```bash
node pipeline/verify.mjs <slug>                      # → projects/<slug>/review/verify.json, one line per leg
node pipeline/analyze-ref.mjs <reference.mp4>         # read a reference in numbers before designing from it
node pipeline/analyze-ref.mjs $F --crop 960:830:60:150 # our render's graphics zone only (split layout zone)
```

`verify.mjs` legs: **rhythm** (beat-length CV ≥ 0.25, fail < 0.2; ≥ 4 equal beats in a row = metronome),
**rest** (face-only ≥ 10 % with a ≥ 1.5 s stretch, graphics zone measurably still ≥ 5 % of graphics time),
**variety** (same `enter` move on consecutive beats), **carry** (chapter boundaries carried / anchored by a
layout change / bare; warn < 0.5 — declare `carry` on the chapter it carries into, or `carryOut` on the one before),
**audio** (−14 ±1 LUFS, true peak ≤ −1 dBTP, SFX vs bed in each SFX window), **speed** (approximate block-matched
travel; ≥ 3 frames over 80 px/frame warn — check the named frames; a stepped exit can be real), **scenes** (no
magenta). Hand the judge `verify.json` with the evidence; a FAIL leg is fixed before the jury runs.

`analyze-ref.mjs` gives the energy map (one char per 1/12 s), stillness, cuts, bursts, longest rest, **cadence**
(changes per second while moving: ~12 = stop-motion on twos, ≥ 20 = smooth) and the palette — write the pack's
numbers against the reference's, not impressions.

Motion blur: `node pipeline/shutter.mjs <build> --out raw.mp4` renders at 4× fps and averages a 180° shutter in
linear light (~3× render time). For smooth packs with fast moves; never for stepped stop-motion packs.

## Prompt for the judge

```text
You are a senior motion-design jury member (Motionographer editor; Buck / ManvsMachine creative director; a top
short-form editor). You did NOT make this reel. Judge it harshly and precisely so it can reach high-end commercial
quality. Kindness is useless; specificity is everything.

The reel: <path to final.mp4>. Its style pack's intent — the Signature features it is judged against:
<paste the "Signature features" and "Style" sections from packs/<pack>/REFERENCE.md>.
Evidence: <path to review/jury/> (contact sheet every 0.5 s, full-res stills, 12-frame strips of the fastest moves,
probe.json, loudness.txt). Look at the images; read the numbers.

This is a talking-head reel in a motion-design style: the presenter's face stays real video; the style lives in
panels, frames, captions, transitions and full-screen motion-graphics beats.

1. Spec: 1080×1920, 30 fps, duration = the cut length, audio present, −14 LUFS integrated (±1), true peak
   ≤ −1 dBTP, no black frames except intended, no unintended static spans in the graphics.
2. HARD FAILS (list each with timecode; any one caps every score at 5):
   - a caption over the face or over any other element;
   - a cropped face missing eyes-to-chin, or with no headroom;
   - a fallback font or tofu;
   - a magenta panel (an engine error) or a blank panel where a graphic should be;
   - an on-screen claim that looks invented rather than said;
   - a graphic beat that does not illustrate what is being said at that moment (decoration — a character or effect
     animating while the speaker names a company, place or number that is not shown). Check every beat: what word is
     it illustrating, and would a viewer with the sound off get it?
3. Score 1–10 (5 = competent student work, 6 = decent template, 7 = solid professional, 8 = high-end agency,
   9 = award shortlist, 10 = best in the world). Most first renders deserve 5–7. Do not inflate.
   - style_fidelity: an expert names the style in one second; every signature feature present and correct
   - concept_wow: a hook in the first 0.5 s, an unmistakable hero beat, a satisfying end frame
   - meaning: every beat shows what is being said (logo when a company is named, map for places, the number said);
     score 3 or less if decoration replaces content anywhere
   - motion_craft: easing, spacing, overlap, anticipation, follow-through, stepped timing where the style wants it
   - design_typography: composition, hierarchy, grid, type, palette, negative space; face and graphics balanced
   - finish_texture: texture, grain, glow, detail right for the style; no banding, aliasing or artefacts
   - sound_sync: music genre-correct and under the voice; SFX audible and on their visual hits
   - technical: spec compliance, fonts, no glitches, clipping or popping
4. Give 5–10 fixes ordered by impact: timecode(s), what is wrong (observable), why it matters, and a concrete
   how-to (technique and numbers: easing curve, frame counts, px, colours, font, layout change). Prefer a few big
   upgrades over many nitpicks. At least one fix must raise the wow factor.
Return: the score table, the hard fails, and the fix list.
```

## Builder: apply the review

Keep a copy of the current `final.mp4` as `out/final.v1.mp4`. Implement every hard fail and the high-impact
fixes (a better solution than the listed one is fine; say why), without regressing listed strengths. Rebuild,
re-render, re-check the stills, and write the scores before and after into `REFERENCE.md` with any fixes skipped
and why.
