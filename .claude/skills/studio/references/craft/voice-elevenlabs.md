Distilled 2026-10-15 from the text-to-speech (ElevenLabs) skill; the originals are not needed by /studio.

# ElevenLabs voice for generated reels

How to write the spoken text: `../scripts-and-voice.md`. HeyGen side and costs: `../topic.md`.
Provenance tags: **[skill]** = stated in the installed ElevenLabs skill (vendor docs, not tested by us);
**[api-docs]** = ElevenLabs API docs as known at distillation, NOT in the skill — verify on first use;
**[measured]** = measured in this repo. Nothing here is [measured] yet for TTS; the voice capability
(`pipeline/page/capabilities/voice/elevenlabs.mjs`) is still a stub. Record numbers here after the first run.

## 1 · Calling it
Auth header `xi-api-key: $ELEVENLABS_API_KEY` (already in `.env.example`; the same key drives Scribe STT
in `pipeline/transcribe.mjs`). Base `https://api.elevenlabs.io`. Use plain `fetch` from Node; if a package
is wanted it is `@elevenlabs/elevenlabs-js` (the old `elevenlabs` npm package is deprecated) [skill].

- `POST /v1/text-to-speech/{voice_id}` → audio bytes. Body: `text`, `model_id`, `voice_settings`,
  `language_code`, `apply_text_normalization`, `previous_text` / `next_text` [skill]; `seed`,
  `pronunciation_dictionary_locators`, `previous_request_ids` / `next_request_ids` [api-docs].
  `output_format` goes in the **query string** (`?output_format=mp3_44100_192`) [api-docs].
- `POST /v1/text-to-speech/{voice_id}/with-timestamps` → JSON `{ audio_base64, alignment,
  normalized_alignment }`; `alignment` = `characters[]`, `character_start_times_seconds[]`,
  `character_end_times_seconds[]` [api-docs]. **Character-level, not word-level**: build words by splitting
  on whitespace and taking the first char's start and last char's end. `normalized_alignment` follows the
  normalised text ("twenty-three" for "23"); use `alignment` for captions so words match the script.
- `POST /v1/text-to-speech/{voice_id}/stream` streams chunks; the WebSocket `stream-input` endpoint is for
  live LLM text and is **not available for eleven_v3** [skill]. Neither is useful for a reel: use the
  non-streaming calls.
- List voices: `GET /v1/voices` (SDK `voices.get_all()`) [skill]; the creator's clone is in their account.
- Errors: 401 bad key, 422 bad params (voice/model id), 429 rate limit [skill].
- Cost per call: response header `x-character-count` (+ `request-id`) [skill]. Log both into spend.

## 2 · Models
| model_id | Notes |
|---|---|
| `eleven_v3` | Highest quality and emotional range, 70+ languages, supports `language_code` and audio tags ([curious], [whispers]); no `<break>` tags, no WebSocket [skill + api-docs]. Per-request text limit is lower than v2 (≈3,000–5,000 chars [api-docs]); a reel is ~900 chars, fine. |
| `eleven_multilingual_v2` | High quality long-form, 29 languages; **ignores `language_code`**; honours `<break time="0.4s"/>` [skill + ours]. Most stable choice for a clone. |
| `eleven_flash_v2_5` / `eleven_flash_v2` | ~75 ms latency, 32 langs / English; ignores some voice settings [skill]. Cheaper (≈0.5 credit/char [api-docs]); not for final takes. |
| `eleven_turbo_v2_5` / `eleven_turbo_v2` | 250–300 ms, middle ground [skill]. |
Our notes mention "Eleven v4" as recommended for Professional Voice Clones; the installed skill does not list
it. Check `GET /v1/models` before relying on any id. Default: the newest model that lists the creator's voice
as supported; fall back to `eleven_multilingual_v2`.

## 3 · Voice settings
| Param | Range | Default | Effect [skill] |
|---|---|---|---|
| `stability` | 0–1 | 0.5 | Lower = more emotion and variation, can go erratic. Higher = steady, flat. On v3 it snaps to 0 Creative / 0.5 Natural / 1 Robust [api-docs]. |
| `similarity_boost` | 0–1 | 0.75 | Closer to the source voice; too high amplifies artefacts and room noise of the training audio. |
| `style` | 0–1 | 0 | Exaggerates the speaker's style; costs stability (and latency [api-docs]). v2+ only. |
| `speed` | 0.25–4.0 API (0.7–1.2 in Agents) | 1.0 | Pace. Keep 0.9–1.15 for a natural clone; push pace in the script, not here. |
| `use_speaker_boost` | bool | true | Clarity/similarity post-process. Turn off only if artefacts. |

Presets from the skill, and where a reel sits:
- narration 0.7 / 0.5 / 0; conversational 0.4 / 0.75 / 0.3; news 0.8 / 0.6 / 0; drama 0.3 / 0.8 / 0.5.
- **Reel start point: stability 0.45, similarity 0.75, style 0.15–0.3, speed 1.0–1.1, speaker boost on.**
  Monotone → lower stability by 0.1. Artefacts or lisps → lower similarity first, then style. Erratic
  pitch on reveal lines → raise stability. Tune one knob per take set.

## 4 · Output format
Formats [skill]: `mp3_44100_128` (default), `mp3_44100_192` (Creator+), `pcm_16000/22050/24000`,
`pcm_44100` / `pcm_48000` (Pro+), `wav_44100`, `opus_48000_64`, telephony u-law/a-law.
Use **`pcm_44100`** (or `wav_44100`) when the plan allows, else `mp3_44100_192`; never 128 kbps for a
final take (it gets re-encoded twice: HeyGen and our master). PCM is headerless 16-bit mono: wrap it with
`ffmpeg -f s16le -ar 44100 -ac 1 -i take.pcm take.wav`. The `with-timestamps` endpoint returns base64 in
whatever `output_format` was asked.

