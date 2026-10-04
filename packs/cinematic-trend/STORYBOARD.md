# Storyboarding for `cinematic-trend`

The look (Gaku Lange's "visual editing trends", Marchal Mboumba's promos): warm full-frame talking head;
**big titles that sit behind the speaker's head**; glassy icon buttons; kinetic italic serif with one
coral word. When the script lists companies, places or data, the frame **flips** to a warm off-white
stage (faint grid) with the speaker shrunk into an arch-masked window below the cards.

Times are on the CUT timeline (`transcript/words_cut.json`); every `at` = onset of the word it shows.

## Grammar
- **Chapters** tile the timeline (`ch[n].end === ch[n+1].start`, last end = cut duration) and each sets
  `layout: "full" | "insert"`. A layout change is a flip (0.55 s box morph + whoosh). Alternate: never
  more than ~12 s in one layout, never flip more often than every ~2.5 s.
- `full` chapters hold: `embed` (behind the head), `heading` / `serif` (top band, above the head),
  `icons` (outer sides, beside the head), `comment` (above the captions).
- `insert` chapters hold rows stacked and vertically centred in the stage (x 90, y 90, 900 × 820):
  `heading`, `serif`, `logos`, `map`, `chips`. Budget ~820 px: heading 2-line 170, 1-line 85, serif 90,
  logos 230 per line of ≤3 (compact 190), chips 90, map = `height`; gap 30.
- Full-layout rows that should leave before the chapter ends take `out` (blur-out time).

## Components
| type | layer | props |
|---|---|---|
| `embed` | behind subject | `lines: ["THE REAL", "RISK"]` (1–2 short uppercase lines), `at`, `out` |
| `heading` | front / stage | `line1`, `line2?`, `at`, `out?` — second line indents right |
| `serif` | front / stage | `text` with one `{accent phrase}`, `at`, `out?` |
| `icons` | front | `items[{icon, label?, at}]` — icons: chip, flask, cube, pen, factory, globe, link, alert, search, layers. Max 4 (left/right alternate) |
| `comment` | front | `keyword`, `at` — comment pill CTA, keyword types in |
| `logos` | stage | `items[{name, caption?, at, wikidata?, domain?}]`, `columns?` |
| `map` | stage | `countries[{name, at, label? \| false}]`, `height` |
| `chips` | stage | `label?`, `items[{text, tone?: "accent", at}]` |
Actions: `{type: "dim", target, at}` dims one element (single out the winner of a set).

## Behind-head titles (`embed`) — the signature, so ration it
- At most one per chapter and ~one per 15–20 s. Use for the hook, a single-word reveal ("TAIWAN"),
  and the payoff ("LOSE ONE"). Not for lists.
- Needs the person matte: `bash packs/cinematic-trend/matte.sh <slug>` → `media/subject.webm`
  (CPU, ~10 min per minute of footage). Without it the title draws over the face — never ship that.
- The title anchors at `layout.full.embedCenterY` (above the eyes) so only its lower edge tucks behind
  the hair. 1–2 lines, ≤ 8 characters per line reads best.

## Hard layout rules (from the creator)
1. Captions never cover the face or any other element. Full layout: low centre (y ≈ 1470), 1–3 words.
   Insert layout: the band between the stage and the arch window (y ≈ 948).
2. A cropped face stays clearly visible: the arch window (700 × 760) shows the whole head, eyes to
   chin, with headroom; `layout.insert.face.inner.y` sets the crop — re-check it on new footage.
3. Icons sit outside the head's horizontal range; headings/serif stay in the top band above the hair.

## Sound
Auto cues (`pack.json → sound.auto`): whoosh per flip, bass impact under each embed, pops on logo
cards, sparkle on serif lines, click on icons, notification on the comment CTA. Add a `riser` explicitly
so its peak (file is ~10.03 s) lands on the payoff word: `{ "at": <payoff − 10.03>, "key": "riser" }`.

## Only say what was said
Labels and captions come from the transcript unless the creator opted into research; researched facts
carry `"researched": true, "source": "<url>"`.
