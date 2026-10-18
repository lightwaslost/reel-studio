// grid-collage: the object + hand beat (window.MG scene 'gcObject'). The grammar of the "Motion Study" reels
// (REFERENCE.md): ONE real photo object — the noun the speaker says — centred on the graph paper, standing on a
// table or floating in a yellow ring, and ONE greyscale hand that performs the verb: points / taps it, presses it,
// punches it (yellow starburst on the impact frame), drops it in, pinch-drags it in, holds it up, flicks it away.
// Everything is on the 12 fps step: fast in (2–3 drawings), a long hold that boils (1–2 px per drawing), fast out.
//
// row: {at, src (object), hand?: {src, tip?, angle?}, verb?: point|tap|press|punch|drop|pinch|hold|flick|none,
//       handAt?, outAt?, enter?: flip|pop|drop|slam|slide, stage?: table|ring|none, label?, burst?, from?, s?}
(() => {
  const P = window.GCC, { DEG, PI, hash, clamp } = P;
  const W = 1080, H = 1920;
  const R = () => window.REEL;
  const layoutAt = (t) => { if (window.GCAM?.cur?.layout) return window.GCAM.cur.layout; let cur = R().layouts[0].layout; for (const l of R().layouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };
  const zoneAt = (t) => window.GCAM?.cur?.zone || R().geometry[layoutAt(t + 0.01)].zone || { x: 60, y: 220, w: 880, h: 590 };
  const seedOf = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 9973; };
  const clear = (c) => window.GCAM.clear(c);   // through the camera (01-cam.js)
  const K = (t) => Math.floor(t * 12 + 1e-4), ks = (t, t0) => K(t) - Math.round(t0 * 12);

  // ---------------------------------------------------------------- hand geometry, measured from the cut-out
  // The arm leaves the photo through one border (the one the opaque pixels touch most); the fingers point the other
  // way; the tip is the opaque point furthest along that direction. A library record can override tip / angle.
  function measureHand(img, meta = {}) {
    // The arm leaves the photo through the border: the wrist point is the centroid of opaque border pixels; the
    // tip is the opaque pixel furthest from it; the fingers point from the wrist to the tip.
    const n = 120, sc = n / Math.max(img.width, img.height), w = Math.max(2, Math.round(img.width * sc)), h = Math.max(2, Math.round(img.height * sc));
    const c = P.off(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, A = (i, j) => d[(j * w + i) * 4 + 3] > 100;
    let bx = 0, by = 0, bn = 0;
    for (let i = 0; i < w; i++) for (const j of [0, 1, h - 2, h - 1]) if (A(i, j)) { bx += i; by += j; bn++; }
    for (let j = 0; j < h; j++) for (const i of [0, 1, w - 2, w - 1]) if (A(i, j)) { bx += i; by += j; bn++; }
    if (!bn) { bx = w / 2; by = h; bn = 1; }
    bx /= bn; by /= bn;
    let best = -1, tx = w / 2, ty = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (A(i, j)) { const dd = (i - bx) ** 2 + (j - by) ** 2; if (dd > best) { best = dd; tx = i; ty = j; } }
    // average the tip over the pixels within 3 px of the furthest distance (a fingertip, not a stray pixel)
    let sx = 0, sy = 0, cn = 0; const r0 = Math.sqrt(best);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (A(i, j) && Math.sqrt((i - bx) ** 2 + (j - by) ** 2) > r0 - 3) { sx += i; sy += j; cn++; }
    if (cn) { tx = sx / cn; ty = sy / cn; }
    return { tip: meta.tip || [tx / w, ty / h], angle: meta.angle != null ? meta.angle * DEG : Math.atan2(ty - by, tx - bx) };
  }

  // draw the hand with its tip at (x, y), fingers pointing along `dir` (radians, 0 = right). Mirrors instead of
  // turning a hand upside down. len = the hand's long side on screen.
  function drawHand(c, H0, x, y, dir, len, o = {}) {
    const { t = 0, id = 1, moving = false } = o, img = H0.grey, s = len / Math.max(img.width, img.height);
    let rot = dir - H0.angle, mirror = false;
    rot = Math.atan2(Math.sin(rot), Math.cos(rot));
    if (Math.abs(rot) > PI / 2 + 0.01) { mirror = true; rot = Math.atan2(Math.sin(dir - (PI - H0.angle)), Math.cos(dir - (PI - H0.angle))); }
    const [jx, jy, jr] = P.jit(id, t, moving ? 2 : 1.4, 12);
    c.save(); c.translate(x + jx, y + jy); c.rotate(rot + jr); if (mirror) c.scale(-1, 1); c.scale(s, s);
    P.shadow(c, moving ? 0.5 : 0.25, 0.32);
    c.drawImage(img, -img.width * H0.tip[0], -img.height * H0.tip[1]);
    c.restore(); P.noShadow(c);
  }

  // ---------------------------------------------------------------- stages
  function table(c, cx, gy, dark, id, t, bottom) {         // a dark tabletop the object stands on (across the frame)
    const [jx, jy] = P.jit(id, t, 1, 12), top = 46, front = Math.max(40, Math.min(220, bottom - gy - top));
    c.save(); c.translate(jx, jy);
    c.beginPath(); c.moveTo(-20, gy); c.lineTo(W + 20, gy); c.lineTo(W + 20, gy + top); c.lineTo(-20, gy + top); c.closePath();
    let g = c.createLinearGradient(0, gy, 0, gy + top); g.addColorStop(0, dark ? '#3a3836' : '#4b4744'); g.addColorStop(1, dark ? '#2b2927' : '#3a3633');
    c.fillStyle = g; c.fill();
    c.fillStyle = dark ? '#1c1b1a' : '#242120'; c.fillRect(-20, gy + top, W + 40, front);
    c.globalAlpha = 0.18; c.strokeStyle = '#000'; c.lineWidth = 1.5;               // wood grain, halftone-ish
    for (let i = 0; i < 26; i++) { const yy = gy + top + 6 + hash(id, i) * (front - 12); c.beginPath(); c.moveTo(-20, yy); c.bezierCurveTo(W * 0.3, yy + (hash(id, i + 40) - 0.5) * 8, W * 0.7, yy - (hash(id, i + 80) - 0.5) * 8, W + 20, yy + (hash(id, i + 9) - 0.5) * 4); c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(-20, gy, W + 40, 3);
    c.restore();
  }

  // ---------------------------------------------------------------- object envelope (entrances / exits)
  // returns {dx, dy, sx, sy, rot, alpha, moving} or null (not on screen). k = drawings since `at`.
  function objEnter(kind, k, seed) {
    if (kind === 'flip') { const f = P.cardFlip(k); if (!f) return null; return { dx: 0, dy: 0, sx: f.sx, sy: 1, rot: f.rot, moving: f.moving }; }
    if (kind === 'pop') { if (k < -2) return null; const S = [0.25, 0.6, 1.14, 0.95, 1.02, 1][Math.min(k + 2, 5)]; return { dx: 0, dy: 0, sx: S, sy: S, rot: 0, moving: k < 3 }; }
    if (kind === 'slam') { if (k < -2) return null; const S = [1.7, 1.3, 0.94, 1.03, 1][Math.min(k + 2, 4)]; return { dx: 0, dy: 0, sx: S, sy: S * (k === 0 ? 0.94 : 1), rot: k < 0 ? -4 * DEG : 0, moving: k < 2 }; }
    if (kind === 'drop') { if (k < -4) return null; if (k < 0) { const u = (4 + k) / 4; return { dx: 0, dy: -700 * (1 - u * u), sx: 1, sy: 1, rot: (1 - u) * 6 * DEG, moving: true }; } const B = [[0, 1.08, 0.9], [-30, 0.98, 1.03], [-8, 1, 1], [0, 1, 1]][Math.min(k, 3)]; return { dx: 0, dy: B[0], sx: B[1], sy: B[2], rot: 0, moving: k < 3 }; }
    // slide (pinch-drag uses it too): in from a side over 4 drawings, over-rotates, settles
    if (k < -4) return null;
    const dir = hash(seed, 5) < 0.5 ? -1 : 1;
    if (k < 0) { const u = (4 + k) / 4, e = 1 - (1 - u) ** 3; return { dx: dir * 900 * (1 - e), dy: 0, sx: 1, sy: 1, rot: dir * 3 * DEG * (1 - u), moving: true, dir }; }
    const r = [4, -1.5, 0][Math.min(k, 2)]; return { dx: 0, dy: 0, sx: 1, sy: 1, rot: -dir * r * DEG, moving: k < 2, dir };
  }

  // ---------------------------------------------------------------- rest geometry (shared with the carry layer)
  // Where an object row rests: centre, drawn size and scale for its zone. Pure, so a carry on the other side of a
  // chapter boundary computes exactly the same rect and the hand-off is pixel-continuous.
  function restGeom(row, o, z, full, id) {
    const stage = row.stage || (id % 2 ? 'ring' : 'table');
    // punch / hold: the fist or palm lands beside the object, so the object is smaller and moves away from the
    // hand's side until the fist (~260 px past the contact) or palm (~380) stays inside the zone — the platform's
    // like column covers the right 140 px of the frame
    const sideHand = row.verb === 'punch' || row.verb === 'hold';
    const boxW = z.w * (row.s ?? (sideHand ? (full ? 0.55 : 0.5) : (full ? 0.72 : 0.6))), boxH = z.h * (row.sh ?? (full ? 0.42 : 0.56)), sc = Math.min(boxW / o.width, boxH / o.height);
    const ow = o.width * sc, oh = o.height * sc, side = row.from === 'left' ? -1 : 1;
    const reach = row.verb === 'punch' ? ow * 0.42 + 30 + 260 : ow * 0.1 + 380;
    const cx = z.x + z.w / 2 - (sideHand ? side * Math.min(z.w * 0.16, Math.max(0, z.w / 2 + reach - z.w)) : 0);
    const gy = stage === 'table' ? z.y + z.h * (full ? 0.66 : 0.8) : 0;
    const cy = stage === 'table' ? gy + 26 - oh / 2 : z.y + z.h * (full ? 0.46 : 0.5);
    return { cx, cy, ow, oh, sc, gy, stage };
  }
  // A carry leaving this row at its chapter's end (window.REEL.carries, compose.mjs): the object holds instead of
  // flipping away, so the carry layer can take it from exactly where it rests.
  const carriedOut = (row) => (R().carries || []).some((c) => c.from === row.id);
  window.GCO = { restGeom, measureHand, drawHand, seedOf, zoneAt, layoutAt };

  // ---------------------------------------------------------------- scene
  MG.scene('gcObject', {
    async preload() { await P.base(); return {}; },
    async prepare(el, row) {
      const st = {};
      if (row.src) { try { const im = await P.load(row.src); st.obj = P.rimmed(P.trim(im), row.rim ?? 7); } catch (e) { console.warn('gcObject: object', e.message); } }
      if (row.hand?.src) { try { const im = await P.load(row.hand.src), tr = P.trim(im); st.hand = { grey: P.greyHand(tr), ...measureHand(tr, row.hand) }; } catch (e) { console.warn('gcObject: hand', e.message); } }
      return st;
    },
    draw(c, tw, row, box, _s, est) {
      clear(c);
      const t = tw + box.start;                                 // reel time (cues in the row are reel seconds)
      const st = est || {}; if (!st.obj) return;
      const z = zoneAt(box.start), id = seedOf(row.id || row.src), full = layoutAt(box.start + 0.01) === 'full';
      const dark = (R().inverts || []).some(([a, b]) => box.start >= a - 1e-3 && box.start < b);
      const at = row.at ?? box.start + 0.4, verb = row.verb || 'none', stage = row.stage || (id % 2 ? 'ring' : 'table');
      const handAt = row.handAt ?? (verb === 'drop' || verb === 'pinch' || verb === 'hold' ? at : at + 0.5);
      const chEnd = window.GCAM?.cur?.chEnd ?? box.end, end = box.end - box.start, outAt = row.outAt ?? chEnd - 0.42;   // the hand leaves at its chapter's end; the object stays on the table
      const enter = row.enter || ({ drop: 'drop', pinch: 'slide', hold: 'pop', punch: 'pop' }[verb]) || ['flip', 'pop', 'slam'][id % 3];

      // object size: fit a box (fraction of the zone), keep aspect
      const o = st.obj, { cx, cy, ow, oh, sc, gy } = restGeom(row, o, z, full, id);
      const held = carriedOut(row);
      // collage-camera: once a carry has picked the object up (30-carry.js), it is no longer on the table
      const cyo = held ? (R().carries || []).find((x) => x.from === row.id) : null, gone = cyo && window.GCAM?.on() && t >= cyo.at - 1e-4;

      // everything stays inside the beat's band: in split layouts nothing may reach the caption strip or the face
      c.save(); if (!full) { c.beginPath(); c.rect(0, 0, W, z.y + z.h + 12); c.clip(); }
      // ---- stage (on first, it's furniture: hard cut in with the chapter, boils)
      if (stage === 'table') table(c, cx, gy, dark, id + 3, t, z.y + z.h);
      const kIn = ks(t, at);                                   // drawings since the object lands
      if (gone) return void c.restore();
      if (stage === 'ring') { P.ring(c, cx, cy, Math.max(ow, oh) * 0.64, ks(t, at - 2 / 12), id); P.sparks(c, cx, cy, Math.max(ow, oh) * 0.7, ks(t, at + 3 / 12), id + 1, 3); }

      // ---- object envelope
      let e;
      const sideH = row.from === 'left' ? -1 : 1;
      if (verb === 'hold') {                                    // held out on a palm: slides in from the side with the hand
        const k = ks(t, at); if (k < -4) e = null; else if (k < 0) { const u = (4 + k) / 4, q = 1 - (1 - u) ** 3; e = { dx: sideH * 900 * (1 - q), dy: 0, sx: 1, sy: 1, rot: sideH * 4 * DEG * (1 - u), moving: true }; } else { const r = [3, -1, 0][Math.min(k, 2)]; e = { dx: 0, dy: 0, sx: 1, sy: 1, rot: -sideH * r * DEG, moving: k < 2 }; }
      } else if (verb === 'drop') {                             // carried in by the hand, released, falls onto t = at
        const kH = ks(t, at - 0.75), kF = ks(t, at), lift = Math.max(120, cy - (z.y + 40 + oh / 2));
        if (kH < -3) e = null;
        else if (kF < -4) { const u = kH < 0 ? (3 + kH) / 3 : 1; e = { dx: 0, dy: -lift - (1 - u) * 700, sx: 1, sy: 1, rot: -3 * DEG, moving: kH < 1 }; }
        else { const u = kF < 0 ? (4 + kF) / 4 : 1, B = kF < 0 ? null : [[0, 1.07, 0.9], [-26, 0.98, 1.03], [-6, 1, 1], [0, 1, 1]][Math.min(kF, 3)];
          e = kF < 0 ? { dx: 0, dy: -lift * (1 - u * u), sx: 1, sy: 1, rot: -3 * DEG * (1 - u), moving: true } : { dx: 0, dy: B[0], sx: B[1], sy: B[2], rot: 0, moving: kF < 3 }; }
      } else e = objEnter(enter, kIn, id);
      if (!e) return void c.restore();
      // punch: the object jumps on the impact; press: squashes while pressed
      const kHit = ks(t, handAt);
      if (verb === 'punch' && kHit >= 0 && kHit < 4) { const J = [[18, -40, 6], [8, -18, -3], [-3, -4, 1], [0, 0, 0]][kHit]; e.dx += J[0] * (row.from === 'left' ? 1 : -1); e.dy += J[1]; e.rot += J[2] * DEG; e.moving = true; }
      if (verb === 'press' && kHit >= 0 && kHit < 4) { e.sy *= [0.93, 0.95, 0.99, 1][kHit]; e.sx *= [1.03, 1.02, 1, 1][kHit]; }
      // exit: card flip away, or flicked off by the hand
      let fl = null;
      if (verb === 'flick') { const kf = ks(t, outAt); if (kf >= 0) { if (kf > 4) return void c.restore(); fl = { dx: -1, k: kf }; e.dx -= [60, 260, 600, 1000, 1500][kf]; e.dy -= [20, 90, 160, 200, 220][kf]; e.rot -= kf * 22 * DEG; e.moving = true; } }
      else if (!held) { const f = P.cardFlip(ks(t, box.end - 4 / 12), true); if (!f) return void c.restore(); if (f.moving) { e.sx *= f.sx; e.rot += f.rot; e.moving = true; } }

      // punch impact: starburst behind the contact point, sparks
      const fromR = row.from !== 'left', contactX = cx + (fromR ? ow * 0.42 : -ow * 0.42), contactY = cy - oh * 0.05;
      if (verb === 'punch' && kHit >= 0 && kHit < 9) { P.starburst(c, contactX - (fromR ? 20 : -20), contactY + oh * 0.42, Math.max(170, oh * 0.5), kHit, id + 7, { n: 12 }); P.sparks(c, contactX, contactY - oh * 0.2, oh * 0.5, kHit + 1, id + 9, 3); }
      if (row.burst && verb !== 'punch') P.starburst(c, cx, cy, Math.max(ow, oh) * 0.72, kIn, id + 8, { n: 18 });

      // ---- the object (colour photo, white sticker edge, boils on its hold)
      const [jx, jy, jr] = P.jit(id, t, e.moving ? 2 : 1.4, 12);
      c.save(); c.translate(cx + e.dx + jx, cy + e.dy + jy + oh / 2); c.rotate(e.rot + jr); c.scale(e.sx * sc, e.sy * sc);
      P.shadow(c, e.moving ? 0.35 : 0.08, 0.3); c.drawImage(o, -o.width / 2, -o.height); c.restore(); P.noShadow(c);

      // ---- the hand performs the verb
      const Hh = st.hand;
      if (Hh && verb !== 'none') {
        const len = (row.handLen ?? (full ? 640 : 560));
        const objTop = cy + e.dy - oh / 2, side = fromR ? 1 : -1;
        let tx, ty, dir, kk, D = 900, outK = ks(t, outAt);
        if (verb === 'point' || verb === 'tap') { kk = ks(t, handAt); tx = cx + e.dx + side * (ow * 0.5 + 18); ty = cy + e.dy - oh * 0.12; dir = fromR ? PI : 0;
          if (verb === 'tap' && kk >= 0) { const tap = [0, 26, 0, 22, 0][Math.min(kk, 4)] || 0; tx += side * tap; } }
        else if (verb === 'press') { kk = ks(t, handAt); tx = cx + e.dx; ty = objTop + 14 + (kk >= 0 && kk < 3 ? [10, 8, 2][kk] : 0); dir = PI / 2; }
        else if (verb === 'punch') { kk = ks(t, handAt); tx = contactX + side * 30; ty = contactY; dir = fromR ? PI : 0; D = 700; if (kk >= 0 && kk < 3) tx -= side * [20, -6, 0][kk]; }
        else if (verb === 'drop') { kk = ks(t, at - 0.75); const kF = ks(t, at); tx = cx + e.dx; ty = (kF < -4 ? objTop + 10 : cy - Math.max(120, cy - (z.y + 40 + oh / 2)) - oh / 2 + 10); dir = PI / 2; if (kF >= -4) outK = Math.max(outK, kF + 1); }
        else if (verb === 'pinch') { kk = ks(t, at - 4 / 12); tx = cx + e.dx; ty = objTop + 12; dir = PI / 2; if (ks(t, at) >= 3) outK = Math.max(outK, ks(t, at) - 2); }
        else if (verb === 'hold') { kk = ks(t, at - 4 / 12); tx = cx + e.dx + sideH * ow * 0.1; ty = cy + e.dy + oh / 2 - 30; dir = sideH > 0 ? PI : 0; D = 0; }
        else if (verb === 'flick') { kk = ks(t, outAt - 0.35); tx = cx + side * (ow * 0.5 + 10); ty = cy + oh * 0.1; dir = fromR ? PI : 0; if (fl) { tx -= side * [10, 60, 90, 100, 100][fl.k]; } outK = ks(t, outAt + 4 / 12); }
        if (kk != null && kk >= -3) {
          // in: 3 drawings along -dir (fast), hold (boil), out: 3 drawings back (fast)
          let off = kk < 0 ? D * [0.75, 0.4, 0.12][kk + 3] : 0, moving = kk < 1;
          if (outK >= 0) { if (outK > 3) off = Infinity; else { off = (D || 900) * [0.12, 0.45, 0.9, 1.3][outK]; moving = true; } }
          if (off !== Infinity) drawHand(c, Hh, tx - Math.cos(dir) * off, ty - Math.sin(dir) * off, dir, len, { t, id: id + 11, moving });
        }
      }

      // ---- label strip under the object (2 drawings after it lands)
      if (row.label && kIn >= 2) {
        const ly = (stage === 'table' ? Math.min(gy + 46 + 62, z.y + z.h - 44) : Math.min(cy + oh / 2 + 70, z.y + z.h - 44)), [lx, lyj, lr] = P.jit(id + 5, t, 1.2, 12);
        const ef = held ? { sx: 1 } : P.cardFlip(ks(t, box.end - 4 / 12), true); if (!ef) return void c.restore();
        c.save(); c.translate(cx + lx, ly + lyj); c.rotate(-2.5 * DEG + lr); c.scale(ef.sx, 1);
        c.font = '400 60px "Bebas Neue"'; c.letterSpacing = '3px'; const txt = String(row.label).toUpperCase(), tw = c.measureText(txt).width;
        P.shadow(c, 0.1); P.tornStrip(c, tw + 60, 80, id + 6, 7); const yel = dark || stage === 'table'; c.fillStyle = yel ? P.YEL : '#141414'; c.fill(); P.noShadow(c);
        c.fillStyle = yel ? '#141414' : '#FAFAF7'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 3); c.restore();
      }
      c.restore(); void clamp; void end;
    },
  });
})();
