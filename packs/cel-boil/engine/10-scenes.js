// cel-boil scenes (window.MG). Built on CEL (engine/00-celcore.js, lifted from mg-styles-15 demos/05-cel-boil,
// MIT). Cel timing: motion on 2s (12 drawings/s), quick actions on 1s, holds on 3s; every drawing re-rolls the boil.
// Panels get their chapter's window: t = seconds since the chapter started; row times are absolute (at − box.start).
(() => {
  const C = window.CEL, P = C.PAL;
  const preload = async (MG) => {
    await C.loadPaper(MG);
    await document.fonts.load('700 120px "Caveat"', 'ABCabc0123456789%$.');
    return {};
  };
  // drawing schedule: on 2s until `hold` s after the key, then on 3s (the film's exposure sheet idea)
  function exposure(t, key) {
    const h = key + 1.4;
    if (t < h) { const id = C.drawingAt(t, 12); return { id, tq: id / 12, hold: false }; }
    const id0 = C.drawingAt(h, 12), k = Math.floor((t - h) * 8 + 1e-6);
    return { id: id0 + 1 + k, tq: h + k / 8, hold: true };
  }
  const local = (at, box, d = 0.4) => (Number.isFinite(at) ? at - box.start : d);
  const clear = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); };
  const scaleTo = (c, box) => { const s = c.canvas.width / box.w; c.setTransform(s, 0, 0, s, 0, 0); return s; };

  // ---------------------------------------------------------------- paper under everything (full frame, whole reel)
  MG.scene('celPaper', {
    preload,
    draw(c, t, row, box) {
      const D = C.drawingAt(t + box.start, 8); // the sheet re-rolls on 3s
      C.paper(c, c.canvas.width, c.canvas.height, C.bv(D, true));
    },
  });

  // ---------------------------------------------------------------- boiling ink frame around the face + poof cuts
  // row: {layouts: [{at, layout}], geometry: {layout: {face: {x, y, w, h}}}}. Absolute time = box.start + t.
  MG.scene('celFrame', {
    preload,
    draw(c, t, row, box) {
      clear(c); scaleTo(c, box);
      const T = t + box.start, L = row.layouts;
      let k = 0; for (let i = 0; i < L.length; i++) if (L[i].at <= T + 1e-6) k = i;
      const cur = L[k], g = row.geometry[cur.layout].face, id = C.drawingAt(T, 12), v = C.bv(id);
      if (row.geometry[cur.layout].frame !== false) {
        const m = 7, x0 = g.x - m, y0 = g.y - m, x1 = g.x + g.w + m, y1 = g.y + g.h + m;
        const sd = 500 + v * 17;
        C.edge(c, [x0, y0], [x1, y0], sd + 1, { w: 10 }); C.edge(c, [x1, y0], [x1, y1], sd + 2, { w: 12 });
        C.edge(c, [x1, y1], [x0, y1], sd + 3, { w: 12 }); C.edge(c, [x0, y1], [x0, y0], sd + 4, { w: 10 });
        // registration pencil line just outside the ink (col-erase red), like a cel's field guide
        const q = 18;
        C.edge(c, [x0 - q, y0 - q], [x1 + q, y0 - q], sd + 5, { w: 3, color: P.pencil, amp: 1.2 });
        C.edge(c, [x1 + q, y1 + q], [x0 - q, y1 + q], sd + 6, { w: 3, color: P.pencil, amp: 1.2 });
      }
      // poof transition: puffs burst out of the new face box's edges for 0.5 s after each layout cut
      const dt = T - cur.at;
      if (k > 0 && dt < 0.5 && row.geometry[cur.layout].frame !== false) {
        const a = Math.floor(dt * 12), grow = [0.5, 1, 1.15, 1, 0.75, 0.45][Math.min(5, a)];
        const spots = [[g.x, g.y], [g.x + g.w, g.y], [g.x, g.y + g.h], [g.x + g.w, g.y + g.h], [g.x + g.w / 2, g.y], [g.x + g.w / 2, g.y + g.h]];
        spots.forEach(([x, y], j) => C.puff(c, x + (C.hs(j, 3) - 0.5) * 40, y + (C.hs(j, 4) - 0.5) * 30, (60 + 30 * C.hs(j, 5)) * grow, 700 + j * 11 + a, { w: 6 }));
      }
    },
  });

  // ---------------------------------------------------------------- shared panel helpers
  function panelGeo(box) { const full = box.h > 1400; return { full, cx: box.w / 2, top: full ? 260 : 120, mid: full ? 720 : 430 }; }
  // pop scale for drawings since the key: anticipation dip, overshoot, settle (on 2s)
  const POP = [0.0, 1.22, 0.94, 1.04, 1.0];
  const pop = (dk) => (dk < 0 ? 0 : POP[Math.min(POP.length - 1, dk)]);

  // ---------------------------------------------------------------- doodle: a keyword as a boiling ink icon
  // row: {icon, text, sub?, at}
  MG.scene('celDoodle', {
    preload,
    draw(c, t, row, box) {
      const key = local(row.at, box, 0.5), ex = exposure(t, key), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = panelGeo(box), R = G.full ? 300 : 230, cy = G.mid - (G.full ? 40 : 30);
      const dk = Math.floor((ex.tq - key) * 12 + 1e-6);
      if (dk >= 0) {
        const reveal = C.clamp((ex.tq - key) / 0.5), s = pop(Math.min(dk, 4)) || 1;
        const bob = ex.hold ? Math.sin(ex.id * 1.7) * 4 : 0;
        C.drawIcon(c, row.icon, G.cx, cy + bob, R * s, v, reveal, C.hs(row.icon?.length || 3, 9) * 100);
        if (dk === 0) C.speedLines(c, G.cx, cy, R * 1.05, R * 1.5, 14, 40 + v, 6);
        // twinkles orbit once the icon has landed
        if (dk >= 4) for (let j = 0; j < 3; j++) { const a = j * 2.1 + ex.id * 0.35; C.twinkle(c, G.cx + Math.cos(a) * R * 1.15, cy + Math.sin(a) * R * 0.95, 22 + 8 * ((ex.id + j) % 2), 60 + ex.id + j, { rot: ex.id * 0.4 }); }
      }
      const kt = key + 0.25, dt = ex.tq - kt;
      if (dt >= 0 && row.text) {
        const size = G.full ? 150 : 120, lines = C.wrapText(row.text, 920, size);
        const s = pop(Math.floor(dt * 12 + 1e-6)) || 1, y0 = cy + R + size * 1.05;
        lines.forEach((ln, i) => C.letter(c, ln, G.cx, y0 + i * size * 0.95, { size, fill: P.yel, v, scale: s, rot: (C.hs(i, 21) - 0.5) * 0.05 }));
        if (row.sub && dt >= 0.3) C.letter(c, row.sub, G.cx, y0 + lines.length * size * 0.95 + 20, { size: G.full ? 80 : 64, ink: P.red, v, rot: -0.02 });
      }
    },
  });

  // ---------------------------------------------------------------- title: boiling hand lettering, word by word
  // row: {text, sub?, at}
  MG.scene('celTitle', {
    preload,
    draw(c, t, row, box) {
      const key = local(row.at, box, 0.4), ex = exposure(t, key), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = panelGeo(box), size = G.full ? 190 : 150;
      const lines = C.wrapText(row.text, 940, size);
      const words = []; lines.forEach((ln, li) => ln.split(' ').forEach((w) => words.push({ w, li })));
      const lh = size * 0.92, y0 = G.mid - ((lines.length - 1) * lh) / 2 + size * 0.25;
      // lay out words per line, centred
      const sp = C.textWidth(' ', size);
      const lineW = lines.map((ln) => C.textWidth(ln, size));
      const xs = []; const cursor = lines.map((_, li) => (box.w - lineW[li]) / 2);
      words.forEach((wd) => { const ww = C.textWidth(wd.w, size); xs.push(cursor[wd.li] + ww / 2); cursor[wd.li] += ww + sp; });
      const dkAll = Math.floor((ex.tq - key) * 12 + 1e-6);
      // full frames: a bank of cel smoke puffs drifts under the title (boiling, on 2s/3s), with twinkles
      if (G.full) {
        const rise = Math.min(1, Math.max(0, (ex.tq - key + 0.3) / 0.6)), drift = ex.tq * 14;
        for (let j = 0; j < 6; j++) {
          const x = 120 + j * 168 + Math.sin(j * 1.7 + drift * 0.02) * 20, y = 1330 - 60 * C.hs(j, 61) - 40 * rise + (j % 2) * 50;
          const r = (90 + 50 * C.hs(j, 62)) * (0.4 + 0.6 * rise) * (1 + 0.04 * Math.sin(ex.id * 1.3 + j));
          C.puff(c, x, y, r, 1500 + j * 17 + v, { w: 7, fill: j % 3 === 1 ? '#f7d9b8' : P.hi });
        }
        if (dkAll >= 0) for (let j = 0; j < 4; j++) { const a = j * 1.6 + ex.id * 0.25; C.twinkle(c, G.cx + Math.cos(a) * 430, 1180 + Math.sin(a) * 30, 18 + 8 * ((ex.id + j) % 2), 1600 + ex.id + j, { rot: ex.id * 0.3 }); }
      }
      // impact: radial speed lines behind on the first two drawings
      if (dkAll >= 0 && dkAll < 2) C.speedLines(c, G.cx, G.mid, 260, 560, 18, 90 + dkAll, 7);
      words.forEach((wd, i) => {
        const dk = dkAll - i * 2;                          // each word lands 2 drawings after the last
        if (dk < 0) return;
        const s = pop(dk) || 1, smear = dk === 0;          // first drawing of each word is a smear (stretched)
        c.save();
        if (smear) { c.translate(xs[i], y0 + wd.li * lh); c.scale(1.6, 0.55); c.translate(-xs[i], -(y0 + wd.li * lh)); }
        C.letter(c, wd.w, xs[i], y0 + wd.li * lh, { size, fill: i % 2 ? P.red : P.yel, v: (v + i) % 4, scale: s, rot: (C.hs(i, 33) - 0.5) * 0.08 });
        c.restore();
      });
      const end = words.length * 2 + 3, du = (ex.tq - key) * 12 - end;
      if (du >= 0) {
        // underline swoosh drawn on over 4 drawings
        const yU = y0 + (lines.length - 1) * lh + size * 0.32, w = Math.max(...lineW) * 0.55;
        const pts = C.spline([[G.cx - w, yU + 6], [G.cx - w * 0.2, yU - 6], [G.cx + w * 0.4, yU + 2], [G.cx + w, yU - 10]], false, 4);
        C.inkStroke(c, C.prefix(pts, C.clamp(du / 4)), { seed: 70 + v, w: 12, t0: 10, t1: 40, min: 0.15, amp: 1.6, dense: true, color: P.red });
        if (row.sub && du >= 3) C.letter(c, row.sub, G.cx, yU + size * 0.75, { size: Math.round(size * 0.48), ink: P.ink, v, rot: -0.015 });
        if (du >= 4) { C.twinkle(c, G.cx - w - 40, y0 - size * 0.6, 26, 80 + ex.id, { rot: ex.id * 0.3 }); C.twinkle(c, G.cx + w + 30, yU - size * 0.9, 20, 81 + ex.id); }
      }
    },
  });

  // ---------------------------------------------------------------- burst: a stat explodes out of a starburst
  // row: {value, label?, at}
  const NSPARK = 18;
  function sparkState(k, u, cx, cy) {
    const a = (k / NSPARK) * Math.PI * 2 + (C.hs(k, 11) - 0.5) * 0.87, v0 = 1300 + 1100 * C.hs(k, 12), drag = 4.2;
    const d = 200 + 60 * C.hs(k, 14) + (v0 / drag) * (1 - Math.exp(-drag * u));
    const sp = v0 * Math.exp(-drag * u);
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.85 + 260 * u * u, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.85 + 520 * u, size: [9, 14, 20][k % 3] * (0.85 + 0.3 * C.hs(k, 13)) };
  }
  MG.scene('celBurst', {
    preload,
    draw(c, t, row, box) {
      const key = local(row.at, box, 0.6), ex = exposure(t, key), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = panelGeo(box), cx = G.cx, cy = G.full ? 640 : 380, u = ex.tq - key, dk = Math.floor(u * 12 + 1e-6);
      if (dk < 0) {
        // anticipation: a little ember jitters and swells on 2s
        const r = 26 + 8 * Math.sin(ex.id * 2.3) + Math.max(0, 1 - (key - ex.tq) / 0.6) * 22;
        C.fillShape(c, C.circlePts(cx, cy, r, 20), P.red, { seed: 200 + ex.id, amp: 3 });
        C.fillShape(c, C.circlePts(cx - r * 0.25, cy - r * 0.3, r * 0.45, 14), P.yel, { seed: 210 + ex.id, amp: 2 });
        C.inkLoop(c, C.circlePts(cx, cy, r + 4, 20), { seed: 220 + ex.id, w: 5, amp: 2.5 });
        return;
      }
      if (dk === 0) { // impact frame: one drawing of ink burst rays on paper
        C.speedLines(c, cx, cy, 40, 900, 28, 300, 18);
        return;
      }
      const R0 = G.full ? 420 : 320, R = R0 * (dk < 5 ? [0, 0.55, 1.12, 0.95, 1.02][dk] : 1) * (ex.hold ? 1 + 0.015 * Math.sin(ex.id * 2.1) : 1);
      if (dk < 9) C.speedLines(c, cx, cy, R * 0.95, R * 1.5, 20, 310 + v, 8);
      C.starburst(c, cx, cy, R, 1400 + v * 5, v * 0.37);
      for (let k = 0; k < NSPARK; k++) { if (u > 0.55) break; const s = sparkState(k, u, cx, cy); C.spark(c, s.x, s.y, s.vx, s.vy, s.size, 600 + k * 3 + v); }
      if (dk >= 2) {
        const val = String(row.value), size = Math.min(G.full ? 240 : 190, 1100 / Math.max(3, val.length));
        const s = dk === 2 ? 1.25 : dk === 3 ? 0.95 : 1;
        C.letter(c, val, cx, cy + size * 0.32, { size, fill: P.hi, outlineW: Math.max(8, size * 0.07), v, scale: s, rot: -0.03 });
      }
      if (row.label && dk >= 9) {                         // after the speed lines clear, below the rays
        const sz = G.full ? 92 : 78, lines = C.wrapText(row.label, 900, sz);
        lines.forEach((ln, i) => C.letter(c, ln, cx, cy + R0 * 1.2 + sz * 0.6 + i * sz * 0.95, { size: sz, ink: P.ink, fill: P.yel, v, rot: (C.hs(i, 5) - 0.5) * 0.04 }));
      }
    },
  });

  // ---------------------------------------------------------------- poof: a cloud transition at `at`
  // row: {at}
  MG.scene('celPoof', {
    preload,
    draw(c, t, row, box) {
      clear(c); scaleTo(c, box);
      const key = local(row.at, box, 0), a = Math.floor((t - key) * 12 + 1e-6);
      if (a < 0 || a > 7) return;
      const G = panelGeo(box), grow = [0.35, 0.8, 1.1, 1.18, 1.05, 0.8, 0.5, 0.25][a];
      for (let j = 0; j < 7; j++) { const ang = j * 0.9 + 0.3, d = j ? 170 * grow : 0;
        C.puff(c, G.cx + Math.cos(ang) * d, G.mid + Math.sin(ang) * d * 0.7, (j ? 120 : 170) * grow, 900 + j * 13 + a, { w: 7 }); }
      if (a < 3) C.speedLines(c, G.cx, G.mid, 260 * grow, 520, 16, 950 + a, 6);
    },
  });
})();
