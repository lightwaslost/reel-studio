# Mode 2 · Reel from a topic: research → script → voice → avatar (or faceless) → edit

The steps, in order. The sections below and the craft files hold the details.
1. **Topics**: rank what is trending now on Twitter (labs, influencers, builders, by likes) (§1). Offer about 5,
   each with a hook angle, and pull asset images from the top tweets.
2. **Facts**: verify against the primary source (§1). Unsourceable claims don't go on screen.
3. **Scripts**: always read `craft/scripts.md` (§0 lessons from our reels first) and `craft/hooks.md` before writing.
   Write 3 options with different hook levers, show them in the `craft/scripts.md` §7 format, written for TTS
   (`scripts-and-voice.md`). The creator picks script, hook and style; this replaces G0.
4. **Voice**: the creator's ElevenLabs clone (preferred, `craft/voice-elevenlabs.md`) or HeyGen TTS (§3). Measure
   duration, words per second and the longest gap.
5. **Presenter**: check the wallet, render the audio-driven 9:16 avatar with their look (§3,
   `craft/presenter-realism.md`), and report spend. Faceless reels skip this step (see `page.md` for the
   voice-only ingest, which is not built yet).
6. **Edit**: run `edit.md` stages 1–2 on the avatar video, skip G0/G1, then continue from stage 7, with the
   storyboard built around the story's set pieces (§4).
**Run two tracks in parallel once the script is locked** (the creator asked for this, 2026-10-18). Voice and
storyboard don't depend on each other: the storyboard needs the script's sentences, the set pieces and the assets,
not the avatar.
- Track A (voice → avatar): test clips → full takes → pick → word timings of the take (ElevenLabs Scribe
  `/v1/speech-to-text`, `timestamps_granularity=word`) → `faces.wav` cut at sentence ends → the creator renders it
  in the HeyGen UI.
- Track B (storyboard, starts right after the script pick): set pieces, beats per sentence, layouts and face
  chapters, source media downloaded and trimmed, music bed options. Draft `at` values from the take's word
  timings; once the avatar is ingested and rough-cut, re-derive every `at` from `words_cut.json` (match by word).
  Pick the face chapters in Track B first, since `faces.wav` is cut from them.
