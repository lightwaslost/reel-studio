Distilled 2026-10-15 from the youtube-video-analyst skill; the originals are not needed by /studio.

# Why did this reel perform? Content deconstruction

This is about the **content** (words, structure, psychology). How a reel is *edited* (motion, captions,
sound, layout) is `../style-analysis.md`. Getting reels, transcripts and view counts: `../topic.md` §2.
Rule: copy patterns, never words. Every finding becomes a template with [BLANKS], not a quote to reuse.

## 1 · Set up the comparison (top vs bottom)
- Pull 12–20 recent reels from one channel with views. Same channel, same period, so audience and
  algorithm are roughly constant. Normalise: views ÷ channel median ("× median").
- Take the **top 4** and **bottom 4**. Skip reels < 7 days old (still climbing) and obvious outliers caused
  by outside events (a collab, a news spike) unless that is the point.
- Transcribe all (whisper `-l auto`), record duration, words, words/s, and the first frame.
- If the platform exposes it, also record shares, saves and comments per 1k views; a high-share
  low-view reel is a format worth testing, a high-view low-share reel was carried by the topic.
- Fill the scorecard (§4) for every reel **before** reading the view counts if you can; it stops you
  rationalising the winners.

## 2 · Per reel: the eight passes
Read the whole transcript once for the arc, then:

**A. Hook (0–3 s).** Exact words. Type: curiosity gap / pattern interrupt / bold claim / controversy /
story loop / identity trigger. Lever(s) pulled (see `hooks.md` §2). First frame: proof object, action,
face, logo or text card? Overlay text and whether it adds info or repeats speech. Seconds until the topic
is clear. Hook stack: how many hooks fire in the first 5 s (spoken + visual + overlay + a second line).

**B. Structure.** Name the framework (PAS, Story-Lesson-CTA, List-Depth-Summary, Before-After-Bridge,
detective chain). Beat map with timestamps and % of duration per section (e.g. hook 7 %, setup 15 %, story
55 %, payoff 15 %, CTA 8 %). What triggers each transition ("but", a number, a question, a cut).

**C. Retention mechanics.** List every open loop (line opened → line closed), re-hooks / secondary hooks
with timestamps, pattern interrupts (spoken and visual), curiosity gaps deliberately withheld, mini
cliffhangers between sections, the "wait, what?" line. Count them: loops per 30 s is a useful number.

**D. Pacing.** Words/s overall and per section; where energy peaks and dips; the longest pause; sentence
rhythm (short-short-long?). Flat stretches > 5 s are where bottom reels lose people.

**E. Emotional engineering.** Arc in one line (curiosity → tension → reveal → satisfaction; pain → struggle
→ breakthrough; hope → tension → relief → action). Trigger words. Identity hooks ("this is for me"
moments). Us-vs-them or tribal framing. Status plays (aspiration, FOMO, being in the know). Vulnerability or
personal-stakes moments.

**F. Story and specificity.** Narrative frame; how the speaker positions themselves (insider, investigator,
peer, expert); what creates stakes and for whom; specificity anchors (names, dates, amounts, places,
quotes) counted per reel; sensory or picturable lines (could each beat be drawn?).

**G. Algorithm signals.** Share trigger (why would someone send this?), save trigger (what is worth
keeping?), comment bait (a question, a contested claim, a keyword CTA), follow reason (a series, a
promise). Does the content deliver the cover/caption/first-line promise?

**H. CTA.** Primary CTA, its timing (s from end), value exchange (what the viewer gets), soft CTAs earlier,
objection handling.

## 3 · Compare top vs bottom (the actual output)
One row per dimension, with what the top 4 share that the bottom 4 lack:
```
Dimension        | Top 4                              | Bottom 4                     | Confidence
Hook lever       | personal stakes + gap (4/4)         | topic label first (3/4)      | high
First frame      | proof object (4/4)                  | logo / face (4/4)            | high
Specific anchors | 5–8 per reel                        | 1–3                          | med
Words/s          | 3.3–3.5                             | 2.8–3.1                      | med
Loops            | 2 opened, all closed                | 0–1                          | low (n=4)
CTA              | comment-keyword → real document     | "follow for more"            | med
```
(Illustrative values.) Only call a pattern when ≥ 3 of 4 top reels share it and ≤ 1 of the bottom do.
With n = 4 everything is directional; say so. Separate **topic effects** (the story was hot) from **craft
effects** (the hook was better); topic effects do not transfer to our reels, craft effects do.

## 4 · Scorecard (1–10 each, per reel)
| Element | What a 9 looks like |
|---|---|
| Hook strength | two levers, key noun in first 3 words, proof object at frame 0 |
| Retention mechanics | loops opened and closed, re-hook every ~10 s, no flat stretch |
| Emotional intensity | a clear arc with one peak worth reacting to |
| Shareability | a line you would send to a named friend |
| Comment bait | a contested claim or a keyword CTA with a real deliverable |
| Practical value | the viewer can do or say something new after |
| Production fit | the edit serves the words (analysed in `../style-analysis.md`) |
Total /70: 60+ viral potential, 45–59 strong, 30–44 average, < 30 weak. The score is a sorting aid, not
evidence; the top-vs-bottom table is the evidence.

## 5 · Turn it into something we use
- **Hook templates**: 3 per channel from the winners, as [BLANK] patterns.
  e.g. "[Company] just [did surprising thing]. Here's how they [got caught / pulled it off]."
- **Beat template** with % timings for a 45 s reel, plus the transition phrases the winners use.
- **Steal-this list**: top 5–10 craft elements, one line each.
- **Don't-copy list**: exact pivots, catchphrases and topics this channel owns; take a different angle or skip.
- **Enhancements**: where even the winners are weak (unclosed loop, vague stat, weak CTA); that is our edge.
- **What to A/B** on our side: the hook lever, the first frame, the CTA type. One variable at a time.
Write the result into the creator's notes or the project's research file with the numbers, so the next
script starts from it.

## 6 · Mistakes that break the analysis
- Copying words instead of patterns; copying a hit's topic and calling it a formula.
- Ignoring timing: a structure with the wrong % split is a different structure.
- Judging from transcripts only; the first frame and overlay often carry the hook.
- Reading winners only. Without the bottom reels there is no contrast and every trait looks causal.
- Treating view counts across platforms or months as comparable.
