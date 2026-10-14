# Hands — PLACEHOLDER (no images yet)

The moves kit (`../../05-moves.js` → `PCM.hand`) can attach a real cut-out hand to a piece's motion: a hand pushing
a sticker in (`slide` + `hand: "push"`), pinching and dragging it into place, pointing at it, flicking it away.
No hand images ship yet — the user hasn't decided whether AI-generated hands are OK. Until then `point` and `push`
fall back to the engraved manicule (☞) and every other pose is skipped with a console warning.

## Poses needed
| pose | what it does | grip / tip point |
|---|---|---|
| `open` | hovering, about to place | palm centre |
| `pinch` | thumb + index holding a piece's top edge (pinch-and-drag, as in the reference "BUILDING" collage) | between the finger pads |
| `point` | index finger extended, tapping an element | index fingertip |
| `push` | flat fingers pushing a piece sideways (slide entrances) | fingertips' leading edge |
| `flick` | finger mid-flick, sends a piece off | fingernail |
| `hold-remote` | holding a TV remote, thumb on a button (for "switch on" reveals) | thumb tip |

Ideally two frames per pose (e.g. pinch-open / pinch-closed) so the stop-motion can swap them.

## Format
- PNG with a transparent background, the hand cut out tight, about 900–1400 px on the long side.
- Real photographs (CC0 / licensed) or approved AI images; neutral skin, consistent lighting from top-left.
- Shot pointing left → right (wrist off-frame left, fingers toward the right); the engine mirrors it for moves from the right.
- List each file in `manifest.json`:

```json
{ "poses": {
  "pinch": { "file": "pinch.png", "tip": [0.08, 0.42], "angle": 0 },
  "push":  { "file": "push.png",  "tip": [0.02, 0.55], "angle": 0 }
} }
```
`tip` = the grip point as fractions of the image (x, y); `angle` = degrees to rotate so the hand points left→right.
