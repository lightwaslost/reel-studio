# Storyboarding for `editorial-broll`

The look: B-roll carries the story. Footage fills the screen for 45–70 % of the runtime, the speaker appears in
short bursts, explanations move onto cream paper. Captions are tiny mono pills. See `REFERENCE.md`.

## Chapters and layouts
Chapters tile the timeline (`ch[n].end === ch[n+1].start`). Each declares `layout`:

| layout | what shows | use for | caption band |
|---|---|---|---|
| `split` | B-roll panel on top (0–860), speaker framed low | the hook / first claim, product reveals | y≈893, in the gap above the head |
| `face` | speaker full frame | 2–4 s bursts between B-roll runs, the CTA | y≈1372 on the chest |
| `cover` | full-bleed B-roll + serif headline + red tags | anything with a place, object or scene | y≈1372 |
| `paper` | cream paper; rows stack, centred in y 150–1320 | definitions, comparisons, lists, quotes, maps | y≈1372 |

Rhythm: open `split` (≤ 9 s), alternate `cover` and `paper`, drop in a `face` beat every ~20–30 s.
Chapters 2.5–8 s. A `cover` chapter holds exactly one `image` row.

## Components
| type | layout | props |
|---|---|---|
| `image` | cover / split | `query` (stock search) \| `file`; `variant: "broll" \| "split"`; `kb: in\|out\|left\|right`; `fit: frame\|cover` (frame for landscape stills); `aspect` ("16:9", "4:3", "3:2"); `title`, `titleAt`; `tags[{text, at}]`; split: `lines[{text, at}]` |
| `paperTitle` | paper | `text`, `sub?`, `at` |
| `highlight` | paper | `text`, `label?`, `at`, `marks[{phrase, at}]` — phrase must appear verbatim in `text` |
| `checklist` | paper | `title?`, `at`, `items[{text, state: yes\|no, at}]` |
| `logos` | paper | `items[{name, caption?, at, wikidata?, domain?, id?}]`, `columns?` |
| `map` | paper | `countries[{name, at, label?}]`, `height` (≤ 420 with two other rows) |
| `chain` | paper | `items[{label, at, id?}]` (≤ 6; soft-hyphenate long labels) |
| `stamp` | paper | `text`, `at` |
| `tags` | face | `items[{text, at}]` — sits high, beside the head, never on it |
| `cta` | face | `keyword`, `sub?`, `at`, `typeAt?` — sits low (y≈1500), under the caption pill |

Actions: `{type: "dim" | "strike" | "break", target, at}`.

## Height budget (paper, 1170 px)
paperTitle ≈ 190 · highlight ≈ 60 px per line + 70 · logos ≈ 300 per row · checklist ≈ 150 + 90 per item ·
map = height · chain ≈ 170 · stamp ≈ 130 · gap 34. Max 4 rows.

## Rules (hard)
1. Captions never on the face or any other element: the band moves per layout; never place rows in it.
2. A cropped face stays fully visible (split frames the head at y≈1015–1480; nothing goes over it).
3. Only facts the speaker said; captions on cards appear no earlier than the word.
4. Real products are never faked: stock stills must show the generic thing ("semiconductor factory"), not a
   claimed specific product, unless the stock result really is that product.
5. Stock stills often carry ID strips or letterboxing — check them; crop letterboxing out of the project copy.
