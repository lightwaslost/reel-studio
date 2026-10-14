// cel-boil doodle icons: hand-ink skeletons in unit space (−1..1, y down), drawn with CEL.inkStroke / inkLoop /
// fillShape so they boil like the film's cel drawings. Original to this pack (MIT).
// Each icon: { fills: [{ pts, color, closed: true }], strokes: [{ pts, closed?, w? }] }; points may carry a 3rd
// value 1 = sharp corner (spline keeps it).
(() => {
  const C = window.CEL, P = C.PAL;
  const ring = (cx, cy, r, n = 16, rx = null) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + (rx ?? r) * Math.cos(a), cy + r * Math.sin(a)]; });
  const box = (x0, y0, x1, y1) => [[x0, y0, 1], [x1, y0, 1], [x1, y1, 1], [x0, y1, 1]];
  const ICONS = {
    chip: {
      fills: [{ pts: box(-0.55, -0.55, 0.55, 0.55), color: P.yel }, { pts: box(-0.28, -0.28, 0.28, 0.28), color: P.red }],
      strokes: [{ pts: box(-0.55, -0.55, 0.55, 0.55), closed: true }, { pts: box(-0.28, -0.28, 0.28, 0.28), closed: true, w: 0.7 },
        ...[-0.32, 0, 0.32].flatMap((v) => [{ pts: [[v, -0.58], [v, -0.85]] }, { pts: [[v, 0.58], [v, 0.85]] }, { pts: [[-0.58, v], [-0.85, v]] }, { pts: [[0.58, v], [0.85, v]] }])],
    },
    globe: {
      fills: [{ pts: ring(0, 0, 0.8, 24), color: P.yel }],
      strokes: [{ pts: ring(0, 0, 0.8, 24), closed: true }, { pts: ring(0, 0, 0.8, 20, 0.36), closed: true, w: 0.7 },
        { pts: [[-0.8, 0], [0.8, 0]], w: 0.7 }, { pts: [[-0.68, -0.42], [0, -0.48], [0.68, -0.42]], w: 0.6 }, { pts: [[-0.68, 0.42], [0, 0.48], [0.68, 0.42]], w: 0.6 }],
    },
    gear: {
      fills: [{ pts: Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.62 : 0.85; return [r * Math.cos(a), r * Math.sin(a), 1]; }), color: P.yel }],
      strokes: [{ pts: Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.62 : 0.85; return [r * Math.cos(a), r * Math.sin(a), 1]; }), closed: true }, { pts: ring(0, 0, 0.26, 12), closed: true }],
    },
    bolt: {
      fills: [{ pts: [[0.1, -0.9, 1], [-0.55, 0.12, 1], [-0.02, 0.12, 1], [-0.18, 0.9, 1], [0.55, -0.15, 1], [0.04, -0.15, 1]], color: P.yel }],
      strokes: [{ pts: [[0.1, -0.9, 1], [-0.55, 0.12, 1], [-0.02, 0.12, 1], [-0.18, 0.9, 1], [0.55, -0.15, 1], [0.04, -0.15, 1]], closed: true }],
    },
    factory: {
      fills: [{ pts: [[-0.85, 0.75, 1], [-0.85, -0.1, 1], [-0.4, 0.2, 1], [-0.4, -0.1, 1], [0.05, 0.2, 1], [0.05, -0.1, 1], [0.5, 0.2, 1], [0.5, -0.75, 1], [0.78, -0.75, 1], [0.78, 0.75, 1]], color: P.red }],
      strokes: [{ pts: [[-0.85, 0.75, 1], [-0.85, -0.1, 1], [-0.4, 0.2, 1], [-0.4, -0.1, 1], [0.05, 0.2, 1], [0.05, -0.1, 1], [0.5, 0.2, 1], [0.5, -0.75, 1], [0.78, -0.75, 1], [0.78, 0.75, 1]], closed: true },
        { pts: box(-0.6, 0.38, -0.36, 0.58), closed: true, w: 0.6 }, { pts: box(-0.12, 0.38, 0.12, 0.58), closed: true, w: 0.6 }],
    },
    flag: {
      fills: [{ pts: [[-0.45, -0.8, 1], [0.7, -0.62], [0.25, -0.38], [0.72, -0.12, 1], [-0.45, -0.12, 1]], color: P.red }],
      strokes: [{ pts: [[-0.5, -0.85], [-0.5, 0.9]] }, { pts: [[-0.45, -0.8, 1], [0.7, -0.62], [0.25, -0.38], [0.72, -0.12, 1], [-0.45, -0.12, 1]], closed: true, w: 0.8 }],
    },
    check: { fills: [{ pts: ring(0, 0, 0.82, 20), color: P.yel }], strokes: [{ pts: ring(0, 0, 0.82, 20), closed: true }, { pts: [[-0.42, 0.02], [-0.1, 0.36, 1], [0.48, -0.36]], w: 1.4 }] },
    magnifier: { fills: [{ pts: ring(-0.18, -0.18, 0.52, 18), color: P.hi }], strokes: [{ pts: ring(-0.18, -0.18, 0.52, 18), closed: true }, { pts: [[0.2, 0.2], [0.78, 0.78]], w: 1.6 }] },
    warning: {
      fills: [{ pts: [[0, -0.85, 1], [0.88, 0.72, 1], [-0.88, 0.72, 1]], color: P.yel }],
      strokes: [{ pts: [[0, -0.85, 1], [0.88, 0.72, 1], [-0.88, 0.72, 1]], closed: true }, { pts: [[0, -0.32], [0, 0.22]], w: 1.3 }, { pts: [[0, 0.42], [0, 0.48]], w: 1.6 }],
    },
    coin: { fills: [{ pts: ring(0, 0, 0.8, 22), color: P.yel }], strokes: [{ pts: ring(0, 0, 0.8, 22), closed: true }, { pts: ring(0, 0, 0.6, 18), closed: true, w: 0.6 },
      { pts: [[0.22, -0.3], [-0.05, -0.36], [-0.22, -0.22], [-0.12, -0.04], [0.14, 0.06], [0.22, 0.24], [0.04, 0.38], [-0.24, 0.32]], w: 0.9 }, { pts: [[0, -0.5], [0, 0.5]], w: 0.7 }] },
    arrow: { fills: [{ pts: [[-0.85, 0.18, 1], [0.2, 0.18, 1], [0.2, 0.5, 1], [0.85, 0, 1], [0.2, -0.5, 1], [0.2, -0.18, 1], [-0.85, -0.18, 1]], color: P.red }],
      strokes: [{ pts: [[-0.85, 0.18, 1], [0.2, 0.18, 1], [0.2, 0.5, 1], [0.85, 0, 1], [0.2, -0.5, 1], [0.2, -0.18, 1], [-0.85, -0.18, 1]], closed: true }] },
    star: { fills: [{ pts: C.starPts(5, 0.88, 0.38, 3, -Math.PI / 2, 0.05), color: P.yel }], strokes: [{ pts: C.starPts(5, 0.88, 0.38, 3, -Math.PI / 2, 0.05), closed: true }] },
    box: {
      fills: [{ pts: [[-0.75, -0.25, 1], [0, -0.6, 1], [0.75, -0.25, 1], [0.75, 0.55, 1], [0, 0.9, 1], [-0.75, 0.55, 1]], color: P.yel }],
      strokes: [{ pts: [[-0.75, -0.25, 1], [0, -0.6, 1], [0.75, -0.25, 1], [0.75, 0.55, 1], [0, 0.9, 1], [-0.75, 0.55, 1]], closed: true }, { pts: [[-0.75, -0.25, 1], [0, 0.1, 1], [0.75, -0.25]], w: 0.8 }, { pts: [[0, 0.1], [0, 0.9]], w: 0.8 }],
    },
    eye: { fills: [{ pts: [[-0.9, 0, 1], [0, -0.55], [0.9, 0, 1], [0, 0.55]], color: P.hi }, { pts: ring(0, 0, 0.3, 14), color: P.red }],
      strokes: [{ pts: [[-0.9, 0, 1], [0, -0.55], [0.9, 0, 1], [0, 0.55]], closed: true }, { pts: ring(0, 0, 0.3, 14), closed: true, w: 0.7 }] },
    pen: { fills: [{ pts: [[0.55, -0.85, 1], [0.85, -0.55, 1], [-0.45, 0.75, 1], [-0.85, 0.85, 1], [-0.75, 0.45, 1]], color: P.yel }],
      strokes: [{ pts: [[0.55, -0.85, 1], [0.85, -0.55, 1], [-0.45, 0.75, 1], [-0.85, 0.85, 1], [-0.75, 0.45, 1]], closed: true }, { pts: [[0.35, -0.65], [0.65, -0.35]], w: 0.7 }] },
    cloud: { fills: [{ pts: [...ring(-0.35, 0.1, 0.38, 10).slice(3, 9), ...ring(0.1, -0.2, 0.45, 12).slice(6, 12), ...ring(0.5, 0.15, 0.33, 10).slice(8, 10), ...ring(0.5, 0.15, 0.33, 10).slice(0, 3)], color: P.hi }],
      strokes: [{ pts: [...ring(-0.35, 0.1, 0.38, 10).slice(3, 9), ...ring(0.1, -0.2, 0.45, 12).slice(6, 12), ...ring(0.5, 0.15, 0.33, 10).slice(8, 10), ...ring(0.5, 0.15, 0.33, 10).slice(0, 3)], closed: true }] },
  };
  // Draw icon `name` centred at (x, y), radius R, drawing variant v; `reveal` 0..1 draws the strokes on in order.
  function drawIcon(c, name, x, y, R, v, reveal = 1, seed = 0) {
    const ic = ICONS[name] || ICONS.star, map = (pts) => pts.map(([px, py, k]) => [x + px * R, y + py * R, k]);
    const sd = 3000 + seed * 97 + v * 31, w = Math.max(4, R * 0.075);
    if (reveal >= 0.35) ic.fills.forEach((f, k) => C.fillShape(c, C.resample(C.spline(map(f.pts), true, 4), 4, true), f.color, { seed: sd + k * 5, amp: 1.8, dx: C.REG.dx, dy: C.REG.dy }));
    const n = ic.strokes.length;
    ic.strokes.forEach((s, k) => {
      const u = C.clamp(reveal * n - k);
      if (u <= 0) return;
      if (s.closed && u >= 1) C.inkLoop(c, C.resample(C.spline(map(s.pts), true, 4), 4, true), { seed: sd + 50 + k, w: w * (s.w ?? 1), amp: 1.8, t0: 8, t1: 16 });
      else { let pts = C.spline(map(s.closed ? [...s.pts, s.pts[0]] : s.pts), false, 4); pts = C.prefix(pts, u); if (pts.length > 1) C.inkStroke(c, pts, { seed: sd + 50 + k, w: w * (s.w ?? 1), amp: 1.8, dense: true, t0: 8, t1: 12 }); }
    });
  }
  window.CEL.ICONS = ICONS;
  window.CEL.drawIcon = drawIcon;
})();
