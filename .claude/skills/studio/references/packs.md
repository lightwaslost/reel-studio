# Style packs: the catalogue for picking directions (G0) and styles

Each pack lives in `packs/<name>/`, with its storyboard grammar in `STORYBOARD.md`. The gallery shows every one
in motion: https://reelstudio-gallery.vercel.app. "Engine" packs draw their own world (stop-motion, maps, carries)
and give the strongest G0 stills. The others are layout packs: face plus graphics zones.

| pack | look, in one line | best for | face |
|---|---|---|---|
| infographic-build | face on top, an infographic builds word by word below | lists, chains, explainers; the default | yes |
| archive-doc (engine) | premium documentary on film paper: inked logo cards, an old atlas, gilded hero frames | business, history, geopolitics, anything that should feel credible | yes |
| grid-collage (engine) | collage stop-motion on graph paper: one real object per idea, a hand does the verb | stories with physical objects; set pieces (evidence board, chat, CCTV, price tag) | yes |
| paper-collage (engine) | cut-and-paste magazine collage: sticker logos, red-paper countries, ransom-note headlines | playful news, countries, brands | yes |
| pixel-quest (engine) | 8-bit game world: pixel cards, a pixel world map, LEVEL UP numbers | tech, gaming, younger audience; the "wild" pick | yes |
| cyber-hud (engine) | sci-fi HUD: logos in target brackets, a tactical map, red alerts | security, AI, defence, risk | yes |
| cel-boil (engine) | hand-drawn boiling ink: ink cards, a traced map, wobbling frames | warm or creative topics | yes |
| shape-morph (engine) | one shape becomes everything named, with keynote-smooth morphs | clean product or company explainers | yes |
| sticker-explainer (engine) | explainer board of die-cut stickers linked by dashed arrows | how-it-works, chains of cause | yes |
| editorial-broll | B-roll first: footage fills the screen, red tags, serif headlines | footage-rich topics, news | yes |
| split-broll | footage and logos on top, you underneath; punch-ins, giant stats | fast stat-heavy reels | yes |
| sketch-split | hand-drawn paper infographic on top, one serif word of caption | calm explainers | yes |
| product-dark | dark product look: two-tone headlines, icon tiles, UI cards | software, apps, launches | yes |
| cinematic-trend | big titles slide behind your head, glassy icons | trend or lifestyle talking heads | yes |
| vlog-series | a daily vlog episode: series card, hard cuts, stat cards, a mascot gag | personal series | yes |
| pixel-diorama | no face: a voxel room acts out the script | faceless; cosy explainers | no |

Picking three for G0:
- **safe** = `creators/<h>/brand.json → defaultPack`, unless it clearly doesn't fit;
- **bold** = an engine pack that matches the topic's world;
- **wild** = a surprise from a different family.

Notes from G0 runs, true for that topic only (chips supply chain, 2026-10-15):
- archive-doc and paper-collage gave the strongest stills.
- infographic-build was weakest at G0 (small graphics, an empty lower half); give it one dense row per chapter.
- Open pack bugs that showed in stills are listed at the end of `pack-authoring.md`.
