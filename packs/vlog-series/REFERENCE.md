# Vlog series — reference analysis

Follows `.claude/skills/studio/references/style-analysis.md`. Raw numbers come from `scripts/analyze-ref.sh` (summary.json per reel).
Source: 6 consecutive episodes of @ye.shu21's daily fitness vlog "Mucchi with Tucchi" (Instagram, Oct 2026).
All 720 × 1280, ~24 fps.

## References
| id | url | duration | cuts/min | soft changes/min | motion (mean Δ / static share) | loudness |
|---|---|---|---|---|---|---|
| DeW6SF-yuKn | https://www.instagram.com/reel/DeW6SF-yuKn/ | 48.2 s | 24.9 | 46.0 | 16.5 / 0.05 | −14.3 LUFS |
| DeUCLiiNdA- | https://www.instagram.com/reel/DeUCLiiNdA-/ | 27.6 s | 26.1 | 30.5 | 9.2 / 0.05 | −14.2 |
| DeRdWH9NfGZ | https://www.instagram.com/reel/DeRdWH9NfGZ/ | 50.3 s | 19.1 | 29.8 | 8.8 / 0.04 | −14.2 |
| DeO4ohTt5iz | https://www.instagram.com/reel/DeO4ohTt5iz/ | 50.8 s | 9.4 | 22.4 | 4.2 / 0.06 | −14.3 |
| DeMT2tyNmPe | https://www.instagram.com/reel/DeMT2tyNmPe/ | 55.2 s | 18.5 | 23.9 | 5.9 / 0.09 | −14.3 |
| DeJtGtCpgXd | https://www.instagram.com/reel/DeJtGtCpgXd/ | 48.0 s | 23.8 | 43.8 | 16.7 / 0.05 | −14.5 |

Median ≈ 21 hard cuts/min; static share ≤ 0.09 everywhere, so the footage is always moving (handheld action cam, no stills).

## Per-reel notes (with timestamps)
- **Opening (every reel)**: 0–1 s establishing shot (rainy window, car, street), then hard cut to the selfie/tripod shot with the
  **series card** appearing at once (no animation) at ~1.0 s, held ~3 s, hard off. The mascot inset is a moving clip.
- **DeRdWH9NfGZ (day 04)**: kitchen intro dance → "today is our mobility day" → gym exercises narrated one per shot
  ("we did 3 sets of this", "single leg 50 reps each") → watch unboxing (POV hands) → mascot reaction close-up at the end.
- **DeO4ohTt5iz (day 03)**: bedroom → fruit bowl at the table → mobility on a mat → box jumps → coached squats (one long take
  ~15 s, the slowest reel) → floor work → mascot insert over a wide-eyed shirtless close-up as the outro gag.
- **DeW6SF-yuKn / DeJtGtCpgXd**: run-club days. Selfie running shots, group shots, cafe after; **tracker share card** at the
  end (Distance 7.40 km / Pace 5:57 /km / Time 44m 2s, orange route, app wordmark) over a selfie.
- **DeUCLiiNdA-**: car → gym → night basketball; shortest, fastest cut.
- Small yellow product tags appear on product shots (e.g. "EVO SL*" on shoes, 12–14 s in DeRd sheet 2).

## Consolidated spec (measured)
- **Canvas, framing**: 9:16 full-frame footage only; ultra-wide action cam (visible barrel distortion), handheld, often
  selfie-at-arm's-length or low tripod. No split screens, no frames, no borders.
- **Layouts**: (1) footage full-frame; (2) reaction gag: mascot box top-centre (x 19–83 %, y 3–22 %, ≈ 685 × 370 px at 1080 w,
  greyscale, no border) over a tight close-up of the creator (eyes ≈ 50 % y).
- **Captions**: none burned in (checked every 2 fps sheet of all six reels). Voiceover only.
- **Series card**: top-left at x 6–52 %, y 8–24 % (at 1080 w: text block 68–562 px, y 150–465). Three stacked lines,
  right-aligned, heavy bracketed serif ≈ 100 px, white with a soft shadow; middle line yellow (#FFEE00 ±10 %). Inset
  413 × 222 px to the right (top aligned with line 1), yellow "day - 0N" (≈ 60 px, same serif) under the inset.
- **Tracker stat card**: centred column, y 20–55 %; label ≈ 46 px medium geometric sans above value ≈ 140 px bold; three
  stats; hand-drawn orange (#FC5A1E ±10 %) route line ≈ 7 px with a small serif distance label; app wordmark at the
  bottom. Static (appears with the shot).
- **Tags**: small yellow text with a shadow, beside the object.
- **Pacing**: 9–26 hard cuts/min (median ≈ 21), 22–46 soft changes/min; one activity per shot, narrated.
- **Sound**: casual voiceover (Hinglish, mostly English words) over a continuous music bed; RMS p5 −28…−29 dB (bed in pauses)
  vs p95 −10…−11 dB (voice) → bed ≈ 15–18 dB under the voice. Cuts are dry; no obvious SFX layer. Integrated −14.2…−14.5 LUFS.
- **Hook / CTA**: hook is the ritual line "you know what time it is — <series> day N, baby, let's go"; no CTA — reels end on
  the mascot gag.
- **Language**: whisper `small` detected Hindi on all six; on DeO4 it produced garbage, on DeRd an English transcript. Speech is
  largely English with Hindi interjections.

## Element sources (style-analysis.md §2)
| element | looks like | we build it with |
|---|---|---|
| Action-cam footage | creator's own handheld wide shots | creator footage; for talking-head demos, HeyGen stock stills with push + seeded handheld wobble |
| Series card | designed text + video inset | HTML (Merriweather 900) + mascot image slot |
| Mascot (meme face) | a third-party meme clip | **creator-supplied image** (`series.mascot`); neutral SVG doodle placeholder otherwise |
| Tracker stat card | fitness-app share overlay | HTML/SVG (Outfit), generic — no app name or logo |
| Yellow tags | designed text | HTML (Merriweather 900 + dark stroke) |
| Music bed | stock lo-fi/hip-hop | HeyGen catalog (`sound.music.intent`) |

## Not reproduced, and why
- **The footage itself.** The style is mostly the creator's own moving, ultra-wide shots. On a talking-head clip the pack
  substitutes punch-ins (1.3×), a 1.6× close-up and full-frame stock stills with a push and a seeded handheld wobble — a
  stand-in, not the feel. Real vlog footage as B-roll (`image` rows with `file`) is what makes it look right.
- **Mascot clip and its face.** The references use a moving meme clip of a real person; we never fetch a real person's face.
  The pack takes a creator-supplied image (stills only — video insets are not supported yet) and falls back to a doodle.
- **The tracker app's branding** (wordmark, exact font). Generic tracker look with Outfit; `footer` text is optional.
- **Barrel distortion / action-cam lens look** on stock stills: not simulated (a warm grade and vignette only).
- **Captions.** The references have none. The pack adds small low captions by default so a talking-head explainer stays
  watchable; `captions: false` in the storyboard turns them off for true vlog edits.
- **Stat-card placement over the face.** The references sometimes lay the stats over the creator's face; the pack only uses
  the stat card over B-roll (user rule).