## 5 · Takes
- Generate the **whole script in one call** (> 250 chars prompts are steadier; stitching seams pop).
  If it must be split, pass `previous_text` / `next_text` (or `previous_request_ids`) so prosody carries
  across the seam [skill].
- **3 takes per script**: outputs vary run to run; picking is the cheapest quality lever. For a
  reproducible take, set `seed` and save it with the take [api-docs]; determinism is best-effort.
- Score each take: duration and words/s (target 3.3–3.5), longest internal gap (< 0.5 s; openai-spy's bad
  take had 1.2 s), mispronounced names, energy on the hook line. Listen to the hook and the CTA keyword
  first; those carry the reel.
- Name files `voice/take-<n>.wav` + `take-<n>.alignment.json` + the request body (text, model, settings,
  seed) so a take can be regenerated or explained.

## 6 · Pronunciation fixes, in order of cost
1. **Respell in the spoken text**: "Nvidia" → "En-vidia", "SQL" → "sequel", acronyms as "F-B-I".
   Keep the original spelling in the on-screen text and caption fix list.
2. `apply_text_normalization`: `"auto"` default, `"on"` forces "01/15/2026" → "January fifteenth, twenty
   twenty-six", `"off"` reads literally [skill]. Still spell numbers ourselves; normalisation guesses.
3. `language_code` (ISO 639-1) for Hinglish or non-English on models that support it (not
   multilingual_v2) [skill].
4. **Pronunciation dictionary** (PLS lexicon, alias rules work on all models; IPA/CMU phoneme rules only on
   some English models) attached via `pronunciation_dictionary_locators` (max 3) [api-docs]. Worth it for a
   creator's recurring names: keep one per creator next to `creators/<handle>/glossary.json`.

## 7 · Cost
Billing is in characters (credits) per plan [skill: `x-character-count`]. ≈1 credit per character on
v2/v3, ≈0.5 on Flash/Turbo [api-docs]. A 45 s reel ≈ 900 chars ≈ 900 credits per take, so 3 takes ≈ 2.7k
credits. The capability descriptor guesses $0.10 per 45 s; replace with the measured figure.
The reel-studio mod must ask before each paid call (standing rule) and log the character count.

## 8 · In our pipeline
ElevenLabs replaces HeyGen TTS when the creator has an ElevenLabs clone. Gains: model and settings
control, and real take variety (HeyGen TTS is deterministic). Whether it sounds better than the twin's
HeyGen voice is unmeasured; A/B the hook line once per creator and note the result here.
1. Script → TTS-clean spoken text (`../scripts-and-voice.md`).
2. `with-timestamps` × 3 → pick a take → `voice/take.wav` + character alignment → words.
3. Upload the wav to a URL HeyGen can fetch, then the **audio-driven** HeyGen render (`audio_url`,
   see `../topic.md` §3). Lip-sync follows our audio, so voice, captions and mouth agree.
4. After ingest, `transcribe.mjs` still runs on the avatar video; the TTS alignment is the ground truth for
   word text (no ASR slips on brand words), so prefer it for `words.json` text and keep ASR timings only if
   the avatar render shifted the audio. Check the offset: HeyGen output starts at 0 s with our audio; verify
   by cross-correlating, do not assume.
5. Master to −14 LUFS with the rest of the mix as usual; do not pre-loudness the take.
Realism note (realistic-ugc-video): clean TTS sounds "too studio". A room-tone bed at −20…−30 dB under the
voice helps when the avatar is shot in a room; see `presenter-realism.md`.

## Accent too strong on a one-sample clone (measured 2026-10-17, openai-spy)
A creator's instant clone at `similarity_boost` 0.9 copied the accent too hard ("too Indian, a little bad").
`eleven_multilingual_v2` with stability 0.6, **similarity 0.65**, style 0.1 kept the voice and softened the accent;
0.45 lost the voice. Turbo/flash v2.5 with `language_code: "en"` sounded less like him. Make 4–5 two-line test
clips across similarity 0.45–0.9 and let the creator pick before voicing the full script. A HeyGen voice "linked to
ElevenLabs" is the same clone, so it doesn't fix accent. The lasting fix is a Professional clone (30+ min of audio).

## Dialling the accent: v3 audio tag beat similarity (measured 2026-10-18)
On an accent-revealing line ("think, three, very, worried, world, watching"), the creator picked **`eleven_v3` with the
tag `[speaking English with a soft, light Indian accent]`** in front of the text, on his clone (default settings).
Similarity-only versions on multilingual_v2 read as neutral or American; Fish Audio's own clone (s2.1-pro-free)
read as strongly Indian, and passing it through ElevenLabs speech-to-speech only softened it partly. A local accent classifier
(speechbrain `Jzuluaga/accent-id-commonaccent_ecapa`, softmax of its cosine scores × 30) agreed in direction but is
noisy on 10 s clips; the creator's ear decides. Cost: about 1 credit per spoken character; the tag itself cost
almost nothing (99 characters including the tag were billed as 44).

## Pace on eleven_v3 (measured 2026-10-18, ios-jailbreak)
`speed: 1.1` on eleven_v3 barely changed the length: 140 words came out 44.3–46.6 s at 1.0 and 43.6–44.7 s at
1.1 (about 3.2 words/s either way). Take-to-take variation is as large as the setting. To go faster, generate more
takes and keep the quickest, or cut words; never speed the audio up afterwards.
