// paper-collage stop-motion moves kit → window.PCM. Every move is a pure function of t on the 12 fps step,
// with eased spacing sampled per drawing (the reference look: smooth curves, low frame rate, hand jitter).
// Built on PCC (00-pccore.js). Used by 10-scenes.js through env() (entrances), emphasis() and the overlay
// (transitions). Reference: stop-motion collage reels (crumpled paper unfolding, hands placing cut-outs, label
// strips pushed in that over-rotate and settle, starbursts behind hero objects).
//
//   ENTRANCES  slap · drop · slide · crumple · build      (row.enter / item.enter; defaults per block)
//   EMPHASIS   circle · arrow · isolate · push · burst     (row.emphasis, row.emphasisAt, row.emphasisText)
//   TRANSITIONS tear · flip · slam                         (chapter.transition, drawn by the overlay)
//   HANDS      hand(c, pose, x, y, …) — cut-out hands attached to a move; assets in engine/assets/hands/
//   ENERGY     'calm' | 'normal' | 'hero' scales distance, duration and overshoot
(() => {
  const P = window.PCC, { DEG, PI, hash, clamp } = P;
  const W = 1080, H = 1920;
  const EN = { calm: { amp: 0.6, pre: 1 }, normal: { amp: 1, pre: 0 }, hero: { amp: 1.4, pre: 1 } };
  const easeOut = (u) => 1 - (1 - u) ** 3;
  const easeIn = (u) => u * u;

  // ------------------------------------------------------------------ entrances
  // Returns null before the piece exists, else {s, lift, k, dx, dy, rot, crumple, moving, chars}.
  //   k = drawings since the landing frame t0 (negative while still arriving).
  function enter(kind, t, t0, o = {}) {
    const en = EN[o.energy] || EN.normal, k = P.ks(t, t0), seed = o.seed || 1;
    const base = { s: 1, lift: 0, k, dx: 0, dy: 0, rot: 0, crumple: 0, moving: false };
    switch (kind) {
      case 'drop': {                                        // falls from above (gravity: accelerates), lands on t0
        const pre = 4 + en.pre;
        if (k < -pre) return null;
        if (k < 0) { const u = (pre + k) / pre; return { ...base, dy: -360 * en.amp * (1 - easeIn(u)), lift: 0.45 * (1 - u) + 0.15, rot: (hash(seed, 1) - 0.5) * 0.12 * (1 - u), moving: true }; }
        const B = [[0, 0.95], [-26, 1.01], [-8, 1], [0, 1]][Math.min(k, 3)];
        return { ...base, dy: B[0] * en.amp, s: B[1], lift: k < 3 ? 0.08 : 0, moving: k < 3 };
      }
      case 'slide': {                                       // pushed in straight from a side; over-rotates, corrects
        const pre = 5 + en.pre, dir = o.from === 'left' ? -1 : o.from === 'right' ? 1 : (hash(seed, 2) < 0.5 ? -1 : 1);
        if (k < -pre) return null;
        if (k < 0) { const u = (pre + k) / pre; return { ...base, dx: dir * 820 * en.amp * (1 - easeOut(u)), lift: 0.18, rot: dir * 2 * DEG * (1 - u), moving: true, dir }; }
        const R = [5.5, 2.2, -0.9, 0][Math.min(k, 3)] * en.amp;
        return { ...base, rot: -dir * R * DEG, lift: k < 2 ? 0.06 : 0, moving: k < 3, dir };
      }
      case 'crumple': {                                     // tossed in as a crumpled ball, unfolds flat over 8 drawings
        const pre = 3, n = Math.round(8 * (en.amp > 1 ? 1.25 : en.amp < 1 ? 0.8 : 1));
        if (k < -pre) return null;
        if (k < 0) { const u = (pre + k) / pre; return { ...base, crumple: 1, s: 0.4, dy: -260 * (1 - easeIn(u)), dx: 120 * (1 - u), rot: -0.9 * (1 - u), lift: 0.5, moving: true }; }
        const u = Math.min(1, k / n), amt = (1 - u) ** 1.6;
        return { ...base, crumple: amt, s: 0.4 + 0.6 * easeOut(u), rot: 0.25 * amt * (hash(seed, 3) - 0.5), lift: 0.15 * amt, moving: k < n };
      }
      case 'build': {                                       // type: letters appear one per drawing (two when long)
        const k0 = k + 1; if (k0 < 1) return null;
        return { ...base, chars: k0 * (o.len > 14 ? 2 : 1), moving: k0 * (o.len > 14 ? 2 : 1) < (o.len || 99) };
      }
      default: {                                            // slap: drops from "camera", squash on impact
        const s = P.slap(t, t0, 3 + en.pre); if (!s) return null;
        return { ...base, s: s.s, lift: s.lift, moving: s.lift > 0 };
      }
    }
  }
  // Lift-off at the chapter end (shared by every entrance): the reverse of a slap over 2 drawings.
  function exit(t, t1) { return P.liftOff(t, t1, 2); }

  // ------------------------------------------------------------------ crumpled paper
  // Draw `img` (a canvas) centred on (x, y), crumpled by amt ∈ [0, 1]: the sheet is cut into a grid; each cell is
  // pulled toward the centre, rotated and lit like a facet, and the silhouette gets a ragged rim. amt 0 = flat.
  function crumpled(c, img, x, y, o = {}) {
    const { amt = 0, s = 1, rot = 0, seed = 1, lift = 0 } = o;
    if (amt <= 0.01) { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); P.shadow(c, lift); c.drawImage(img, -img.width / 2, -img.height / 2); c.restore(); P.noShadow(c); return; }
    const N = 6, cw = img.width / N, ch = img.height / N, pull = 1 - 0.55 * amt;
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    // the ball's body: a ragged paper blob the facets sit on, so the crumple reads as one object, not fragments
    P.shadow(c, lift + 0.2 * amt, 0.45);
    c.beginPath();
    for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * PI, r = 1 + (hash(seed, 50 + i) - 0.5) * 0.36 * amt;
      const px = Math.cos(a) * img.width / 2 * pull * r, py = Math.sin(a) * img.height / 2 * pull * r; i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.closePath(); c.fillStyle = '#ECE5D6'; c.fill(); P.noShadow(c);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const id = seed * 131 + j * N + i, cx = (i + 0.5) * cw - img.width / 2, cy = (j + 0.5) * ch - img.height / 2;
      const jx = (hash(id, 1) - 0.5) * cw * 0.35 * amt, jy = (hash(id, 2) - 0.5) * ch * 0.35 * amt;
      const r = (hash(id, 3) - 0.5) * 0.9 * amt, sc = 1 + 0.45 * amt + (hash(id, 4) - 0.5) * 0.3 * amt;   // facets overlap
      c.save(); c.translate(cx * pull + jx, cy * pull + jy); c.rotate(r); c.scale(sc, sc * (1 - 0.25 * amt * hash(id, 5)));
      c.drawImage(img, i * cw, j * ch, cw, ch, -cw / 2 - 1, -ch / 2 - 1, cw + 2, ch + 2);
      // facet light: each cell faces a random direction → a shade or a highlight, fading as it flattens
      const L = hash(id, 6);
      c.globalAlpha = 0.75 * amt; c.fillStyle = L < 0.5 ? `rgba(40,28,14,${0.6 - L})` : `rgba(255,250,236,${(L - 0.5) * 1.1})`;
      c.beginPath(); c.moveTo(-cw / 2, -ch / 2); c.lineTo(cw / 2 * (0.2 + hash(id, 7)), -ch / 2); c.lineTo(-cw / 2 + cw * hash(id, 8), ch / 2); c.closePath(); c.fill();
      c.globalAlpha = 1; c.restore();
    }
    // fold creases: a few dark lines across the sheet, fading with amt
    c.globalAlpha = 0.55 * amt; c.strokeStyle = 'rgba(30,20,10,.8)'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) { const a = hash(seed, 20 + i) * PI, d = (hash(seed, 30 + i) - 0.5) * img.width * 0.5 * (1 - 0.5 * amt);
      c.beginPath(); c.moveTo(Math.cos(a) * -img.width * 0.4 + d, Math.sin(a) * -img.height * 0.4); c.lineTo(Math.cos(a) * img.width * 0.4 + d, Math.sin(a) * img.height * 0.4); c.stroke(); }
    c.restore(); c.globalAlpha = 1; P.noShadow(c);
  }

  // ------------------------------------------------------------------ emphasis
  // bb = {x, y, w, h} in frame px (the element's box after landing). k = drawings since emphasisAt.
  // `push` and `burst` also need the scene's help (scale the piece / draw before it): see pushScale(), burst().
  function circle(c, bb, k, seed) {                         // red pen loop drawn on over 4 drawings
    if (k < 0) return;
    const u = Math.min(1, (k + 1) / 4), cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2, rx = bb.w / 2 + 34, ry = bb.h / 2 + 30;
    const a0 = -2.2 + (hash(seed, 1) - 0.5) * 0.4, span = (2 * PI + 0.5) * u;
    c.save(); c.strokeStyle = '#D2261C'; c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round'; c.globalAlpha = 0.92;
    c.beginPath();
    for (let i = 0; i <= 64; i++) { const a = a0 + span * i / 64, wob = 1 + 0.05 * Math.sin(a * 3 + seed) + 0.03 * (i / 64);
      const px = cx + Math.cos(a) * rx * wob, py = cy + Math.sin(a) * ry * wob; i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke(); c.restore();
  }
  function arrow(c, bb, k, seed, text = '') {               // handwritten note + curved arrow pointing at the element
    if (k < 0) return;
    const side = bb.x + bb.w / 2 > W / 2 ? -1 : 1, tx = side > 0 ? Math.min(W - 230, bb.x + bb.w + 40) : Math.max(230, bb.x - 40);
    const ty = Math.max(150, bb.y - 70), hx = side > 0 ? bb.x + bb.w - 10 : bb.x + 10, hy = bb.y + 24;
    const u = Math.min(1, (k + 1) / 4);
    c.save(); c.strokeStyle = '#16130F'; c.fillStyle = '#16130F'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
    // the note is written first (2 drawings), then the arrow is drawn toward the element
    if (text) { c.font = '700 66px "Caveat"'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      const n = Math.max(1, Math.ceil(String(text).length * Math.min(1, (k + 1) / 2))); c.save(); c.translate(tx, ty); c.rotate(-4 * DEG * side); c.fillText(String(text).slice(0, n), 0, 0); c.restore(); }
    if (k >= 1) {
      const v = Math.min(1, (k) / 3), sx = tx, sy = ty + 22, mx = (sx + hx) / 2 + side * 60, my = Math.min(sy, hy) - 40;
      c.beginPath(); c.moveTo(sx, sy);
      for (let i = 1; i <= 24 * v; i++) { const s = i / 24, a = (1 - s) ** 2, b = 2 * (1 - s) * s, d = s * s; c.lineTo(a * sx + b * mx + d * hx, a * sy + b * my + d * hy); }
      c.stroke();
      if (v >= 1) { const ang = Math.atan2(hy - my, hx - mx); c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx - Math.cos(ang - 0.5) * 34, hy - Math.sin(ang - 0.5) * 34); c.moveTo(hx, hy); c.lineTo(hx - Math.cos(ang + 0.5) * 34, hy - Math.sin(ang + 0.5) * 34); c.stroke(); }
    }
    c.restore(); void u;
  }
  // everything but the subject sinks into a dim wash — only down to `bottom` (the caption band in split layouts),
  // so the face print and captions are never dimmed (the face stays clean video).
  function isolate(c, bb, k, bottom = H) {
    if (k < 0) return;
    const a = [0.22, 0.42, 0.52][Math.min(k, 2)], pad = 26;
    c.save(); c.fillStyle = `rgba(36,30,24,${a})`; c.beginPath(); c.rect(0, 0, W, bottom);
    const x = bb.x - pad, y = bb.y - pad, w = bb.w + pad * 2, h = bb.h + pad * 2, r = 30;
    c.moveTo(x + r, y); c.arcTo(x, y, x, y + h, r); c.arcTo(x, y + h, x + w, y + h, r); c.arcTo(x + w, y + h, x + w, y, r); c.arcTo(x + w, y, x, y, r); c.closePath();
    c.fill('evenodd'); c.restore();
  }
  // push: crash push-in — the piece scales up fast with ghost copies (blur), then settles a little larger
  const PUSH = [1, 1.14, 1.26, 1.3, 1.22, 1.14, 1.1];
  const pushScale = (k) => (k < 0 ? 1 : PUSH[Math.min(k, PUSH.length - 1)]);
  const pushGhosts = (k) => (k >= 1 && k <= 3 ? [0.92, 0.84] : []);
  function speedLines(c, bb, k, seed) {
    if (k < 0 || k > 3) return;
    const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2;
    c.save(); c.strokeStyle = 'rgba(22,19,15,.75)'; c.lineCap = 'round';
    for (let i = 0; i < 22; i++) { const a = hash(seed + k, i) * 2 * PI, r0 = Math.max(bb.w, bb.h) * (0.62 + 0.1 * k), L = 120 + hash(seed, i + 40) * 160;
      c.lineWidth = 3 + hash(seed, i + 70) * 6; c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * (r0 + L), cy + Math.sin(a) * (r0 + L)); c.stroke(); }
    c.restore();
  }
  function burst(c, bb, k, seed) {                          // yellow cut-paper starburst behind the subject
    if (k < 0) return;
    const s = [0.5, 1.12, 1][Math.min(k, 2)], cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2, R = Math.max(bb.w, bb.h) * 0.78, n = 18, rot = P.K(0) + Math.floor(k / 2) * 2 * DEG;
    const [jx, jy, jr] = P.jit(seed, k / 12, 1.5, 6);
    c.save(); c.translate(cx + jx, cy + jy); c.rotate(rot + jr); c.scale(s, s);
    c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 2 * PI, r = i % 2 ? R * (0.62 + hash(seed, i) * 0.08) : R * (1 + hash(seed, i + 9) * 0.12); i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); P.shadow(c, 0.1, 0.3); c.lineWidth = 14; c.strokeStyle = '#F4EFE4'; c.stroke(); P.noShadow(c); c.fillStyle = '#F2C230'; c.fill();
    c.restore();
  }
  // one call for the overlay-type emphasis (circle / arrow / isolate / push lines). burst + push scale are separate.
  function emphasis(c, kind, bb, k, seed, text) {
    if (!kind || k < 0 || !bb) return;
    if (kind === 'circle') circle(c, bb, k, seed);
    else if (kind === 'arrow') arrow(c, bb, k, seed, text);
    else if (kind === 'push') speedLines(c, bb, k, seed);
  }

  // ------------------------------------------------------------------ transitions (drawn by the overlay)
  // k = drawings since the chapter start. Each covers the switch frame so the cut never shows.
  function transition(c, kind, k, seed) {
    if (kind === 'flip') {                                  // a newsprint page turns over right → left across the frame
      if (k < -2 || k > 2) return false;
      const wFr = [0.35, 0.8, 1, 0.8, 0.35][k + 2], left = k <= 0, w = W * wFr, x = left ? W - w : 0;
      c.save(); P.shadow(c, 0.7, 0.4); c.fillStyle = P.PAT.news; c.fillRect(x, -20, w, H + 40); P.noShadow(c);
      c.fillStyle = 'rgba(236,229,214,.6)'; c.fillRect(x, -20, w, H + 40);
      const g = c.createLinearGradient(left ? x : x + w, 0, left ? x + 120 : x + w - 120, 0); g.addColorStop(0, 'rgba(30,20,10,.45)'); g.addColorStop(1, 'rgba(30,20,10,0)');
      c.fillStyle = g; c.fillRect(left ? x : x + w - 120, -20, 120, H + 40); c.restore();
      return true;
    }
    if (kind === 'slam') {                                  // a fresh kraft sheet slams down from above, then slides off
      if (k < -2 || k > 2) return false;
      const y = [-H * 0.62, -H * 0.18, 0, 0, H * 0.6][k + 2];
      c.save(); c.translate(W / 2, y + H / 2); c.rotate((k === 0 ? 0.6 : -1.2) * DEG); P.shadow(c, k < 0 ? 0.9 : 0.4, 0.45);
      P.cutQuad(c, W + 120, H + 120, seed, 18); c.fillStyle = P.PAT.kraft; c.fill(); P.noShadow(c); c.restore();
      if (k === 0) P.flecks(c, [[W * 0.15, H * 0.5, -1, 0], [W * 0.85, H * 0.5, 1, 0], [W * 0.5, H * 0.96, 0, 1]], 0, seed, 10);
      return true;
    }
    return false;                                           // tear: the overlay's own torn-sheet sweep
  }
  const slamShake = (k) => (k === 0 ? 10 : k === 1 ? -5 : 0);

  // ------------------------------------------------------------------ hands (cut-out photos, optional)
  // engine/assets/hands/manifest.json: {"poses": {"pinch": {"file": "pinch.png", "tip": [fx, fy], "angle": deg}, …}}
  // Until real hands are added, `point` and `push` fall back to the engraved manicule; other poses are skipped.
  const HANDS = {};
  let warned = false;
  async function loadHands() {
    try {
      const r = await fetch(MG.url('hands/manifest.json')); if (!r.ok) return;
      const m = await r.json();
      for (const [pose, d] of Object.entries(m.poses || {})) { try { HANDS[pose] = { img: await P.load(MG.url('hands/' + d.file)), tip: d.tip || [0.5, 0.1], angle: (d.angle || 0) * DEG }; } catch {} }
    } catch {}
  }
  // Draw a hand with its fingertip at (x, y) — attach it to a moving piece by passing that piece's grip point.
  function hand(c, pose, x, y, o = {}) {
    const { rot = 0, s = 0.6, t = 0, id = 1, moving = true, flip = false } = o;   // flip: mirror (pointing left)
    const h = HANDS[pose], img = h ? h.img : (pose === 'point' || pose === 'push') ? P.I.maniR : null;
    if (!img) { if (!warned) { warned = true; console.warn(`paper-collage: no "${pose}" hand image yet (engine/assets/hands/README.md) — skipped`); } return false; }
    const tip = h ? h.tip : P.I.maniTip;
    c.save(); if (flip) { c.translate(2 * x, 0); c.scale(-1, 1); }
    P.piece(c, img, x, y, { ax: tip[0], ay: tip[1], rot: rot + (h ? h.angle : 0), s: h ? s : s * 0.95, lift: 0.4, id, t, ...P.boil(moving) });
    c.restore(); return true;
  }

  window.PCM = { enter, exit, crumpled, emphasis, circle, arrow, isolate, burst, speedLines, pushScale, pushGhosts, transition, slamShake, hand, loadHands, HANDS };
})();