Run Track B in a **subagent** (Agent tool, general-purpose) with the locked script, the take's word timings, the media list and the pack, so the main session stays free for the voice, the creator's questions and the HeyGen hand-off (creator's request, 2026-10-18). Don't wait for the avatar to start Track B; by the time the mp4 comes back, the storyboard should be ready to build.

The creator doesn't film: a topic becomes a script, the script becomes their cloned voice, the voice drives their
HeyGen avatar, and the avatar video goes through the normal edit (G0 direction → storyboard → render → verify).
Script and voice rules: `scripts-and-voice.md`. This file: research, HeyGen, costs, and the pipeline glue.
First run: `projects/openai-spy` (2026-10-15) — every number below was measured there unless marked as a doc claim.

## 1 · Finding topics (what's trending NOW)
- **Twitter/X is the freshest source** (tweetapi MCP, `mcp__tweetapi__search_twitter`, type `Top`). Queries that worked:
  - labs: `(from:AnthropicAI OR from:claudeai OR from:OpenAI OR from:GoogleDeepMind OR from:GeminiApp OR from:xai OR from:MetaAI) since:<date>`
  - influencers/builders: `(from:karpathy OR from:sama OR from:emollick OR from:levelsio OR from:minchoi …) since:<date> -filter:replies`
  - community: `AI min_faves:5000 since:<date> -filter:replies`; builders: `(github OR "open source" OR "claude code" OR skill) min_faves:1500 since:<date> lang:en`
- Results are large (100–190 KB): extract `likeCount / viewCount / createdAt / author / text / media[]` with a script
  and rank by likes; never read the raw dump.
- **Tweets carry assets**: popular posts attach the primary images (court-filing exhibits, product listings, the
  company's own statement as a screenshot). Download `pbs.twimg.com/media/<id>?name=large`; prefer the highest-res
  copy (another account often posts the same exhibit at 1920 px). Record provenance; government filings are public.
- **Verify against the primary source** before scripting (court filing / DOJ release / the company's own post /
  the repo). Aggregator news sites disagree on numbers; Twitter recaps add unconfirmed details (attribute them: "per
  Bloomberg"). Avoid topics a reference channel already covered unless our angle is clearly different.

## 2 · Studying reference channels (script patterns)
- Instagram anonymous APIs are rate-limited/login-walled. What works without login: headless Chrome on
  `instagram.com/<user>/reels/` (puppeteer, scroll; ~16 latest reels with view counts before the login wall) +
  per-reel `instagram.com/reel/<code>/embed/captioned/` (video_url + caption; fetch with curl — python's SSL
  certs are broken on this machine). The Airaa social API (`socialapi.airaa.xyz/v1/instagram/user/reels`,
  header `X-API-KEY`) gives more, but needs the current v2 key.
- Transcribe (whisper-cli, `-l auto`), compute words/s, sort by views, and compare hits vs the rest: hook type,
  specificity of numbers, mechanism-as-a-picturable-chain, first frame (proof object vs logo), CTA.
- @aiadventureryt study (2026-10-15): hits = personal stakes + a vivid detective-chain mechanism + the proof
  object in frame one; 3.3–3.5 w/s; ~140 words; comment-keyword CTA.

## 3 · HeyGen (avatar + voice)
- **Billing**: the API key bills a separate prepaid **API wallet** (no free tier). HeyGen's MCP (OAuth) bills
  **plan credits** instead — prefer it when the creator has a subscription and the wallet is low.
  Measured: TTS ≈ **$0.10 per 45 s take**; Avatar IV photo-avatar video ≈ **$1.73 per 45 s** (~$2.30/min);
  Avatar V ≈ 2× (doc claim: ~6 credits/min). Check `heygen user me get` → `wallet.remaining_balance` before and after.
- **Avatars**: `heygen avatar list --ownership private`. A group holds looks; look types: `digital_twin` (trained
  from video — best motion) and `photo_avatar` (talking photo). Render with the **look id** (`avatar_id`), resolve it
  from the group at runtime. A group needs **consent accepted**; workspaces have a fixed number of verified-avatar
  slots (`resource_limit_reached` = slot taken by another group). Check status before rendering — HeyGen docs say
  videos with an unready avatar fail silently.
- **Voice**: each twin group has `default_voice_id` (cloned from its footage). `heygen voice speech create
  --voice-id … --text … --speed 1.1 --locale en-US` returns a wav URL + **word timestamps**. HeyGen TTS (engine
  orca/starfish) is **deterministic** — the same text gives the same take, so "3 takes" only helps on ElevenLabs.
  Different clones speak at very different rates (same script: 45 s vs 57.6 s at 1.1×) — measure, don't assume.
- **Render audio-driven**: `heygen video create -d '{type:"avatar", avatar_id, audio_url, aspect_ratio:"9:16",
  fit:"cover", resolution:"1080p", expressiveness:"medium", motion_prompt:"…natural hand gestures…"}'` → poll
  `heygen video get <id>` (45 s took ~4 min). Passing our own audio keeps voice, captions and lip-sync identical.
  `expressiveness` is Avatar IV photo-avatars only; `motion_prompt` drives gestures (needed later for
  gesture-reactive graphics). `output_format:"webm"` + `remove_background` gives an alpha cut-out (twin trained
  with matting) — the cut-out moment without our own matte.
- HeyGen Skills' own guidance (heygen-video SKILL.md): write for the ear (short sentences, active voice,
  contractions), front-load the hook (first 5 s ≈ 80% of retention), one topic per video, don't describe the
  avatar's appearance in prompts, portrait = head-and-shoulders framing.

## 4 · Into the edit pipeline
- `ingest.mjs <avatar.mp4> --slug … --pack …` (HeyGen gives 25 fps; ingest normalises to 30) → `transcribe.mjs`
  → `roughcut.mjs --pauses clean --max-gap 0.3` (trims only long pauses; the TTS or the creator already placed the rest). Whisper slips on brand words
  ("Comment SPY" → "Comments spy"): fix via `edits.json.fix` by word index, and **check the index** — a broad
  match also capitalised the hook's "spy".
- Skip G1 (nothing to rough-cut) and G0 when the creator already chose the style with the script.
- **Framing**: avatar footage puts the face high (eyes ≈ 15–20% from the top). Pack punch-ins built for filmed
  footage crop the forehead → set `sb.face = {objectPosition: "50% 16%", zones: [{until: <end>, scale: 1,
  position: "50% 16%"}]}` and check the stills for headroom (standing rule: full face with headroom).
- Image rows are cached in `assets.json`: after swapping a `file`, re-run `assets.mjs` or the old image stays.
- Plan the story's **set pieces** before beats (pack-authoring §7.2); 12 unrelated cards scored carry 0.14 and read
  as "reused components".

- Quick snapshots (`stills.mjs` / `hyperframes snapshot`) don't draw reel-wide layers (carries, the evidence
  board): review those beats on frames from the 540p preview render instead.
- One HeyGen avatar re-render per script fix is the expensive part (~$1.50–1.75): fix the spoken text BEFORE the
  render (TTS rules), and keep visual fixes to the edit, which is free.

## 5 · Checklist per generated reel
1. Topic from Twitter ranking → primary-source facts (+ asset images from the top tweets).
2. 3 scripts (scripts-and-voice.md) → creator picks script + hook + style.
3. Spoken text TTS-clean (no fragments, spelled numbers) → voice take(s) → measure duration, words/s, longest gap.
4. Wallet check → avatar render (audio-driven, 9:16) → download, contact sheet.
5. Ingest → transcribe → roughcut (fix brand words) → storyboard around set pieces → build → preview stills.
6. Final render → verify (audio PASS, carry ≥ 0.5 target) → delivery copy (CRF 23) + captions.srt.
7. Report spend (voice + avatar) and wallet left. The `reel-studio` mod (`mods/reel-studio`, load with
   `claude --plugin-dir mods/reel-studio`) asks before every paid HeyGen/ElevenLabs/Replicate call, logs the real
   spend (`/spend`), shows project · stage · render · wallet above the prompt; `/storyboard <slug>` opens the review page. Reviews stay on the Artifact page: the terminal can't show real images (pixel previews were rejected).

## Render the avatar only where the face shows (measured on openai-spy-v4, 2026-10-16)
When the storyboard keeps the face to a few `split` chapters (hook, one beat mid-reel, CTA) and the rest is `full`,
pay for those seconds only. Cut the voice take at the face chapters' edges and join them (`faces.wav`), upload it with
`heygen asset create --file faces.wav` (gives `audio_asset_id`), and render that. Then rebuild a full-length source:
each avatar piece placed at its chapter start, the gaps filled by freezing the last frame (`tpad=stop_mode=clone`,
never seen under `full` chapters), and the full voice take as the audio. 14.4 s of avatar instead of 42.4 s cost
about a third. Keep chapter edges on sentence ends so the joins in `faces.wav` fall in pauses.
Voice: the creator's clone "on ElevenLabs inside HeyGen" (`available_engines` lists `elevenlabs`; `--language en`,
it refuses `--locale`) beat the starfish clones on accent and flow. Use it at `--speed 1.1`, then
`roughcut.mjs --pauses clean`, and never speed the take up afterwards.
