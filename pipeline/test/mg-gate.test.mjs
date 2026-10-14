import { test } from "node:test";
import assert from "node:assert/strict";
import { gateTimes, magentaShare, mgWindows } from "../lib/mg-gate.mjs";

test("mgWindows reads every .mg element's window", () => {
  const html = `<canvas class="mg" id="a" data-mg-scene="probe2d" data-mg-start="1" data-mg-end="6"></canvas>
    <div class="x"></div><svg class="mg wide" data-mg-scene="morph" data-mg-start="7" data-mg-end="9"></svg>`;
  assert.deepEqual(mgWindows(html), [{ scene: "probe2d", start: 1, end: 6 }, { scene: "morph", start: 7, end: 9 }]);
});

test("mgWindows falls back to the enclosing chapter's window", () => {
  const html = `<div class="chapter clip" id="c1" data-start="4" data-duration="3" data-track-index="2"><canvas class="mg" data-mg-scene="quest" data-mg-row='{}'></canvas></div>`;
  assert.deepEqual(mgWindows(html), [{ scene: "quest", start: 4, end: 7 }]);
});

test("gateTimes samples just inside and the middle of each window", () => {
  assert.deepEqual(gateTimes([{ start: 1, end: 6 }, { start: 7, end: 7.2 }]), [1.1, 3.5, 7.05, 7.1]);
});

test("magentaShare counts error-magenta pixels only", () => {
  const buf = Buffer.from([255, 0, 255, 250, 10, 245, 255, 0, 0, 10, 10, 10]);
  assert.equal(magentaShare(buf), 0.5);
});
