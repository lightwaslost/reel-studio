// shape-morph engine core → window.SMC. Lifted from mg-styles-15 demos/08-morph/index.html @49052d80
// (MIT, © Vincentwei1021): the brief's morph curve cubic-bezier(0.7,0,0.3,1) and its companions, OKLab colour
// mixing, path sampling, resamplePoly / bestShift / alignTo vertex matching (no flubber — the film's own
// matcher), the A → circle → B blend, the local → world transform with impact squash + stretch along the
// motion direction, and the gradient fill with a directional colour sweep. Changed for reels: shapes come from
// Phosphor fill icons (any number of inner contours, rendered even-odd) and Outfit glyph outlines instead of the
// film's eight hand-built icons; one 2D context per canvas.
(() => {
  const FPS = 30;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const deg = Math.PI / 180;
  function bez(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t, sy = (t) => ((ay * t + by) * t + cy) * t;
    return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 40; i++) { const v = sx(t); if (Math.abs(v - x) < 1e-7) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return sy(t); };
  }
  const EM = bez(0.7, 0, 0.3, 1);          // the morph curve from the brief
  const EO = bez(0.16, 1, 0.3, 1);         // expo-out (field blooms, arrivals)
  const EIO = bez(0.45, 0, 0.55, 1);
  const EB = bez(0.42, 0, 0.12, 1);        // field bloom
  // 3-frame cushions: hold the start / end pose for 3 frames inside a morph window of length d (s).
  const cushion = (u, d) => { const c = Math.min(0.2, 3 / FPS / d); return clamp((u - c) / (1 - 2 * c)); };

  // ---------------------------------------------------------------- colour (OKLab)
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const toLin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const toSrgb = (c) => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  function oklab(h) { const [r, g, b] = hexRgb(h).map(toLin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]; }
  function fromOklab([L, a, b]) {
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    return '#' + [r, g, bb].map((c) => Math.round(clamp(toSrgb(clamp(c))) * 255).toString(16).padStart(2, '0')).join(''); }
  const mixC = (h1, h2, t) => t <= 0 ? h1 : t >= 1 ? h2 : fromOklab(oklab(h1).map((v, i) => lerp(v, oklab(h2)[i], t)));
  const tone = (h, dL) => { const A = oklab(h); A[0] += dL; return fromOklab(A); };

  // ---------------------------------------------------------------- geometry
  const NB = 240, NH = 72;                 // body / inner-contour vertex counts (the film's)
  let svg = null;
  function sampleD(d, n, closed = true) {
    if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute'; document.body.appendChild(svg); }
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p);
    const L = p.getTotalLength(), o = [], den = closed ? n : n - 1;
    for (let i = 0; i < n; i++) { const q = p.getPointAtLength(L * i / den); o.push([q.x, q.y]); }
    svg.removeChild(p); return o;
  }
  const area = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const orient = (P) => area(P) < 0 ? P.slice().reverse() : P;
  const centroid = (P) => { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } return [x / P.length, y / P.length]; };
  function resamplePoly(P, n) {
    const L = [0]; for (let i = 1; i <= P.length; i++) { const a = P[i - 1], b = P[i % P.length]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const tot = L[P.length], o = []; let j = 0;
    for (let i = 0; i < n; i++) { const s = tot * i / n; while (L[j + 1] < s) j++; const a = P[j], b = P[(j + 1) % P.length], u = (s - L[j]) / ((L[j + 1] - L[j]) || 1); o.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u)]); }
    return o;
  }
  const circ = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  function bestShift(A, B) { const n = A.length; let best = Infinity, bs = 0;
    for (let s = 0; s < n; s++) { let e = 0; for (let i = 0; i < n; i += 2) { const b = B[(i + s) % n], dx = A[i][0] - b[0], dy = A[i][1] - b[1]; e += dx * dx + dy * dy; if (e >= best) break; } if (e < best) { best = e; bs = s; } }
    return bs; }
  const shiftP = (B, s) => B.map((_, i) => B[(i + s) % B.length]);
  const alignTo = (A, B) => shiftP(B, bestShift(A, B));
  const lerpP = (A, B, t) => A.map((a, i) => [lerp(a[0], B[i][0], t), lerp(a[1], B[i][1], t)]);
  const rep = (p, n) => Array.from({ length: n }, () => [p[0], p[1]]);
  const qbez = (a, c, b, t) => [lerp(lerp(a[0], c[0], t), lerp(c[0], b[0], t), t), lerp(lerp(a[1], c[1], t), lerp(c[1], b[1], t), t)];

  // Split SVG path data into closed subpaths, each self-contained (a relative `m` after `z` is resolved to
  // the absolute start of the previous subpath; implicit line-tos after it are made explicit).
  function subpaths(d) {
    const parts = d.match(/[Mm][^Mm]*/g) || [];
    const out = []; let prevStart = [0, 0], prevEnd = [0, 0];
    for (const p of parts) {
      const nums = (p.slice(1).match(/-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/gi) || []).map(Number);
      const rel = p[0] === 'm';
      const base = rel ? prevEnd : [0, 0];
      const start = [base[0] + nums[0], base[1] + nums[1]];
      // text after the first coordinate pair
      let rest = p.slice(1).replace(/^\s*-?(?:\d*\.\d+|\d+)(?:e-?\d+)?\s*,?\s*-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/i, '');
      if (/^\s*[-\d.]/.test(rest)) rest = (rel ? 'l' : 'L') + rest;
      out.push(`M${start[0]},${start[1]}${rest}`);
      prevStart = start; prevEnd = /[Zz]\s*$/.test(p) ? start : start;   // every Phosphor fill subpath closes
    }
    return out;
  }
  // Shape from one or more path `d` strings in a box of `vb` units: body = largest contour, inners = the rest
  // (holes and islands; filled non-zero with their own winding), all centred on the body's bounding box and scaled to unit size 1.
  function shapeFromPaths(ds, vb = 256, maxInner = 8) {
    const cs = [];
    for (const d of ds) for (const sp of subpaths(d)) { const P = sampleD(sp, 480); const a = Math.abs(area(P)); if (a > 1) cs.push({ P, a }); }
    cs.sort((x, y) => y.a - x.a);
    return fromContours(cs.map((c) => c.P), vb, maxInner);
  }
  function fromContours(contours, unit, maxInner = 8) {
    const body0 = contours[0];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of body0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, s = 1 / unit;
    const norm = (P) => P.map(([x, y]) => [(x - cx) * s, (y - cy) * s]);
    // Keep every contour's winding relative to the body (holes run opposite, overlapping parts the same way) and
    // fill non-zero — glyph outlines overlap, and Phosphor icons are authored non-zero.
    const ab = Math.abs(area(body0)), flip = area(body0) < 0, rev = (P) => (flip ? P.slice().reverse() : P);
    const body = rev(resamplePoly(norm(body0), NB));
    const inners = contours.slice(1).filter((P) => Math.abs(area(P)) > ab * 0.004).slice(0, maxInner).map((P) => rev(resamplePoly(norm(P), NH)));
    return { body, inners, h: (y1 - y0) * s, w: (x1 - x0) * s, bottom: (y1 - cy) * s };
  }
  const circleShape = (r = 0.38) => ({ body: circ(0, 0, r, NB), inners: [], h: 2 * r, w: 2 * r, bottom: r });
  // Radius of the bridging circle: the shape's equal-area radius, kept within 35–50 % of its larger side.
  const viaR = (S) => { const m = Math.max(S.w, S.h); return clamp(Math.sqrt(Math.abs(area(S.body)) / Math.PI), 0.35 * m, 0.5 * m); };

  // The film's blend: A → via circle → B, inner contours collapse to their centroids in the first half and grow
  // out of theirs in the second (so holes never cross), body vertices matched by alignTo. u = 0..1 (linear).
  function blend(A, B, u) {
    const rA = viaR(A), rB = viaR(B), cA = circ(0, 0, rA, NB), cB = circ(0, 0, rB, NB);
    const Ca = A._ca || (A._ca = new Map()); if (!Ca.has(rA)) Ca.set(rA, alignTo(A.body, cA));
    const Cb = B._cb || (B._cb = new Map()); if (!Cb.has(rB)) Cb.set(rB, alignTo(B.body, cB));
    const gA = EM(clamp(u / 0.5)), gB = EM(clamp((u - 0.5) / 0.5));
    let body, inners;
    if (u < 0.5) {
      body = lerpP(A.body, Ca.get(rA), gA);
      inners = A.inners.map((h) => lerpP(h, rep(centroid(h), h.length), clamp(gA / 0.6)));
    } else {
      // the circle eases between the two radii at the hand-over so it never pops
      const k = lerp(rA, rB, gB) / rB;
      body = lerpP(Cb.get(rB).map(([x, y]) => [x * k, y * k]), B.body, gB);
      inners = B.inners.map((h) => lerpP(rep(centroid(h), h.length), h, clamp((gB - 0.4) / 0.6)));
    }
    return { body, inners };
  }

  // local → world: impact squash q about pivot (local axes), scale·rotation, stretch k along phi, translate.
  function makeM(pos, rot, sc, phi, k, q, piv) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const R = [c * sc, -s * sc, s * sc, c * sc];
    const D = [1 + q, 0, 0, 1 - q];
    const cp = Math.cos(phi), sp = Math.sin(phi), ik = 1 / k;
    const Q = [cp * cp * k + sp * sp * ik, cp * sp * (k - ik), cp * sp * (k - ik), sp * sp * k + cp * cp * ik];
    const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
    const QR = mul(Q, R), A = mul(QR, D);
    const dp = [piv[0] - (D[0] * piv[0]), piv[1] - (D[3] * piv[1])];
    return { A, b: [pos[0] + QR[0] * dp[0] + QR[1] * dp[1], pos[1] + QR[2] * dp[0] + QR[3] * dp[1]] };
  }
  // Damped impact squash (the film's landing): amplitude A at time tau after contact.
  const impactQ = (tau, A) => (tau < 0 || tau > 1.2 ? 0 : A * Math.sin(2 * Math.PI * tau / 0.28) * Math.exp(-tau * 7.5));

  function polyPath(path, P) { path.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) path.lineTo(P[i][0], P[i][1]); path.closePath(); }
  // Fill a shape (body + inners even-odd) with the film's soft vertical tone gradient, plus an optional colour
  // sweep {to, p 0..1, dir (rad)} that floods the new colour across the shape along the motion direction.
  function fillShape(ctx, parts, M, fill, sweep) {
    const { A, b } = M, T = (p) => [A[0] * p[0] + A[1] * p[1] + b[0], A[2] * p[0] + A[3] * p[1] + b[1]];
    const body = parts.body.map(T); let y0 = 1e9, y1 = -1e9; for (const p of body) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const path = new Path2D(); polyPath(path, body); for (const h of parts.inners) polyPath(path, h.map(T));
    const grad = (c) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, tone(c, 0.028)); g.addColorStop(1, tone(c, -0.022)); return g; };
    ctx.fillStyle = grad(fill); ctx.fill(path, 'nonzero');
    if (sweep && sweep.p > 0) {
      ctx.save(); ctx.clip(path, 'nonzero'); ctx.fillStyle = grad(sweep.to); ctx.beginPath();
      const nx = Math.cos(sweep.dir), ny = Math.sin(sweep.dir); let p0 = 1e9, p1 = -1e9; for (const q of body) { const d = q[0] * nx + q[1] * ny; if (d < p0) p0 = d; if (d > p1) p1 = d; }
      const e = p1 - (p1 - p0 + 4) * EIO(sweep.p), ox = nx * e, oy = ny * e, tx = -ny * 5000, ty = nx * 5000;
      ctx.moveTo(ox - tx, oy - ty); ctx.lineTo(ox + tx, oy + ty); ctx.lineTo(ox + tx + nx * 5000, oy + ty + ny * 5000); ctx.lineTo(ox - tx + nx * 5000, oy - ty + ny * 5000); ctx.closePath();
      ctx.fill(); ctx.restore();
    }
    return { y0, y1 };
  }
  // Colour-field circle wipe: radius from r0 to the far corner over [t0, t1] with the film's bloom ease.
  function bloomR(t, t0, t1, o, r0, W, H) {
    if (t < t0) return 0; const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map((c) => Math.hypot(c[0] - o[0], c[1] - o[1]))) + 40;
    return t >= t1 ? Infinity : lerp(r0, far, EB(clamp((t - t0) / (t1 - t0))));
  }

  window.SMC = { FPS, clamp, lerp, smooth, deg, bez, EM, EO, EIO, EB, cushion, mixC, tone, NB, NH, sampleD, area, orient, centroid,
    resamplePoly, circ, alignTo, lerpP, rep, qbez, subpaths, shapeFromPaths, fromContours, circleShape, viaR, blend, makeM, impactQ,
    polyPath, fillShape, bloomR };
})();
