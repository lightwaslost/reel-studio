// cel-boil engine core → window.CEL. Lifted from mg-styles-15 demos/05-cel-boil/js/engine.js (whole file) and the
// cel-FX helpers of js/scene.js (edge, starPts, twinkle, spark, puff/cloud, starburst, speed lines) @49052d80
// (MIT, © Vincentwei1021). Changes for reels: classic script (no ES modules); the npm simplex-noise import is
// replaced by an inline 3D simplex (Gustavson's public-domain algorithm) seeded the same way; offscreen layers are
// sized per canvas; hand lettering comes from a webfont rendered once and displaced by noise ("turbulent displace"
// boil, 4 drawings cached per string) instead of opentype outlines; the paper is built from a CC0 tooth plate.
(() => {
  const PAL = { ink: '#1c1613', red: '#e5402b', yel: '#ffc425', cream: '#f4e9d0', hi: '#fff6e2', pencil: '#d9573f' };
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // ---------------------------------------------------------------- 3D simplex noise (Gustavson, public domain)
  function createNoise3D(random) {
    const G3 = 1 / 6, F3 = 1 / 3;
    const grad = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
    const p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const r = Math.floor(random() * (i + 1)); const t = p[i]; p[i] = p[r]; p[r] = t; }
    const perm = new Uint8Array(512), pm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm[i] = perm[i] % 12; }
    return (x, y, z) => {
      const s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
      const t = (i + j + k) * G3, x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
      let i1, j1, k1, i2, j2, k2;
      if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
      else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
      const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3, x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3, x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
      const ii = i & 255, jj = j & 255, kk = k & 255;
      const c = (tt, g, a, b, d) => (tt < 0 ? 0 : (tt *= tt, tt * tt * (grad[g][0] * a + grad[g][1] * b + grad[g][2] * d)));
      const n0 = c(0.6 - x0 * x0 - y0 * y0 - z0 * z0, pm[ii + perm[jj + perm[kk]]], x0, y0, z0);
      const n1 = c(0.6 - x1 * x1 - y1 * y1 - z1 * z1, pm[ii + i1 + perm[jj + j1 + perm[kk + k1]]], x1, y1, z1);
      const n2 = c(0.6 - x2 * x2 - y2 * y2 - z2 * z2, pm[ii + i2 + perm[jj + j2 + perm[kk + k2]]], x2, y2, z2);
      const n3 = c(0.6 - x3 * x3 - y3 * y3 - z3 * z3, pm[ii + 1 + perm[jj + 1 + perm[kk + 1]]], x3, y3, z3);
      return 32 * (n0 + n1 + n2 + n3);
    };
  }
  const N3 = createNoise3D(mulberry32(0x5eed1e));
  const GLOBAL = { ink: 1, amp: 1 };
  function hs(...a) {
    let h = 2166136261 >>> 0;
    for (const v of a) { h = Math.imul(h ^ ((Math.round(v * 997) | 0) >>> 0), 16777619) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15; }
    return (h >>> 0) / 4294967296;
  }
  const hr = (a, b, ...s) => a + (b - a) * hs(...s);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inv = (a, b, x) => clamp((x - a) / (b - a));
  const sstep = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
  const E = {
    lin: (t) => t, in2: (t) => t * t, out2: (t) => 1 - (1 - t) * (1 - t), in3: (t) => t * t * t, out3: (t) => 1 - Math.pow(1 - t, 3),
    out4: (t) => 1 - Math.pow(1 - t, 4), io2: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    io3: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outBack: (t, s = 1.9) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
    inBack: (t, s = 1.7) => (s + 1) * t * t * t - s * t * t,
    outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3.2)) + 1),
  };
  function K(t, keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1, e] = keys[i];
      if (t <= t1) { const [t0, v0] = keys[i - 1]; const u = (t - t0) / Math.max(1e-9, t1 - t0); const f = typeof e === 'function' ? e : E[e || 'io2']; return v0 + (v1 - v0) * f(u); }
    }
    return keys[keys.length - 1][1];
  }
  // ---------------------------------------------------------------- geometry
  function crp(p0, p1, p2, p3, t) {
    const d = (p, q) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])) + 1e-4;
    const t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const tt = t1 + (t2 - t1) * t;
    const L = (a, b, ta, tb) => { const w = (tt - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]; };
    const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
    const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
    return L(B1, B2, t1, t2);
  }
  function spline(P, closed = false, step = 5) {
    const n = P.length, out = [];
    if (n < 2) return P.map((p) => [p[0], p[1]]);
    const segN = closed ? n : n - 1;
    for (let i = 0; i < segN; i++) {
      const p1 = P[i], p2 = P[(i + 1) % n];
      let p0 = closed ? P[(i - 1 + n) % n] : (i - 1 < 0 ? p1 : P[i - 1]);
      let p3 = closed ? P[(i + 2) % n] : (i + 2 >= n ? p2 : P[i + 2]);
      if (p1[2]) p0 = p1; if (p2[2]) p3 = p2;
      const dd = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      const m = Math.max(1, Math.ceil(dd / step));
      for (let k = 0; k < m; k++) out.push(crp(p0, p1, p2, p3, k / m));
    }
    if (!closed) out.push([P[n - 1][0], P[n - 1][1]]);
    return out;
  }
  function arclen(pts, closed = false) {
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    if (closed && pts.length > 1) L.push(L[L.length - 1] + Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]));
    return L;
  }
  function resample(pts, step = 3.5, closed = false) {
    const src = closed ? [...pts, pts[0]] : pts;
    const L = arclen(src), tot = L[L.length - 1];
    if (tot < 1e-6) return [src[0].slice(0, 2)];
    const n = Math.max(2, Math.round(tot / step)), out = [];
    let j = 1; const N = closed ? n : n + 1;
    for (let i = 0; i < N; i++) {
      const s = (tot * i) / n;
      while (j < L.length - 1 && L[j] < s) j++;
      const a = src[j - 1], b = src[j], u = (s - L[j - 1]) / Math.max(1e-9, L[j] - L[j - 1]);
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    }
    return out;
  }
  function prefix(pts, frac) {
    if (frac >= 1) return pts;
    const L = arclen(pts), tot = L[L.length - 1], s = tot * Math.max(0, frac), out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      if (L[i] <= s) { out.push(pts[i]); continue; }
      const u = (s - L[i - 1]) / Math.max(1e-9, L[i] - L[i - 1]);
      out.push([lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)]); break;
    }
    return out;
  }
  function xf(P, o) {
    const { x = 0, y = 0, r = 0, sx = 1, sy = 1, kx = 0 } = o, c = Math.cos(r), s = Math.sin(r);
    return P.map((p) => { let px = p[0] * sx, py = p[1] * sy; px += kx * -py; return [x + px * c - py * s, y + px * s + py * c, p[2]]; });
  }
  function circlePts(cx, cy, r, n = 0, rx = null) {
    n = n || Math.max(10, Math.round((2 * Math.PI * r) / 5));
    const out = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push([cx + (rx ?? r) * Math.cos(a), cy + r * Math.sin(a)]); }
    return out;
  }
  // ---------------------------------------------------------------- boil + brush
  function boil(pts, seed, amp = 2.4, scale = 70) {
    amp *= GLOBAL.amp;
    if (!amp) return pts.map((p) => [p[0], p[1]]);
    const z = seed * 2.371 + 0.5;
    return pts.map(([x, y]) => [x + amp * N3(x / scale, y / scale, z), y + amp * N3(x / scale + 41.3, y / scale - 17.9, z)]);
  }
  function outline(pts, wfn, caps = true) {
    const n = pts.length; if (n < 2) return [];
    const L = arclen(pts), tot = L[n - 1] || 1, Lp = [], Rp = [];
    let w0 = 0, wN = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const w = Math.max(0, wfn(L[i] / tot, L[i], i, tx, ty)) / 2;
      if (i === 0) w0 = w; if (i === n - 1) wN = w;
      Lp.push([pts[i][0] - ty * w, pts[i][1] + tx * w]); Rp.push([pts[i][0] + ty * w, pts[i][1] - tx * w]);
    }
    const poly = [...Lp];
    const cap = (c, a0, w, into) => { if (w < 0.6 || !caps) return; for (let k = 1; k < 8; k++) { const a = a0 - (Math.PI * k) / 8; into.push([c[0] + Math.cos(a) * w, c[1] + Math.sin(a) * w]); } };
    { const a = pts[n - 2], b = pts[n - 1]; cap(b, Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, wN, poly); }
    for (let i = n - 1; i >= 0; i--) poly.push(Rp[i]);
    { const a = pts[0], b = pts[1]; cap(a, Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2, w0, poly); }
    return poly;
  }
  function polyPath(ctx, poly, close = true) { if (!poly.length) return; ctx.moveTo(poly[0][0], poly[0][1]); for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]); if (close) ctx.closePath(); }
  function fillPoly(ctx, poly, color, rule = 'nonzero') { ctx.beginPath(); polyPath(ctx, poly); ctx.fillStyle = color; ctx.fill(rule); }
  function inkW(o) {
    const { w = 6, seed = 1, t0 = 14, t1 = 26, jit = 0.35, min = 0.25, heavy = 0.35, lx = 0.55, ly = 0.83, tot = null, taper = true } = o;
    return (u, s, i, tx, ty) => {
      let k = 1 + jit * N3(s / 60, seed * 1.37, 3.1);
      const nx = ty, ny = -tx; k *= 1 + heavy * Math.max(0, nx * lx + ny * ly);
      if (taper && tot) { const a = sstep(0, t0, s), b = sstep(0, t1, tot - s); k *= min + (1 - min) * Math.min(a, b); }
      return w * k * GLOBAL.ink;
    };
  }
  function inkStroke(ctx, P, o = {}) {
    const { seed = 1, amp = 2.2, scale = 70, step = 5, color = PAL.ink, dense = false } = o;
    let pts = dense ? P : spline(P, false, step);
    pts = resample(pts, 3.2); pts = boil(pts, seed, amp, scale);
    const tot = arclen(pts).at(-1), wf = o.wfn ? o.wfn(tot) : inkW({ ...o, tot });
    fillPoly(ctx, outline(pts, wf, o.caps ?? true), color);
    return pts;
  }
  function inkLoop(ctx, dense, o = {}) {
    const { seed = 1, amp = 2.2, scale = 70, color = PAL.ink, splits = 1, overlap = 0.05, overshoot = 2.5 } = o;
    const pts = boil(resample(dense, 3.2, true), seed, amp, scale), n = pts.length;
    if (n < 6) return;
    let A = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
    const sgn = A > 0 ? 1 : -1, s0 = Math.floor(hs(seed, 7) * n), cuts = [];
    for (let k = 0; k < splits; k++) cuts.push(Math.floor(s0 + (n * k) / splits + (hs(seed, 9, k) - 0.5) * n * 0.15));
    for (let k = 0; k < splits; k++) {
      const a = cuts[k], b = k + 1 < splits ? cuts[k + 1] : cuts[0] + n, ext = Math.max(2, Math.floor(n * overlap)), seg = [];
      for (let j = a; j <= b + ext; j++) {
        const p = pts[((j % n) + n) % n];
        if (j > b) { const q = pts[(((j + 1) % n) + n) % n], r0 = pts[(((j - 1) % n) + n) % n]; let tx = q[0] - r0[0], ty = q[1] - r0[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl; const off = ((j - b) / ext) * overshoot * sgn; seg.push([p[0] - ty * off, p[1] + tx * off]); }
        else seg.push(p);
      }
      const tot = arclen(seg).at(-1), wf = inkW({ ...o, seed: seed + k * 13, tot, t0: o.t0 ?? 10, t1: o.t1 ?? 22 });
      const wf2 = sgn > 0 ? wf : (u, s, i, tx, ty) => wf(u, s, i, -tx, -ty);
      fillPoly(ctx, outline(seg, wf2), color);
    }
    return pts;
  }
  function fillShape(ctx, dense, color, o = {}) {
    const { seed = 1, amp = 2.2, scale = 70, dx = 0, dy = 0 } = o;
    let pts = boil(dense, seed + 0.5, amp, scale);
    if (dx || dy) pts = pts.map((p) => [p[0] + dx, p[1] + dy]);
    fillPoly(ctx, pts, color); return pts;
  }
  function hatch(ctx, clipPoly, o = {}) {
    const { seed = 1, gap = 14, ang = -0.9, w = 2.2, color = PAL.ink, amp = 1.6, jitter = 0.35 } = o;
    ctx.save(); ctx.beginPath(); polyPath(ctx, clipPoly); ctx.clip();
    const c = Math.cos(ang), s = Math.sin(ang);
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    for (const p of clipPoly) { bx0 = Math.min(bx0, p[0]); by0 = Math.min(by0, p[1]); bx1 = Math.max(bx1, p[0]); by1 = Math.max(by1, p[1]); }
    const R = Math.hypot(bx1 - bx0, by1 - by0) / 2 + 10, mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2;
    let k = 0;
    for (let d = -R; d <= R; d += gap, k++) {
      const off = d + (hs(seed, k) - 0.5) * gap * jitter, px = mx - s * off, py = my + c * off;
      inkStroke(ctx, [[px - c * R * 1.1, py - s * R * 1.1], [px + c * R * 1.1, py + s * R * 1.1]], { seed: seed * 31 + k, amp, w: w * (0.8 + 0.4 * hs(seed, k, 2)), t0: 8, t1: 8, jit: 0.3, heavy: 0, color });
    }
    ctx.restore();
  }
  // ---------------------------------------------------------------- offscreen layers (per output size)
  const layerPools = new Map();
  function layer(ref, i) {
    const k = ref.canvas.width + 'x' + ref.canvas.height;
    if (!layerPools.has(k)) layerPools.set(k, []);
    const pool = layerPools.get(k);
    if (!pool[i]) { const c = document.createElement('canvas'); c.width = ref.canvas.width; c.height = ref.canvas.height; pool[i] = c; }
    const x = pool[i].getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    x.clearRect(0, 0, pool[i].width, pool[i].height);
    return x;
  }
  function blit(ctx, L, alpha = 1, op = 'source-over') {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = op; ctx.drawImage(L.canvas, 0, 0); ctx.restore();
  }

  // ---------------------------------------------------------------- cel FX (from scene.js)
  const REG = { dx: -5, dy: 4 };                       // colour-to-line registration offset (hand colouring)
  function edge(c, a, b, seed, o = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    const e = o.over ?? 7, s0 = e * (0.4 + hs(seed, 1)), s1 = e * (0.4 + hs(seed, 2));
    const A = [a[0] - ux * s0, a[1] - uy * s0], B = [b[0] + ux * s1, b[1] + uy * s1];
    const M = [lerp(A[0], B[0], 0.5) + (hs(seed, 3) - 0.5) * 2.5 * -uy * (L / 300), lerp(A[1], B[1], 0.5) + (hs(seed, 3) - 0.5) * 2.5 * ux * (L / 300)];
    inkStroke(c, [A, M, B], { seed, w: o.w ?? 6, t0: 12, t1: 16, jit: 0.3, heavy: 0, amp: o.amp ?? 1.8, min: 0.2, color: o.color ?? PAL.ink });
  }
  function starPts(n, rOut, rIn, seed, rot = 0, jit = 0.25) {
    const P = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * Math.PI * 2 + (hs(seed, i, 1) - 0.5) * (Math.PI / n) * 0.6, ro = rOut * (1 - jit + jit * 2 * hs(seed, i, 2));
      P.push([Math.cos(a) * ro, Math.sin(a) * ro, 1]);
      const b = a + Math.PI / n + (hs(seed, i, 3) - 0.5) * (Math.PI / n) * 0.3, ri = rIn * (0.85 + 0.3 * hs(seed, i, 4));
      P.push([Math.cos(b) * ri, Math.sin(b) * ri]);
    }
    return P;
  }
  function twinklePts(R, seed, rot = 0) {
    const P = [];
    for (let i = 0; i < 4; i++) { const a = rot + (i * Math.PI) / 2, r = R * (i % 2 ? 0.78 : 1) * (0.92 + 0.16 * hs(seed, i)); P.push([Math.cos(a) * r, Math.sin(a) * r, 1]); const b = a + Math.PI / 4; P.push([Math.cos(b) * R * 0.2, Math.sin(b) * R * 0.2]); }
    return P;
  }
  function twinkle(c, x, y, R, seed, o = {}) {
    if (R < 2) return;
    const d = spline(xf(twinklePts(R, seed, o.rot ?? 0), { x, y }), true, 3);
    fillShape(c, d, o.fill ?? PAL.yel, { seed, amp: 1.2, dx: REG.dx * 0.6, dy: REG.dy * 0.6 });
    inkLoop(c, d, { seed, w: o.w ?? Math.max(2.5, R * 0.09), amp: 1.2, t0: 4, t1: 8, heavy: 0.2 });
  }
  function spark(c, x, y, vx, vy, size, seed, o = {}) {
    const sp = Math.hypot(vx, vy) || 1, ux = vx / sp, uy = vy / sp, len = size * (1.4 + Math.min(5, sp / 450)), r = size * 0.55, ang = Math.atan2(uy, ux);
    const d = spline(xf([[r, 0], [r * 0.7, r * 0.72], [0, r], [-len, 0, 1], [0, -r], [r * 0.7, -r * 0.72]], { x, y, r: ang }), true, 3);
    fillShape(c, d, o.fill ?? PAL.yel, { seed, amp: 1.2, dx: REG.dx * 0.5, dy: REG.dy * 0.5 });
    inkLoop(c, d, { seed, w: Math.max(2.2, size * 0.16), amp: 1, t0: 3, t1: 10, heavy: 0.2 });
  }
  // union-of-circles cloud with one boiling ink outline (colour off-register under the ink)
  function cloud(c, cs, o) {
    const { seed = 1, fill = PAL.hi, w = 6, amp = 1.8 } = o;
    const L = layer(c, 0); L.setTransform(c.getTransform());
    const circ = (k, x, y, r, rx) => boil(circlePts(x, y, Math.max(1, r), Math.max(12, Math.round((rx ?? r) / 3)), rx), seed + k * 7, amp, 60);
    L.fillStyle = PAL.ink;
    cs.forEach((q, k) => {
      if (q.r < 1) return;
      const qrx = q.rx ?? q.r;
      const P = circlePts(0, 0, 1, Math.max(12, Math.round(Math.max(q.r, qrx) / 3))).map(([ca, sa]) => {
        const a = Math.atan2(sa, ca), ww = w * (0.75 + 0.55 * Math.max(0, Math.cos(a - 0.9)) + 0.25 * N3(ca * 2, sa * 2, seed + k));
        return [q.x + ca * (qrx + ww * 0.5), q.y + sa * (q.r + ww * 0.5)];
      });
      L.beginPath(); polyPath(L, boil(P, seed + k * 7, amp, 60)); L.fill();
    });
    cs.forEach((q, k) => { if (q.r >= 1) fillShape(c, circlePts(q.x, q.y, q.r, Math.max(12, Math.round((q.rx ?? q.r) / 3)), q.rx), fill, { seed: seed + k * 7 + 3, amp, dx: REG.dx, dy: REG.dy }); });
    L.globalCompositeOperation = 'destination-out';
    cs.forEach((q, k) => { if (q.r >= 1) { L.beginPath(); polyPath(L, circ(k, q.x, q.y, q.r - w * 0.5, q.rx !== undefined ? q.rx - w * 0.5 : undefined)); L.fill(); } });
    L.globalCompositeOperation = 'source-over';
    blit(c, L);
  }
  function puff(c, x, y, r, seed, o = {}) {
    const n = o.n ?? 4, cs = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + hs(seed, i) * 1.2, d = i === 0 ? 0 : r * 0.55; cs.push({ x: x + Math.cos(a) * d * (o.wide ?? 1), y: y + Math.sin(a) * d * 0.7, r: r * (i === 0 ? 0.8 : 0.5 + 0.25 * hs(seed, i, 2)) }); }
    cloud(c, cs, { seed, fill: o.fill ?? PAL.hi, w: o.w ?? Math.max(3, r * 0.08) });
  }
  function speedLines(c, cx, cy, r0, r1, n, seed, w = 7) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + hs(seed, k) * 0.5, a0 = r0 * (0.9 + 0.3 * hs(seed, k, 2)), a1 = r1 * (0.8 + 0.4 * hs(seed, k, 3));
      inkStroke(c, [[cx + Math.cos(a) * a0, cy + Math.sin(a) * a0], [cx + Math.cos(a) * a1, cy + Math.sin(a) * a1]], { seed: seed * 7 + k, w: w * (0.6 + 0.8 * hs(seed, k, 4)), t0: 12, t1: 90, min: 0.05, amp: 1.5, heavy: 0 });
    }
  }
  // three stacked boiling stars (yellow / red / cream core) + ink rim — the film's starburst
  function starburst(c, cx, cy, R, seed, rot = 0) {
    const outer = spline(xf(starPts(15, R, R * 0.5, seed, rot, 0.28), { x: cx, y: cy }), true, 6);
    fillShape(c, outer, PAL.yel, { seed, amp: 2.5, dx: REG.dx, dy: REG.dy });
    fillShape(c, spline(xf(starPts(11, R * 0.66, R * 0.36, seed + 1, rot + 0.2, 0.3), { x: cx, y: cy }), true, 5), PAL.red, { seed: seed + 2, amp: 2.5, dx: REG.dx, dy: REG.dy });
    fillShape(c, spline(xf(starPts(9, R * 0.4, R * 0.26, seed + 3, rot + 0.5, 0.3), { x: cx, y: cy }), true, 4), PAL.hi, { seed: seed + 4, amp: 2 });
    inkLoop(c, outer, { seed: seed + 5, w: 9, amp: 2.5, heavy: 0.3, splits: 2 });
  }

  // ---------------------------------------------------------------- exposure (cel timing)
  // drawing number at 12 fps (on 2s at 24) for local time t; boil variant cycles 4 drawings (3 on holds).
  const drawingAt = (t, fps = 12) => Math.floor(t * fps + 1e-6);
  const bv = (id, hold = false) => (hold ? id % 3 : id % 4);

  // ---------------------------------------------------------------- paper (CC0 Paper001 tooth plate, see REFERENCE.md)
  let TOOTH = null;
  async function loadPaper(MG) {
    if (TOOTH) return;
    const img = new Image(); img.src = MG.url('tooth.jpg'); await img.decode(); TOOTH = img;
  }
  // cream ground + the tooth multiplied in; shifted per drawing so the sheet "changes" with every cel
  function paper(c, w, h, v) {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = PAL.cream; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.55;
    const ox = Math.floor(hs(v, 51) * 60), oy = Math.floor(hs(v, 52) * 60);
    const sw = 1020, sh = Math.min(1860, Math.round(h * sw / w));   // source window always covers the canvas
    c.drawImage(TOOTH, ox, oy, sw, sh, 0, 0, w, h);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    // graphite specks / scanner dust that change with every drawing
    const R = mulberry32(900 + v);
    c.fillStyle = 'rgba(28,22,19,0.35)';
    for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = 0.6 + R() * 1.4; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(28,22,19,0.18)'; c.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8 + R() * 10, y - 6, x + 14 + R() * 18, y + 4 + R() * 6); c.stroke(); }
    c.restore();
  }

  // ---------------------------------------------------------------- hand lettering (webfont → noise-displaced, 4 drawings cached)
  const letterCache = new Map();
  // Returns a canvas for drawing variant v of `str` at `size` px: fill colour off-register under ink letters.
  function lettering(str, { size = 120, font = 'Caveat', weight = 700, fill = null, ink = PAL.ink, v = 0, amp = 2.2, outlineW = 0 } = {}) {
    const key = [str, size, font, weight, fill, ink, v, amp, outlineW].join('|');
    if (letterCache.has(key)) return letterCache.get(key);
    const m = document.createElement('canvas').getContext('2d');
    m.font = `${weight} ${size}px "${font}"`;
    const w = Math.ceil(m.measureText(str).width + size * 0.6), h = Math.ceil(size * 1.5);
    const src = document.createElement('canvas'); src.width = w; src.height = h;
    const x = src.getContext('2d'); x.font = m.font; x.textBaseline = 'alphabetic';
    const bx = size * 0.3, by = size * 1.08;
    if (fill) { x.fillStyle = fill; x.fillText(str, bx + REG.dx * size / 120, by + REG.dy * size / 120); }
    if (outlineW) { x.lineJoin = 'round'; x.strokeStyle = ink; x.lineWidth = outlineW; x.strokeText(str, bx, by); x.fillStyle = fill || PAL.hi; x.fillText(str, bx, by); }
    else { x.fillStyle = ink; x.fillText(str, bx, by); }
    // turbulent displace: every output pixel samples the source through a noise field re-rolled per drawing
    const S = x.getImageData(0, 0, w, h).data, out = new ImageData(w, h), D = out.data;
    const z = v * 2.371 + 0.5, sc = size * 0.45, a = amp * size / 120;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const sx = Math.round(xx + a * N3(xx / sc, yy / sc, z)), sy = Math.round(yy + a * N3(xx / sc + 41.3, yy / sc - 17.9, z));
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      const i = (yy * w + xx) * 4, j = (sy * w + sx) * 4;
      D[i] = S[j]; D[i + 1] = S[j + 1]; D[i + 2] = S[j + 2]; D[i + 3] = S[j + 3];
    }
    x.clearRect(0, 0, w, h); x.putImageData(out, 0, 0);
    const res = { canvas: src, w, h, ox: bx, oy: by };
    letterCache.set(key, res);
    return res;
  }
  // Draw lettering centred at (cx, baseline y) with scale/rotation (pop-in), variant v.
  function letter(c, str, cx, y, o = {}) {
    const L = lettering(str, o), s = o.scale ?? 1, w = (L.w - 2 * L.ox) * s;
    c.save(); c.translate(cx, y); c.rotate(o.rot ?? 0); c.scale(s, s);
    c.drawImage(L.canvas, -(L.w - 2 * L.ox) / 2 - L.ox, -L.oy);
    c.restore();
    return w;
  }
  function textWidth(str, size, font = 'Caveat', weight = 700) {
    const m = document.createElement('canvas').getContext('2d'); m.font = `${weight} ${size}px "${font}"`; return m.measureText(str).width;
  }
  function wrapText(str, maxW, size, font = 'Caveat', weight = 700) {
    const lines = []; let cur = '';
    for (const word of String(str).split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + word : word; if (cur && textWidth(t, size, font, weight) > maxW) { lines.push(cur); cur = word; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }

  window.CEL = { PAL, REG, N3, hs, hr, clamp, lerp, inv, sstep, E, K, spline, arclen, resample, prefix, xf, circlePts, boil, outline,
    polyPath, fillPoly, inkW, inkStroke, inkLoop, fillShape, hatch, layer, blit, edge, starPts, twinkle, spark, cloud, puff, speedLines,
    starburst, drawingAt, bv, loadPaper, paper, lettering, letter, textWidth, wrapText, mulberry32 };
})();
