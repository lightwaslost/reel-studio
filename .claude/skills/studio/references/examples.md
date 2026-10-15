# /studio — examples and output formats

Real snippets from the chips-supply-chain project. Copy their shape.

## edits.json (rough-cut decisions; source word indices from transcript/words.json)
```json
{
  "remove": [[112, 131, "retake — second take of the ASML line is cleaner"], [205, 207, "false start"]],
  "restore": [],
  "fix": { "55": "choke", "73": "Shin-Etsu,", "74": "SUMCO", "224": "Amkor", "261": "CHIPS" }
}
```
`fix` corrects misheard words (they flow into captions); add new proper nouns to `creators/<h>/glossary.json`.

## brief.json
```json
{
  "title": "One Nvidia chip, six countries",
  "summary": "Walks one Nvidia GPU back through its supply chain to show how many countries one chip depends on.",
  "structure": [
    { "label": "Hook", "text": "One chip depends on Japan, America, the Netherlands, Taiwan, Korea and China." },
    { "label": "Payoff and CTA", "text": "Lose one country and the chain stops. Comment CHIPS for the report." }
  ],
  "entities": { "companies": ["Nvidia", "ASML", "TSMC"], "countries": ["Japan", "Taiwan"], "numbers": ["90 seconds"] }
}
```

## notes.json (script notes the creator accepts or ignores at G1)
```json
[
  { "id": "korea-china", "kind": "Promise not kept",
    "text": "The hook names Korea and China, but the video never says what either contributes.",
    "suggestion": "Add one line each, or drop them from the hook." },
  { "id": "ninety", "kind": "Length", "text": "You promise 90 seconds, but the cut runs 1:41.",
    "suggestion": "Say “in under two minutes”, or trim to 90 seconds." }
]
```
Good notes point at something the creator can act on; never rewrite their words silently.

## storyboard.json (shape is pack-specific — read packs/<pack>/STORYBOARD.md)
```json
{
  "title": "One Nvidia chip, six countries",
  "pack": "infographic-build",
  "hook": { "fullFaceUntil": 2.3 },
  "emphasis": ["CHIPS", "choke", "TSMC"],
  "audio": { "music": { "intent": "calm minimal ambient, no drums", "gainDb": -22 } },
  "chapters": [
    { "id": "fab", "start": 45.0, "end": 57.2, "rows": [
      { "type": "title", "text": "3 · Making the chips", "at": 45.1 },
      { "type": "logos", "items": [
        { "id": "tsmc", "name": "TSMC", "caption": "Far superior", "at": 47.4, "wikidata": "TSMC" },
        { "id": "samsung", "name": "Samsung", "caption": "Foundry", "at": 51.87 } ] },
      { "type": "map", "height": 330, "countries": [{ "name": "Taiwan", "at": 55.37, "label": "Taiwan · choke point" }] }
    ] }
  ],
  "actions": [{ "type": "dim", "target": "samsung", "at": 53.1 }]
}
```
Every `at` is the cut-timeline onset of the word that names the thing (`words_cut.json`).

## What to show the user

**After Understand + first cut (or in G1):**
```
**<title>** · <raw duration> → <cut duration> (<n> segments, <k> words removed)
<one-line summary>
Structure: Hook → … → CTA
Script notes: <n> — <the most important one in one line>
```

**Beat sheet before building (always a table):**
| time | spoken line | what appears |
|---|---|---|
| 0:47 | "These companies sell their machines to TSMC" | TSMC logo card |
| 0:53 | "…but TSMC is far superior" | Samsung + Intel dim |

**After the final render:**
```
Final: <path> (1080×1920, <duration>, −14 LUFS) + captions.srt
Music: <track/intent or none> · SFX: <n> cues · Known gaps: <list or none>
```


## direction/plan.json (G0)

From the chips test (`projects/studio-test-1`), trimmed:
```json
{
  "title": "One Nvidia chip, six countries",
  "beats": [
    { "id": "japan", "start": 16.82, "end": 28.1, "line": "Japanese companies like Ajinomoto and Toto… a noodle seasoning company and a toilet maker." },
    { "id": "machines", "start": 31.25, "end": 45.0, "line": "ASML, Applied Materials, Lam Research, Tokyo Electron and KLA. ASML… a major choke point." },
    { "id": "risk", "start": 87.5, "end": 95.1, "line": "Six countries… lose one and the chain can stop." }
  ],
  "moments": [
    { "id": "cutout", "label": "You as a cut-out", "desc": "hook and ending: you cut out into the style's world" },
    { "id": "apex", "label": "Apex typography", "desc": "the punchline gets one big type moment" }
  ],
  "directions": [
    { "pack": "infographic-build", "role": "safe", "why": "Your default: face on top, the chain builds below.", "moments": [],
      "chapters": [ "…" ], "actions": [ "… reel-wide moves such as break / dim go here …" ] },
    { "pack": "archive-doc", "role": "bold", "why": "A premium documentary: logos inked on archive cards, a chain that snaps.",
      "moments": ["apex"],
      "chapters": [
        { "id": "japan", "start": 19.3, "end": 28.1, "layout": "split",
          "rows": [ { "type": "logos", "enter": "press", "shot": 27.6,
                      "items": [ { "name": "Ajinomoto", "sub": "noodle seasoning", "at": 19.61, "wikidata": "Ajinomoto" },
                                 { "name": "Toto", "sub": "toilets", "at": 20.38, "wikidata": "Toto Ltd." } ],
                      "mark": { "index": 1, "at": 25.87, "text": "a choke point!" } } ] },
        { "id": "machines", "start": 38.0, "end": 45.0, "layout": "split",
          "rows": [ { "type": "photo", "file": "/abs/path/library/assets/object/<id>.png", "label": "ASML · Netherlands", "at": 38.4, "shot": 44.2 } ] }
      ] },
    { "pack": "pixel-quest", "role": "wild", "why": "An 8-bit world: logo cards, a pixel map, the chain breaks with STOP.",
      "moments": ["apex"], "chapters": [ "…" ] }
  ]
}
```
Rows use each pack's own row types; a row's `shot` pins its still's capture time. Output: `review/direction.json`
(stills, the pack's gallery teaser as its motion loop, build warnings) → the G0 tab of the review page.
