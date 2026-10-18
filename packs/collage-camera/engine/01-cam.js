// collage-camera: the camera over one big table (window.GCAM). compose.mjs plans it (camplan.mjs → window.REEL.cam):
// every graphics chapter owns a CELL of world space; `segs` are the camera's holds and moves, `bigs` the moments a
// clip fills the frame, `kicks` the hits that shake it. This file evaluates the plan on the pack's 12 fps step (the
// camera moves in drawings, like everything else) and puts every engine scene under it:
//   - MG.scene is wrapped: before a scene draws, GCAM.cur holds the world → screen matrix for its canvas (the
//     canvas's data-cell offset composed with the camera) and the zone/layout of the chapter it belongs to;
//     each file's clear() calls GCAM.clear(c), so scenes keep drawing in their own zone coordinates.
//   - canvases whose cell is out of shot are skipped (hidden), so a reel-long table costs what one screen does.
//   - HUD scenes (overlay, carries) draw in screen space.
// Pure functions of t (seek-safe); the operator float is MOV.operator (zero inside rests).
(() => {
  const W = 1080, H = 1920, CX = W / 2, CY = H / 2;
  const R = () => window.REEL;
  const MOV = () => window.MOV;
  const HUD = new Set(['gcOverlay', 'gcCarry']);
  const q = (t) => Math.floor(t * 12 + 1e-4) / 12;
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const plan = () => R()?.cam || null;

  // ---- camera state at reel time t (quantised to the drawing)
  const memo = new Map();
  function state(t) {
    const P = plan(); if (!P) return { cx: CX, cy: CY, z: 1, r: 0 };
    const tq = q(t), key = tq.toFixed(4);
    if (memo.has(key)) return memo.get(key);
    const M = MOV(), segs = P.segs;
    let s = segs[0];
    for (const x of segs) if (x.t0 <= tq + 1e-6) s = x;
    const k0 = s.t1 > s.t0 ? clamp((tq - s.t0) / (s.t1 - s.t0)) : 1;
    const k = (M.ease[s.curve] || M.ease.linear)(k0);
    let st;
    if (s.dive) {                                             // zoom-through: the target's centre travels to the frame centre in step with the zoom
      const A = s.A, B = s.B, zA = A.z, zB = B.z;
      const z = Math.exp(lerp(Math.log(zA), Math.log(zB), k));
      const tx = B.cx, ty = B.cy;                              // target centre (world)
      const sx0 = CX + zA * (tx - A.cx), sy0 = CY + zA * (ty - A.cy);
      const pk = (z / zA - 1) / (zB / zA - 1 || 1);
      const sx = lerp(sx0, CX, pk), sy = lerp(sy0, CY, pk);
      st = { cx: tx - (sx - CX) / z, cy: ty - (sy - CY) / z, z, r: 0 };
    } else {
      let lz = lerp(Math.log(s.A.z), Math.log(s.B.z), k);
      if (s.zmid) lz += Math.log(s.zmid / Math.min(s.A.z, s.B.z)) * Math.sin(Math.PI * k);
      st = { cx: lerp(s.A.cx, s.B.cx, k), cy: lerp(s.A.cy, s.B.cy, k), z: Math.exp(lz), r: lerp(s.A.r || 0, s.B.r || 0, k) + (s.rk || 0) * Math.sin(Math.PI * k) };
    }
    // footage fills the frame for its key second (clip rows with `big`)
    for (const b of P.bigs || []) {
      if (tq < b.t0 || tq >= b.t1) continue;
      const u = tq < b.tin ? M.ease.expoOut(clamp((tq - b.t0) / (b.tin - b.t0))) : tq < b.tout ? 1 : 1 - M.ease.cubicInOut(clamp((tq - b.tout) / (b.t1 - b.tout)));
      st = { cx: lerp(st.cx, b.B.cx, u), cy: lerp(st.cy, b.B.cy, u), z: Math.exp(lerp(Math.log(st.z), Math.log(b.B.z), u)), r: st.r * (1 - u) };
    }
    // the operator's hand (a few px, still inside rests and while footage is big), and hits that kick the camera
    const rests = (P.rests || []).map(([t0, t1]) => ({ t0, t1 })).concat((P.bigs || []).map((b) => ({ t0: b.t0, t1: b.t1 })));
    const op = M.operator(tq, { amp: 4, rot: 0.18, seed: 11, rests });
    let kx = 0, ky = 0, kr = 0;
    for (const kk of P.kicks || []) { if (tq < kk.at || tq > kk.at + 0.6) continue; const sh = M.shake(tq, kk.at, { amp: kk.amp, decay: 8, freq: 9, seed: Math.round(kk.at * 10) }); kx += sh.x; ky += sh.y; kr += sh.rot; }
    st = { cx: st.cx - (op.x + kx) / st.z, cy: st.cy - (op.y + ky) / st.z, z: st.z, r: st.r + op.rot + kr };
    memo.set(key, st);
    return st;
  }
  // world → screen matrix [a, b, c, d, e, f] for a layer offset by (ox, oy) (a cell's origin)
  function matrix(t, ox = 0, oy = 0) {
    const s = state(t), rr = (s.r || 0) * Math.PI / 180, a = s.z * Math.cos(rr), b = s.z * Math.sin(rr), c = -b, d = a;
    const e = CX - (a * s.cx + c * s.cy), f = CY - (b * s.cx + d * s.cy);
    return [a, b, c, d, e + a * ox + c * oy, f + b * ox + d * oy];
  }
  const project = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
  const cell = (i) => (plan()?.cells || [])[i] || { x: 0, y: 0 };
  // the cell of the chapter on screen at t (for the face print lying on the table)
  function cellAt(t) {
    const cc = plan()?.chapterCells || []; let best = null;
    for (const x of cc) if (x.start <= t + 1e-6) best = x;
    return best ? best.cell : 0;
  }
  // is any of the cell (with a margin for pieces that overhang it) in shot?
  function inShot(t, i, pad = 160) {
    const c = cell(i), M = matrix(t, c.x, c.y);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of [[-pad, -pad], [W + pad, -pad], [-pad, H + pad], [W + pad, H + pad]]) { const [sx, sy] = project(M, x, y); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    return x1 > 0 && x0 < W && y1 > 0 && y0 < H;
  }
  // the visible world rect (for the table paper)
  function viewRect(t) {
    const M = matrix(t), det = M[0] * M[3] - M[1] * M[2];
    const inv = (x, y) => { const X = x - M[4], Y = y - M[5]; return [(M[3] * X - M[2] * Y) / det, (-M[1] * X + M[0] * Y) / det]; };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) { const [wx, wy] = inv(x, y); x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); y0 = Math.min(y0, wy); y1 = Math.max(y1, wy); }
    return { x0, y0, x1, y1 };
  }
  // every file's clear(): wipe the canvas, then draw through the camera (identity when no camera is set)
  function clear(c) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    const sx = c.canvas.width / W, sy = c.canvas.height / H, M = GCAM.cur?.M || [1, 0, 0, 1, 0, 0];
    c.setTransform(sx * M[0], sy * M[1], sx * M[2], sy * M[3], sx * M[4], sy * M[5]);
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetX = 0; c.shadowOffsetY = 0;
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none';
  }

  const GCAM = window.GCAM = { cur: null, state, matrix, project, cell, cellAt, inShot, viewRect, clear, q, on: () => !!plan() };

  // ---- put every (non-HUD) scene under the camera
  const scene0 = MG.scene;
  MG.scene = function (name, def) {
    if (HUD.has(name) || !def.draw) return scene0.call(MG, name, def);
    const draw = def.draw;
    return scene0.call(MG, name, {
      ...def,
      draw(target, t, row, box, st, est) {
        const el = target.canvas, abs = t + box.start;
        if (!plan()) { GCAM.cur = null; return draw.call(this, target, t, row, box, st, est); }
        const ci = el.dataset.cell !== undefined ? +el.dataset.cell : null;
        if (ci != null && !inShot(abs, ci)) { clear(target); el.style.visibility = 'hidden'; return; }
        const c = ci != null ? cell(ci) : { x: 0, y: 0 };
        const lay = el.dataset.lay || null, g = lay ? R().geometry[lay] : null;
        GCAM.cur = { M: matrix(abs, c.x, c.y), cell: ci, layout: lay, zone: g?.zone || null, chEnd: el.dataset.chEnd !== undefined ? +el.dataset.chEnd : null, t: abs };
        // scenes keep timing from their chapter's start even when the cell is laid earlier (before the camera arrives)
        if (el.dataset.chStart !== undefined) { const cs = +el.dataset.chStart; if (cs !== box.start) { box = { ...box, start: cs }; t = abs - cs; } }
        try { return draw.call(this, target, t, row, box, st, est); } finally { GCAM.cur = null; }
      },
    });
  };
})();
