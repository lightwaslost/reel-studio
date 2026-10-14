import assert from "node:assert/strict";
import { test } from "node:test";

// motion.js is a classic browser script (window.MOV); in node it attaches to globalThis.
await import("../lib/motion.js");
const MOV = globalThis.MOV;
const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("spring starts at 0, overshoots when under-damped, settles at 1", () => {
  assert.equal(MOV.spring(0), 0);
  const peak = Math.max(...Array.from({ length: 200 }, (_, i) => MOV.spring(i / 200, { zeta: 0.4, omega: 18 })));
  assert.ok(peak > 1.05, `overshoot ${peak}`);
  near(MOV.spring(3, { zeta: 0.4, omega: 18 }), 1);
  near(MOV.spring(2, { zeta: 1, omega: 12 }), 1);
  assert.ok(Math.max(...Array.from({ length: 200 }, (_, i) => MOV.spring(i / 100, { zeta: 1, omega: 12 }))) <= 1);
});

test("eases hit their ends and steps quantise", () => {
  for (const k of ["linear", "sineInOut", "cubicOut", "cubicInOut", "expoOut", "expoIn", "expoInOut"]) {
    near(MOV.ease[k](0), 0);
    near(MOV.ease[k](1), 1);
  }
  assert.ok(MOV.ease.expoOut(0.2) > 0.7 && MOV.ease.sineInOut(0.2) < 0.15, "expoOut snaps, sine eases");
  near(MOV.steps(0.49, 12), 5 / 12);
});

test("iris covers the frame at t1 from any point", () => {
  for (const [cx, cy] of [[0, 0], [540, 960], [1080, 1920], [100, 1700]]) {
    const r = MOV.iris(2, 1, 2, cx, cy, 1080, 1920);
    assert.ok(r.covered);
    for (const [x, y] of [[0, 0], [1080, 0], [0, 1920], [1080, 1920]]) assert.ok(Math.hypot(x - cx, y - cy) <= r.r + 1e-6);
  }
  assert.equal(MOV.iris(0.5, 1, 2, 540, 960).r, 0);
});

test("zoomThrough ends with the target filling the frame, centred", () => {
  const target = { x: 100, y: 300, w: 270, h: 480 };
  const z = MOV.zoomThrough(2, 1, 2, target, { w: 1080, h: 1920 });
  near(z.s, 4);
  const [x0, y0] = MOV.project(z.matrix, target.x, target.y);
  const [x1, y1] = MOV.project(z.matrix, target.x + target.w, target.y + target.h);
  near(x0, 0); near(y0, 0); near(x1, 1080); near(y1, 1920);
  near(MOV.zoomThrough(0, 1, 2, target).s, 1);
});

test("morphRect and hop interpolate between their ends", () => {
  const A = { x: 0, y: 0, w: 100, h: 100 }, B = { x: 500, y: 800, w: 400, h: 300 };
  const m0 = MOV.morphRect(0, 0, 1, A, B), m1 = MOV.morphRect(1, 0, 1, A, B);
  assert.deepEqual([m0.x, m0.w, m1.x, m1.w, m1.h], [0, 100, 500, 400, 300]);
  const mid = MOV.hop(0.5, 0, 1, { x: 0, y: 500 }, { x: 400, y: 500 }, { height: 200 });
  near(mid.y, 300);
});

test("view(): parallax shrinks with depth; the focus plane moves with the camera", () => {
  const cam = { x: 200, y: 0, zoom: 1, rot: 0 };
  const shiftAt = (d) => MOV.project(MOV.view(cam, d), 540, 960)[0] - 540;
  near(shiftAt(0), -200);
  near(shiftAt(1), -100);
  near(shiftAt(3), -50);
  assert.ok(Math.abs(shiftAt(-0.5)) > 200, "near layers move more");
  // Zoom about the frame centre leaves the centre fixed.
  const c = MOV.project(MOV.view({ x: 0, y: 0, zoom: 2 }, 0), 540, 960);
  near(c[0], 540); near(c[1], 960);
});

test("camera keys: log-space zoom, holds outside the keys", () => {
  const keys = [{ t: 0, x: 0, zoom: 1 }, { t: 2, x: 100, zoom: 4, curve: "linear" }];
  near(MOV.camera(1, keys).zoom, 2);
  near(MOV.camera(-1, keys).x, 0);
  near(MOV.camera(5, keys).x, 100);
});

test("operator is zero inside a rest; shake is zero before the hit; everything is deterministic", () => {
  const o = MOV.operator(5, { rests: [{ t0: 4, t1: 6 }] });
  near(o.x, 0); near(o.y, 0);
  assert.ok(Math.abs(MOV.operator(2).x) > 0 || Math.abs(MOV.operator(2).y) > 0);
  assert.deepEqual(MOV.shake(0.9, 1), { x: 0, y: 0, rot: 0 });
  assert.deepEqual(MOV.shake(1.1, 1), MOV.shake(1.1, 1));
  const a = MOV.rng(42), b = MOV.rng(42);
  assert.equal(a(), b());
});
