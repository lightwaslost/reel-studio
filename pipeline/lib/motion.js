// Move library for engine packs (window.MOV in the browser, module.exports in node).
// Every move is a pure function of absolute film time (seconds) that returns plain numbers — offsets, scales,
// opacity, radii, 2D matrices — which a scene writes into a canvas call or a DOM transform. No DOM access, no
// state, no Math.random on the render path: seeking the same t twice gives the same frame.
//
// Written for this repo from standard motion math (damped springs, easing curves, log-space zoom, affine
// matrices). Idea sources, not code: the "carry, don't replace" and operated-camera lessons studied from
// onetake's docs (references/onetake, PolyForm-NC — no code taken).
//
// Families:
//   curves   clamp lerp seg ease.* spring steps rng hash
//   enter    wordRise popIn liftOut maskRise
//   carry    morphRect iris zoomThrough hop gather
//   contact  impact shake
//   camera   camera view dof operator project
(function (root) {
  "use strict";

  // ---------- curves ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  // Progress of t through [t0, t1], clamped to 0..1.
  const seg = (t, t0, t1) => (t1 <= t0 ? (t >= t1 ? 1 : 0) : clamp((t - t0) / (t1 - t0)));

  const ease = {
    linear: (k) => k,
    sineInOut: (k) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(k)),
    cubicOut: (k) => 1 - Math.pow(1 - clamp(k), 3),
    cubicInOut: (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; },
    // Snaps: most of the travel in the first fifth.
    expoOut: (k) => { k = clamp(k); return k >= 1 ? 1 : 1 - Math.pow(2, -10 * k); },
    expoIn: (k) => { k = clamp(k); return k <= 0 ? 0 : Math.pow(2, 10 * (k - 1)); },
    expoInOut: (k) => {
      k = clamp(k);
      if (k === 0 || k === 1) return k;
      return k < 0.5 ? Math.pow(2, 20 * k - 10) / 2 : (2 - Math.pow(2, -20 * k + 10)) / 2;
    },
    backOut: (k, s = 1.70158) => { k = clamp(k) - 1; return k * k * ((s + 1) * k + s) + 1; },
  };

  // Damped spring from 0 → 1 started at time 0 (tau = t − start). zeta < 1 overshoots; omega in rad/s.
  function spring(tau, { zeta = 0.55, omega = 18 } = {}) {
    if (tau <= 0) return 0;
    if (zeta >= 1) {
      // Critically / over-damped: no overshoot.
      return 1 - (1 + omega * tau) * Math.exp(-omega * tau);
    }
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * omega * tau) * (Math.cos(wd * tau) + (zeta * omega / wd) * Math.sin(wd * tau));
  }

  // Quantise time to n frames per second (stop-motion / "on twos").
  const steps = (t, fps = 12) => Math.floor(t * fps + 1e-6) / fps;

  // Deterministic hash → [0, 1) and a seeded generator.
  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }
  function rng(seed = 1) {
    let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  }

  // ---------- enter ----------
  // A word lands: rises `dist` px on a spring and scales from s0; opacity leads the spring (never a slow fade).
  function wordRise(t, t0, { zeta = 0.62, omega = 20, dist = 60, s0 = 0.92, fade = 0.08 } = {}) {
    const p = spring(t - t0, { zeta, omega });
    return { op: seg(t, t0, t0 + fade), y: (1 - p) * dist, s: lerp(s0, 1, p) };
  }
  // A card springs up from s0 with a small rise.
  function popIn(t, t0, { rise = 24, s0 = 0.82, zeta = 0.5, omega = 22 } = {}) {
    const p = spring(t - t0, { zeta, omega });
    return { op: seg(t, t0, t0 + 0.06), s: lerp(s0, 1, p), dy: (1 - p) * rise };
  }
  // Leaving at t1: lifts, grows a touch, blurs and fades over `dur`.
  function liftOut(t, t1, { dur = 0.35, dist = 50, blur = 10 } = {}) {
    const k = ease.expoIn(seg(t, t1, t1 + dur));
    return { op: 1 - k, dy: -dist * k, s: 1 + 0.06 * k, blur: blur * k };
  }
  // Line i rises into place from behind a clip (mask at its own baseline).
  function maskRise(t, t0, i = 0, { stagger = 0.07, dist = 1, dur = 0.45 } = {}) {
    const k = ease.expoOut(seg(t, t0 + i * stagger, t0 + i * stagger + dur));
    return { y: (1 - k) * dist, visible: t >= t0 + i * stagger };
  }

  // ---------- carry: the next beat grows out of this one ----------
  // One rect becomes another (button → window, cut-out → panel). Rects {x, y, w, h, r?}.
  function morphRect(t, t0, t1, A, B, { curve = ease.expoInOut } = {}) {
    const k = curve(seg(t, t0, t1));
    const r = { x: lerp(A.x, B.x, k), y: lerp(A.y, B.y, k), w: lerp(A.w, B.w, k), h: lerp(A.h, B.h, k), r: lerp(A.r || 0, B.r || 0, k) };
    r.cx = r.x + r.w / 2;
    r.cy = r.y + r.h / 2;
    r.k = k;
    return r;
  }
  // A circle opens from (cx, cy) until it covers a W×H frame at t1.
  function iris(t, t0, t1, cx, cy, W = 1080, H = 1920, { curve = ease.expoInOut } = {}) {
    const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
    const k = curve(seg(t, t0, t1));
    return { r: far * k, covered: k >= 1, k };
  }
  // Push into `target` {x, y, w, h} until it fills `frame` {w, h}: zoom is interpolated in log space (constant
  // perceived speed), the translation keeps the target's centre travelling to the frame centre.
  // Returns s, tx, ty and the matrix [a, b, c, d, e, f] for ctx.setTransform / CSS matrix().
  function zoomThrough(t, t0, t1, target, frame = { w: 1080, h: 1920 }, { curve = ease.expoInOut, fit = "cover" } = {}) {
    const sEnd = fit === "contain" ? Math.min(frame.w / target.w, frame.h / target.h) : Math.max(frame.w / target.w, frame.h / target.h);
    const k = curve(seg(t, t0, t1));
    const s = Math.exp(lerp(0, Math.log(sEnd), k));
    // Target centre moves from where it is to the frame centre, in screen space, in step with the zoom.
    const pk = (s - 1) / (sEnd - 1 || 1);
    const cx = target.x + target.w / 2, cy = target.y + target.h / 2;
    const sx = lerp(cx, frame.w / 2, pk), sy = lerp(cy, frame.h / 2, pk);
    const tx = sx - cx * s, ty = sy - cy * s;
    return { s, tx, ty, k, matrix: [s, 0, 0, s, tx, ty] };
  }
  // An arc from one point to another (land it with impact()).
  function hop(t, t0, t1, from, to, { height = 160, curve = ease.sineInOut } = {}) {
    const k = curve(seg(t, t0, t1));
    return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) - height * 4 * k * (1 - k), k, landed: t >= t1 };
  }
  // Member i of n travels on a fanned arc from `from` into the cluster point `to`.
  function gather(t, t0, t1, i, n, from, to, { stagger = 0.05, arc = 120, spin = 0 } = {}) {
    const a = t0 + i * stagger;
    const k = ease.expoInOut(seg(t, a, t1 + i * stagger));
    const side = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    return { x: lerp(from.x, to.x, k) + side * arc * Math.sin(Math.PI * k), y: lerp(from.y, to.y, k) - Math.abs(side) * arc * 0.5 * Math.sin(Math.PI * k), rot: spin * side * (1 - k), k };
  }

  // ---------- contact ----------
  // Landing at tHit: squash on the hit, rings out (sx, sy multiply the element's scale; r is a ring 0..1).
  function impact(t, tHit, { decay = 9, omega = 30, sq = 0.22 } = {}) {
    if (t < tHit) return { sx: 1, sy: 1, r: 0 };
    const tau = t - tHit;
    const w = Math.exp(-decay * tau) * Math.cos(omega * tau);
    return { sx: 1 + sq * w, sy: 1 - sq * w, r: clamp(tau / 0.4) };
  }
  // Decaying, deterministic camera shake after tHit (zero before it).
  function shake(t, tHit, { amp = 14, decay = 7, freq = 22, seed = 3 } = {}) {
    if (t < tHit) return { x: 0, y: 0, rot: 0 };
    const tau = t - tHit, e = Math.exp(-decay * tau) * amp;
    const ph = hash(seed) * 6.283, ph2 = hash(seed + 1) * 6.283;
    const w = 2 * Math.PI * freq * tau;
    return { x: e * Math.sin(w + ph), y: e * Math.sin(w * 1.31 + ph2), rot: (e / amp) * 0.6 * Math.sin(w * 0.77 + ph) };
  }

  // ---------- camera ----------
  // Keyed camera. keys: [{t, x, y, zoom = 1, rot = 0, curve = "sineInOut"}] sorted by t. Between two keys the
  // later key's curve shapes the travel; zoom is interpolated in log space. Before the first / after the last
  // key the camera holds.
  function camera(t, keys) {
    if (!keys || !keys.length) return { x: 0, y: 0, zoom: 1, rot: 0 };
    if (t <= keys[0].t) return pick(keys[0]);
    const last = keys[keys.length - 1];
    if (t >= last.t) return pick(last);
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
    const a = keys[i], b = keys[i + 1];
    const fn = typeof b.curve === "function" ? b.curve : ease[b.curve || "sineInOut"];
    const k = fn(seg(t, a.t, b.t));
    return {
      x: lerp(a.x || 0, b.x || 0, k),
      y: lerp(a.y || 0, b.y || 0, k),
      zoom: Math.exp(lerp(Math.log(a.zoom || 1), Math.log(b.zoom || 1), k)),
      rot: lerp(a.rot || 0, b.rot || 0, k),
    };
    function pick(k0) { return { x: k0.x || 0, y: k0.y || 0, zoom: k0.zoom || 1, rot: k0.rot || 0 }; }
  }
  // 2D matrix for a layer at `depth` seen through cam. depth 0 = the focus plane (moves exactly with the camera),
  // positive = farther (moves and scales less), negative = nearer (moves and scales more). Parallax factor
  // f = 1 / (1 + depth); the camera's zoom is applied as zoom^f so far layers zoom less too. The frame centre
  // (W/2, H/2) is the optical centre. Returns [a, b, c, d, e, f] for ctx.setTransform / CSS matrix().
  function view(cam, depth = 0, { W = 1080, H = 1920 } = {}) {
    const f = 1 / (1 + depth);
    const s = Math.pow(cam.zoom || 1, f);
    const r = ((cam.rot || 0) * f * Math.PI) / 180;
    const cs = Math.cos(r) * s, sn = Math.sin(r) * s;
    // Screen = centre + R·S·(world − centre − cam·f)
    const ox = W / 2 + (cam.x || 0) * f, oy = H / 2 + (cam.y || 0) * f;
    return [cs, sn, -sn, cs, W / 2 - (cs * ox - sn * oy), H / 2 - (sn * ox + cs * oy)];
  }
  // Apply a matrix to a point.
  const project = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
  // Depth-of-field blur in px for a layer at `depth` when the lens is focused at `focus`.
  const dof = (depth, focus = 0, { k = 6, max = 14 } = {}) => Math.min(max, Math.abs(depth - focus) * k);
  // An operator's hand: a slow two-sine float of a few px / tenths of a degree, eased to zero inside each rest
  // [{t0, t1}] so holds are truly still.
  function operator(t, { amp = 5, rot = 0.25, seed = 7, rests = [] } = {}) {
    let g = 1;
    for (const r of rests) {
      const inn = seg(t, r.t0 - 0.3, r.t0), out = 1 - seg(t, r.t1, r.t1 + 0.3);
      if (t > r.t0 - 0.3 && t < r.t1 + 0.3) g = Math.min(g, 1 - Math.min(inn, out));
    }
    const p1 = hash(seed) * 6.283, p2 = hash(seed + 2) * 6.283;
    return {
      x: g * amp * (Math.sin(t * 0.9 + p1) * 0.7 + Math.sin(t * 2.3 + p2) * 0.3),
      y: g * amp * (Math.sin(t * 0.7 + p2) * 0.7 + Math.sin(t * 1.9 + p1) * 0.3),
      rot: g * rot * Math.sin(t * 0.5 + p1),
    };
  }

  const MOV = { clamp, lerp, seg, ease, spring, steps, hash, rng, wordRise, popIn, liftOut, maskRise, morphRect, iris, zoomThrough, hop, gather, impact, shake, camera, view, project, dof, operator };
  if (typeof module !== "undefined" && module.exports) module.exports = MOV;
  if (root) root.MOV = MOV;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : null);
