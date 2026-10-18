import assert from "node:assert/strict";
import test from "node:test";
import { captionMetrics, packRects, rotBox, safeViolations } from "../lib/safe-area.mjs";

test("rotBox grows a rotated print", () => {
  const b = rotBox({ x: 100, y: 1016, w: 800, h: 444, rot: -1 });
  assert.ok(b.x < 100 && b.y < 1016 && b.y + b.h > 1460 && b.y + b.h < 1470);
});

test("caption metrics from a .cap rule", () => {
  const m = captionMetrics({ layout: {} }, ".cap { position: absolute; left: 70px; right: 150px; line-height: 1.6; }\n.cap span { font: 400 50px \"Bebas Neue\"; }");
  assert.deepEqual([m.x0, m.x1, m.lineH], [70, 930, 80]);
});

test("safe box: flags edges and caption overlaps, passes a clean layout", () => {
  const css = ".cap { left: 70px; right: 150px; line-height: 1.6; }\n.cap span { font: 400 50px X; }";
  const ok = { layout: { layouts: { split: { zone: { x: 60, y: 220, w: 880, h: 590 }, capTop: 830, face: { x: 100, y: 1016, w: 800, h: 444, rot: -1 } } } } };
  assert.equal(safeViolations(packRects(ok, css)).length, 0);
  const bad = { layout: { layouts: { split: { zone: { x: 60, y: 150, w: 960, h: 830 }, capTop: 900, face: { x: 0, y: 0, w: 1080, h: 1920 } } } } };
  const why = safeViolations(packRects(bad, css)).map((v) => v.why).join(" | ");
  assert.match(why, /top 70px, right 80px/);
  assert.match(why, /caption overlaps the zone/);
  assert.doesNotMatch(why, /face/);   // full-frame footage is background, it may bleed
});
