# Asset library: backgrounds, textures, cut-out objects, hands, figures, shapes, clips

Engine packs (grid-collage and other collage worlds) build their frames from parts: a paper background, a grain
texture, a cut-out object, a hand that points or pinches. Those parts come from `library/assets/`, sourced mostly
from Pinterest and processed into ready-to-use files. Code: `pipeline/lib/library.mjs` (API) and
`pipeline/library.mjs` (CLI). Browse it in the gallery's Library page (`node pipeline/gallery-library.mjs`).
Size on 2026-10-15: ~2,600 assets. Objects make up about half of them; the rest are backgrounds, textures, hands,
figures, shapes and 115 alpha clips.

## Kinds and what processing does
| kind | file | processing |
|---|---|---|
| background | 1080-wide cover crop | none beyond crop |
| texture | overlay image | none |
| object, hand, figure, shape | trimmed RGBA PNG | white/flat backdrops keyed; else rembg (persistent worker, model loads once) |
| clip | VP9 WebM with alpha | green-screen key |

Auto-rejected at import: images that are too small, trademarked characters, drawn (not photographed) figures and
hands (`look` = photo vs drawing), and rembg cut-outs that cover too little or too much of the frame.

## Using it in a storyboard
- Any row or row item can ask for parts: `"lib": {"object": "money bag", "hand": "pose-pinch"}`. `assets.mjs`
  resolves each with `find()`, copies the file into `media/library/` and writes its id to `<node>.libAsset[kind]`.
- A pack can declare reel-wide parts in `pack.json → library` (e.g. a background and a grain texture); they land
  in `sb.libAsset`.
- A miss generates an image unless `noGenerate` applies, which is always before G0 and with `REEL_NO_GENERATE=1`.
  Nothing paid runs before G0.

## Finding the right part (and the known trap)
- `find(kind, query)` scores tags with idf weighting: rare words count more. A result counts as relevant only when
  the head noun (the last word) hits, or at least half the words do. "white toilet" no longer matches a white cap.
- **Trap: ambiguous head nouns.** "toilet paper roll" matched a film roll ("roll"). When the exact object matters,
  look at the candidates (`node pipeline/library.mjs find object "<query>" --n 8` plus `sheet`), then pin the
  winner with a unique tag (`library.mjs tag <id> pick-toiletpaper`) and query that tag. openai-spy used
  `pick-toiletpaper`, `pick-backpack`, `pick-kraft` and `pick-news`.
- Always look at the chosen part in the stills. A wrong object reads as decoration, and graphics must illustrate
  what is said.

## Adding assets
```
node pipeline/library.mjs search object "vintage telephone" --n 30     # Pinterest search → processed assets
node pipeline/library.mjs pin hand <pin-url>                            # one pin you picked
node pipeline/library.mjs board background <board-url> --n 100          # a whole board
node pipeline/library.mjs file object evidence/x.png --licence own      # your own file
node pipeline/library.mjs sheet object --tag phone                      # contact sheet to review
node pipeline/library.mjs reject <id> …                                 # hide bad ones (kept on disk)
```
Pinterest goes through its internal JSON endpoints with curl. Python's SSL certificates are broken on this machine,
so don't fetch with Python. Each asset is one sidecar JSON (`<kind>/<id>.json`), so parallel imports never clobber
each other; `library.mjs index` / `stats` rewrite the `index.json` snapshot.

## Licence: read before publishing
Every Pinterest asset is `licence: "unverified"`: it is a re-upload whose owner is unknown. That is fine for drafts
and review, and `assets.mjs` prints one warning per unverified part. Before a reel is posted, either swap those parts
for licensed ones (`find(..., {licensed: true})`, own files, CC0) or have the creator accept the risk. Say so in
the final report.
