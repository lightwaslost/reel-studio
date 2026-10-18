# Writing scripts for generated voice + avatar reels

Used when the reel starts from a topic instead of footage: research → script → voice (ElevenLabs or HeyGen TTS)
→ avatar (HeyGen) → the normal edit. The script is written for two readers at once: the TTS engine (spoken text)
and the storyboard (what each line shows). Keep them separate — punch goes on screen, flow goes in the voice.

## Hooks and structure (skills: hook-writing, copywriting-hooks, ugc-content-creator)
- Write 3 script options with DIFFERENT hook levers: one intellectual (break a prediction / open a gap), one sensory
  (drop into a scene / concrete detail), one reader-direct (promise / stakes). Each hook pulls two levers.
- Every hook is written three ways: SPOKEN line, first-frame VISUAL, TEXT OVERLAY.
- Structure: hook 0–3 s → setup → story (one idea per ~10 s) → payoff + honest catch → CTA. 40–48 s, ~140 words.
- CTA: comment-keyword → DM a real deliverable (the source document, the link, the tool). Name the keyword once.
- Run every line through copywriting-hooks' anti-patterns (no "imagine", "what if I told you", "here's the kicker",
  "let's dive in", "it's not just X it's Y", vague stats, em dashes) and don't reuse a competitor's exact pivots.
- News: every claim sourced (primary first: court filing, company post, DOJ); "allegedly / according to" for
  anyone charged but not convicted; no names, faces or nationality of private people unless the story needs them.

## Spoken text for TTS (ElevenLabs prompting guide + what broke on openai-spy)
1. **No sentence fragments in the spoken text.** "Wrapped in toilet paper. The data, encrypted." became two
   pitch-reset micro-sentences with odd pauses. Fold them into clauses: "…plugged into the back of the TV, wrapped
   in toilet paper, with every recording encrypted." Fragments belong in the on-screen text.
2. **Pauses from punctuation:** commas for breaths, an ellipsis (…) for a suspense beat, a dash for an interruption.
   `<break time="0.4s"/>` only where the engine supports it (ElevenLabs Multilingual v2 / Flash, HeyGen starfish;
   NOT Eleven v3/v4), at most 1–2 per script — many breaks cause artefacts.
3. **Normalise everything:** spell numbers, dates, money, units and abbreviations the way they should be said
   ("September thirtieth", "twenty-three dollars", "F-B-I" if it is mispronounced).
3a. **Commas in the hook become pauses.** "…just got hacked, on stage, in front of everyone." came out with a
   0.38 s gap after "hacked" that the creator called weird (ios-jailbreak, 2026-10-18). Write the hook as one
   flowing clause ("…just got hacked on stage in front of everyone."), and cut TTS/avatar takes with
   `roughcut.mjs --pauses clean --max-gap 0.3`, which shrinks word gaps over 0.3 s to 0.2 s.
   Trimming the gaps did not fix it: each comma phrase still ended on a falling pitch, so the line sounded like
   three broken mini-sentences. Only a re-read without the commas fixed it. Check the hook by ear before the
   avatar render; it is the one line that can't be patched later without a new render.
3b. **Avoid heteronyms** (words spelled the same, said two ways): "live" (liv / lyve), "read", "lead", "close",
   "tear", "wind", "minute". The clone read "hacked, live on stage" as "liv" (ios-jailbreak, 2026-10-18). Rephrase
   ("on stage, in front of everyone") instead of respelling, which can sound odd.
4. **Emphasis:** capitalise ONE word on models that honour it (Eleven v4); never fake emphasis with fragments.
5. **Pace with the speed setting** (ElevenLabs 0.7–1.2; HeyGen 0.5–2.0), never by cramming words. Target 3.3–3.5
   words/s; measure the take's real duration.
6. **Prompts over ~250 characters** — generate the whole script in one call, not line by line.
7. **Generate 3 takes and pick** on ElevenLabs — outputs vary; the cheapest quality lever. (HeyGen TTS is
   deterministic: identical takes for identical text — change the text or speed instead.)
   Measured on openai-spy: removing fragments took the longest gap from 1.2 s to 0.33 s at 3.37 words/s.
8. **Write for the ear** (HeyGen Skills): short sentences, active voice, contractions; hook inside the first 5 s.
9. **Engine:** prefer the creator's ElevenLabs Professional Voice Clone on Eleven v4 (recommended for PVCs) with
   sparing audio tags ([curious], [lowers voice]) on 1–2 reveal lines; HeyGen TTS is the fallback.

## Visual plan written with the script
Each spoken line gets: the on-screen punch (the fragment that was cut from the voice), the beat's visual, and
whether it CARRIES from the previous beat (see pack-authoring §7.1). Plan the story's set pieces first (an
evidence board, a chat window, a timeline…) and hang the beats on them; don't storyboard 12 unrelated cards.

## The creator's own voice-over (the best voice when a clone's accent or flow is off)
On openai-spy-v3 the HeyGen clone's accent was wrong and its flow was poor, and the creator chose to record the
script instead. Their own voice gives the real accent and natural pacing, costs nothing, and HeyGen lip-syncs the
avatar to the uploaded audio (Upload audio → Avatar IV/V).
Recording, so the edit has clean material:
- **Room:** small and soft (a wardrobe of clothes, a bedroom with curtains), never a bare room or bathroom. Phone
  on airplane mode, fans and AC off.
- **Mic:** the phone's bottom mic 15–20 cm from the mouth, slightly to the side (avoids pops), or a lav. Same spot
  for the whole read.
- **Level:** loud lines peak around −6 dB, never clipped. Record 2 s of silence first (room tone).
- **Read:** stand up, the whole script in one go, like telling a friend. Aim for about 3 words a second. Breathe at
  the full stops, not mid-sentence.
- **Mistakes:** pause, then restart the whole sentence. The rough cut takes the bad try out (`edits.json → remove`).
- **Takes:** 2–3 full reads; pick the one with the best hook.
- **Format:** WAV or the phone's lossless/high-quality setting. Upload that file, not a compressed copy.
Script for the read: the same rules as for TTS above, and **no fragments**. "Wrapped in toilet paper. Every
recording, encrypted." sounded choppy in the v3 take for the same reason it does in TTS.
In the edit: one clean read → `roughcut.mjs --pauses clean`; several tries with restarts → the default
`--pauses raw` plus the retakes in `edits.json`. Never speed the result up.
