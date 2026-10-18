// grid-collage: story SET PIECES (pack-authoring §7.2) — persistent structures the beats hang on, instead of a new
// card per beat. All on the pack's 12 fps step, boiling, in its material language (paper, tape, B&W hands, one
// yellow accent; the board's red string is the only other colour).
//
//   gcBoard     the evidence board that GROWS across chapters (a reel-wide layer, compose.mjs). Each item is pinned
//               on its word — a B&W hand places it, a pushpin or tape holds it, red string draws from the item it
//               links to — and a camera pans / zooms across the board to frame the newest item, or pulls back for a
//               full-board reveal (row.views). Hidden on `face` layouts; clipped to the beat zone on `split`.
//   gcChat      a chat-window card (stylised, no brand UI) whose user bubbles type their prompt on its words.
//   gcCctv      a photo on a CCTV monitor: REC dot, running timestamp, scanlines, noise, a zoom box that steps in.
//   gcPriceTag  a photo with a paper price tag slapped on (starburst on impact).
//   gcTimeline  a dated strip: dates slap on, a marker hops along, a stamp can land on one date.
// The four item kinds are also board items (kind: chat | cctv | price | stamp | photo | object | note).
(() => {
  const P = window.GCC, { DEG, PI, hash } = P;
  const W = 1080, H = 1920, BW = 1000, BH = 1000;          // board world (units ≈ px at zoom 1)
  const R = () => window.REEL;
  const M = () => window.MOV;
  const K = (t) => Math.floor(t * 12 + 1e-4), ks = (t, t0) => K(t) - Math.round(t0 * 12), q = (t) => K(t) / 12;
  const layoutAt = (t) => { if (window.GCAM?.cur?.layout) return window.GCAM.cur.layout; let cur = R().layouts[0].layout; for (const l of R().layouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };
  const zoneAt = (t) => window.GCAM?.cur?.zone || R().geometry[layoutAt(t + 0.01)].zone || null;
  const seedOf = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 9973; };
  const clear = (c) => window.GCAM.clear(c);   // through the camera (01-cam.js)
  const INK = '#141414', PAPER = '#FAFAF7', STRING = '#B3261E';
  const MONO = (px, wt = 500) => `${wt} ${px}px "IBM Plex Mono"`;

  // ------------------------------------------------------------------ text helpers
  function wrap(c, text, maxW) {
    const words = String(text).split(/\s+/), lines = []; let cur = '';
    for (const w of words) { const tt = cur ? cur + ' ' + w : w; if (cur && c.measureText(tt).width > maxW) { lines.push(cur); cur = w; } else cur = tt; }
    if (cur) lines.push(cur); return lines;
  }
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  const scratch = P.off(4, 4).getContext('2d');

  // ------------------------------------------------------------------ pieces of the kit
  // pushpin seen from above: yellow head, highlight, short shadow; pops in over 2 drawings from k = 0
  function pushpin(c, x, y, k, seed) {
    if (k < 0) return;
    const s = [1.5, 1][Math.min(k, 1)], [jx, jy] = P.jit(seed, k / 12, 0.8, 12);
    c.save(); c.translate(x + jx, y + jy); c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(9, 11, 15, 9, 0.5, 0, 2 * PI); c.fill();
    c.fillStyle = P.YEL; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 15, 0, 2 * PI); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(-5, -5, 5, 0, 2 * PI); c.fill();
    c.restore();
  }
  function tape(c, x, y, w, rot, seed, t) {
    const [jx, jy, jr] = P.jit(seed, t, 0.8, 12);
    c.save(); c.translate(x + jx, y + jy); c.rotate(rot + jr); P.shadow(c, 0.05, 0.18);
    P.tornStrip(c, w, 46, seed, 5); c.fillStyle = 'rgba(232,222,196,.86)'; c.fill(); P.noShadow(c); c.restore();
  }
  // red string from a to b, drawn on over n drawings from k = 0, with a little sag
  function string(c, a, b, k, seed, n = 4) {
    if (k < 0) return;
    const u = Math.min(1, (k + 1) / n), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.07;
    const pt = (s) => [(1 - s) ** 2 * a[0] + 2 * (1 - s) * s * mx + s * s * b[0], (1 - s) ** 2 * a[1] + 2 * (1 - s) * s * my + s * s * b[1]];
    const [jx, jy] = P.jit(seed, k / 12, 0.6, 12);
    c.save(); c.translate(jx, jy); c.lineCap = 'round'; c.strokeStyle = STRING; c.lineWidth = 4; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 4; c.shadowOffsetY = 3;
    c.beginPath(); c.moveTo(a[0], a[1]); for (let i = 1; i <= 24 * u; i++) { const p = pt(i / 24); c.lineTo(p[0], p[1]); } c.stroke(); c.restore();
  }
  // Rubber stamp (double border, condensed caps, ink drop-outs; slams in over 3 drawings). The worn-ink holes are cut in an offscreen ink layer: cutting them on `c` (destination-out) punched
  // white holes through whatever was under the stamp (the board photo), which read as noise. `ink` for dark targets.
  function stampMark(c, text, x, y, rot, k, seed, size = 92, ink = INK) {
    if (k < 0) return;
    const s = [1.6, 1.18, 0.95, 1][Math.min(k, 3)];
    scratch.font = `400 ${size}px "Anton"`; scratch.letterSpacing = '4px';
    const tw = scratch.measureText(text.toUpperCase()).width, w = tw + 70, h = size * 1.35;
    const L = P.off(Math.ceil(w + 20), Math.ceil(h + 20)), ix = L.getContext('2d');
    ix.translate((w + 20) / 2, (h + 20) / 2); ix.strokeStyle = ix.fillStyle = ink;
    ix.lineWidth = 9; rrect(ix, -w / 2, -h / 2, w, h, 10); ix.stroke();
    ix.lineWidth = 3; rrect(ix, -w / 2 + 14, -h / 2 + 14, w - 28, h - 28, 6); ix.stroke();
    ix.font = `400 ${size}px "Anton"`; ix.letterSpacing = '4px'; ix.textAlign = 'center'; ix.textBaseline = 'middle'; ix.fillText(text.toUpperCase(), 0, 4);
    ix.globalCompositeOperation = 'destination-out';   // worn ink
    for (let i = 0; i < 70; i++) { ix.beginPath(); ix.arc((hash(seed, i) - 0.5) * w, (hash(seed + 1, i) - 0.5) * h, 1 + hash(seed + 2, i) * 4, 0, 2 * PI); ix.fill(); }
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.globalAlpha = k < 1 ? 0.75 : 0.92;
    c.drawImage(L, -(w + 20) / 2, -(h + 20) / 2); c.restore();
  }
  // a chat window: header, user bubbles typing on their words (3 characters per drawing), an assistant "…" bubble
  function chatLayout(item, w) {
    scratch.font = MONO(27);
    const bw = w * 0.84, pad = 22, lh = 38;
    const bubbles = (item.prompts || []).map((p) => { const lines = wrap(scratch, p.text, bw - 2 * pad); return { ...p, lines, h: lines.length * lh + 2 * pad - 6, w: Math.min(bw, Math.max(...lines.map((l) => scratch.measureText(l).width)) + 2 * pad) }; });
    const head = 64, gap = 20, reply = item.reply === false ? 0 : 74;
    const h = head + 26 + bubbles.reduce((a, b) => a + b.h + gap, 0) + reply + 18;
    return { bubbles, head, gap, reply, h, pad, lh };
  }
  function drawChat(c, item, L, t, w, seed) {
    const x0 = -w / 2, y0 = -L.h / 2;
    P.shadow(c, 0.08, 0.3); rrect(c, x0, y0, w, L.h, 22); c.fillStyle = PAPER; c.fill(); P.noShadow(c);
    c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#E9E8E3'; rrect(c, x0 + 2, y0 + 2, w - 4, L.head - 2, 20); c.fill(); c.fillStyle = INK; c.fillRect(x0, y0 + L.head, w, 3);
    [0, 1, 2].forEach((i) => { c.beginPath(); c.arc(x0 + 34 + i * 26, y0 + L.head / 2, 8, 0, 2 * PI); c.fillStyle = i === 0 ? P.YEL : '#BDBCB6'; c.fill(); });
    c.font = MONO(22, 600); c.fillStyle = '#55554F'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(item.title || 'NEW CHAT', x0 + w - 26, y0 + L.head / 2 + 1);
    let y = y0 + L.head + 26, typedAll = true, lastEnd = -1;
    for (const b of L.bubbles) {
      const at = b.at ?? item.at ?? 0, n = Math.max(0, Math.floor((q(t) - at) * 36)), total = b.lines.join(' ').length;
      if (q(t) < at - 1e-6) { typedAll = false; break; }
      const bx = x0 + w - 24 - b.w;
      P.shadow(c, 0.02, 0.2); rrect(c, bx, y, b.w, b.h, 18); c.fillStyle = INK; c.fill(); P.noShadow(c);
      c.font = MONO(27); c.fillStyle = PAPER; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      let left = n, cx = bx + L.pad, cy = y + L.pad + 24, caret = null;
      for (const ln of b.lines) { const part = ln.slice(0, Math.max(0, left)); if (part) c.fillText(part, cx, cy); if (left <= ln.length) { caret = [cx + c.measureText(part).width + 2, cy]; left = -1; break; } left -= ln.length + 1; cy += L.lh; }
      if (n < total) { typedAll = false; if (caret && K(t) % 6 < 4) { c.fillStyle = P.YEL; c.fillRect(caret[0], caret[1] - 24, 14, 30); } }
      lastEnd = at + total / 36; y += b.h + L.gap;
      if (n < total) break;
    }
    if (L.reply && typedAll && q(t) >= lastEnd + 0.3) {          // the assistant starts "typing": three dots stepping
      const by = y, bx = x0 + 24; rrect(c, bx, by, 132, 58, 18); c.fillStyle = '#E2E1DC'; c.fill();
      [0, 1, 2].forEach((i) => { const up = (K(t) + 3 - i) % 4 === 0 ? -7 : 0; c.beginPath(); c.arc(bx + 34 + i * 32, by + 30 + up, 8, 0, 2 * PI); c.fillStyle = '#6C6B66'; c.fill(); });
    }
  }
  // CCTV monitor: bezel, greyscale screen with scanlines + noise, REC dot, running timestamp, a zoom box that steps in
  function cctvLayout(img, w) { const sw = w - 44, sh = img ? sw * img.height / img.width : sw * 0.7; return { sw, sh, h: sh + 44 + 50 }; }
  function drawCctv(c, item, L, t, w, seed, grey) {
    const x0 = -w / 2, y0 = -L.h / 2, sx = x0 + 22, sy = y0 + 22;
    P.shadow(c, 0.1, 0.35); rrect(c, x0, y0, w, L.h, 22); c.fillStyle = '#1B1B1B'; c.fill(); P.noShadow(c);
    c.fillStyle = '#2A2A2A'; c.fillRect(x0 + w / 2 - 70, y0 + L.h - 30, 140, 12);
    c.save(); c.beginPath(); c.rect(sx, sy, L.sw, L.sh); c.clip();
    if (grey) {
      const z = item.zoom, kz = z ? ks(t, (z.at ?? item.at ?? 0) + 4 / 12) : -1, u = kz < 0 ? 0 : Math.min(1, (kz + 1) / 4), ez = M() ? M().ease.expoInOut(u) : u;
      const r = z ? Math.max(0.08, z.r || 0.2) : 0.5, cw = grey.width * (1 + (2 * r - 1) * ez), ch = cw * L.sh / L.sw;
      const cxp = z ? grey.width * (0.5 + ((z.u ?? 0.5) - 0.5) * ez) : grey.width / 2, cyp = z ? grey.height * (0.5 + ((z.v ?? 0.5) - 0.5) * ez) : grey.height / 2;
      c.drawImage(grey, cxp - cw / 2, cyp - ch / 2, cw, ch, sx, sy, L.sw, L.sh);
      if (z && ks(t, z.at ?? item.at ?? 0) >= 0) {                 // the box: yellow corner brackets on the region, then the screen
        const bx = u > 0 ? sx + 30 : sx + L.sw * ((z.u ?? 0.5) - r), by = u > 0 ? sy + 30 : sy + L.sh * ((z.v ?? 0.5) - r * L.sw / L.sh), bw = u > 0 ? L.sw - 60 : L.sw * 2 * r, bh = u > 0 ? L.sh - 60 : L.sw * 2 * r;
        c.strokeStyle = P.YEL; c.lineWidth = 6; const e = Math.min(bw, bh) * 0.22;
        for (const [px, py, dx, dy] of [[bx, by, 1, 1], [bx + bw, by, -1, 1], [bx, by + bh, 1, -1], [bx + bw, by + bh, -1, -1]]) { c.beginPath(); c.moveTo(px + dx * e, py); c.lineTo(px, py); c.lineTo(px, py + dy * e); c.stroke(); }
      }
    } else { c.fillStyle = '#333'; c.fillRect(sx, sy, L.sw, L.sh); }
    c.globalAlpha = 0.16; c.fillStyle = '#000'; for (let y = sy; y < sy + L.sh; y += 5) c.fillRect(sx, y, L.sw, 2);
    c.globalAlpha = 0.22; const k = K(t); c.drawImage(P.I.grain, (hash(k, 7) * 300) | 0, (hash(k, 8) * 300) | 0, 200, 200 * L.sh / L.sw, sx, sy, L.sw, L.sh); c.globalAlpha = 1;
    c.font = MONO(24, 600); c.textBaseline = 'top'; c.textAlign = 'left';
    if (K(t) % 12 < 7) { c.fillStyle = '#E5372B'; c.beginPath(); c.arc(sx + 28, sy + 30, 10, 0, 2 * PI); c.fill(); }
    c.fillStyle = '#F2F2EC'; c.fillText('REC', sx + 46, sy + 17);
    c.textAlign = 'right'; c.fillText(item.cam || 'CAM 04', sx + L.sw - 18, sy + 17);
    if (item.stamp) {                                               // a running clock: seconds tick with the reel
      const m = String(item.stamp).match(/^(.*?)(\d{1,2}):(\d{2}):(\d{2})$/); let s = item.stamp;
      if (m) { const base = +m[2] * 3600 + +m[3] * 60 + +m[4] + Math.max(0, Math.floor(t - (item.at ?? 0))); const hh = Math.floor(base / 3600) % 24, mm = Math.floor(base / 60) % 60, ss = base % 60; s = `${m[1]}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`; }
      c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(s, sx + 18, sy + L.sh - 14);
    }
    c.restore();
  }
  // a paper price tag on a string; k = drawings since the slap
  function drawTag(c, value, sub, k, seed, w = 250) {
    const h = w * 0.52, e = P.slap(k / 12, 0); if (!e) return;
    c.save(); c.scale(e.s, e.s); P.shadow(c, e.lift, 0.36);
    c.beginPath(); c.moveTo(-w / 2 + h * 0.42, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2 + h * 0.42, h / 2); c.lineTo(-w / 2, 0); c.closePath();
    c.fillStyle = PAPER; c.fill(); P.noShadow(c); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(-w / 2 + h * 0.36, 0, 11, 0, 2 * PI); c.fillStyle = '#C9C8C2'; c.fill(); c.stroke();
    let size = h * 0.72; c.font = `400 ${size}px "Anton"`; while (c.measureText(value).width > w - h * 0.62 && size > 30) { size -= 4; c.font = `400 ${size}px "Anton"`; }
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(value, h * 0.2, sub ? -h * 0.08 : 3);
    if (sub) { let fs = Math.round(h * 0.24); c.font = `700 ${fs}px "Caveat"`; while (c.measureText(sub).width > w - h * 0.6 && fs > 14) { fs -= 2; c.font = `700 ${fs}px "Caveat"`; } c.fillText(sub, h * 0.2, h * 0.3); }
    c.restore();
  }
  // timeline: line, dated label strips slapped on their words, a marker hopping between dates, an optional stamp
  function drawTimeline(c, tl, t, x0, y, w, seed) {
    const items = tl.items || [], n = items.length; if (!n) return;
    const xs = items.map((_, i) => x0 + 60 + (w - 120) * (n === 1 ? 0.5 : i / (n - 1)));
    const kFirst = ks(t, items[0].at ?? 0); if (kFirst < -1) return;
    c.save(); c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = 'round';
    const reach = Math.min(1, (kFirst + 2) / 4); c.beginPath(); c.moveTo(x0 + 30, y); c.lineTo(x0 + 30 + (w - 60) * reach, y); c.stroke(); c.restore();
    let cur = -1;
    items.forEach((it, i) => {
      const k = ks(t, it.at ?? 0); if (k < 0) return; cur = i;
      c.save(); c.fillStyle = INK; c.beginPath(); c.arc(xs[i], y, 9, 0, 2 * PI); c.fill(); c.restore();
      const e = P.slap(k / 12, 0); if (!e) return; const [jx, jy, jr] = P.jit(seed + i, t, 1, 12), up = i % 2 ? 1 : -1;
      c.save(); c.translate(xs[i] + jx, y + up * 58 + jy); c.rotate((i % 2 ? 2 : -2.5) * DEG + jr); c.scale(e.s, e.s);
      c.font = '400 40px "Bebas Neue"'; c.letterSpacing = '2px'; const s = String(it.date).toUpperCase(), tw = c.measureText(s).width;
      P.shadow(c, e.lift, 0.3); P.tornStrip(c, tw + 34, 54, seed + 30 + i, 5); c.fillStyle = INK; c.fill(); P.noShadow(c);
      c.fillStyle = PAPER; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 3);
      if (it.text) { c.font = '700 34px "Caveat"'; c.fillStyle = INK; c.letterSpacing = '0px'; c.fillText(it.text, 0, up * 50 + (up < 0 ? -2 : 4)); }
      c.restore();
    });
    if (cur >= 0) {                                                // the marker hops to the newest date
      const kk = ks(t, items[cur].at ?? 0), from = cur ? xs[cur - 1] : xs[0], u = Math.min(1, (kk + 1) / 4);
      const mx = from + (xs[cur] - from) * u, my = y - 4 - Math.sin(u * PI) * 70 * (cur ? 1 : 0);
      c.save(); c.translate(mx, my - 26); c.fillStyle = P.YEL; c.strokeStyle = INK; c.lineWidth = 4;
      c.beginPath(); c.moveTo(0, 22); c.lineTo(-17, -6); c.lineTo(17, -6); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    if (tl.stamp) { const k = ks(t, tl.stamp.at ?? 0), i = Math.min(n - 1, tl.stamp.index ?? n - 1), sx = Math.min(xs[i], x0 + w - 190); stampMark(c, tl.stamp.text || 'DONE', sx - 40, y - 118, -9 * DEG, k, seed + 77, 48); }
  }

  // ------------------------------------------------------------------ item geometry + entrances (board)
  async function prepItem(it, H0) {
    const st = { it };
    try {
      if (it.kind === 'photo' || it.kind === 'cctv') { if (it.src) { const im = await P.load(it.src); st.img = im; if (it.kind === 'cctv') { const g = P.off(im.width, im.height), x = g.getContext('2d'); x.filter = 'grayscale(1) contrast(1.25) brightness(0.95)'; x.drawImage(im, 0, 0); st.grey = g; } } }
      if (it.kind === 'object' && it.src) { st.img = P.rimmed(P.trim(await P.load(it.src)), 7); }
    } catch (e) { console.warn('gcBoard item', it.id, e.message); }
    const w = (it.w ?? 0.36) * BW;
    if (it.kind === 'photo') { const im = st.img, ih = im ? w * im.height / im.width : w * 0.75; st.box = { w: w + 36, h: ih + 36 + (it.label ? 64 : 0), ih }; }
    else if (it.kind === 'object') { const im = st.img, ih = im ? w * im.height / im.width : w; st.box = { w, h: ih + (it.label ? 80 : 0), ih }; }
    else if (it.kind === 'chat') { st.L = chatLayout(it, w); st.box = { w, h: st.L.h }; }
    else if (it.kind === 'cctv') { st.L = cctvLayout(st.img, w); st.box = { w, h: st.L.h + (it.label ? 60 : 0) }; }
    else if (it.kind === 'note') { scratch.font = '700 46px "Caveat"'; st.lines = wrap(scratch, it.text || '', w - 50); st.box = { w, h: st.lines.length * 52 + 60 }; }
    else if (it.kind === 'price') st.box = { w: (it.w ?? 0.26) * BW, h: (it.w ?? 0.26) * BW * 0.52 };
    else if (it.kind === 'stamp') st.box = { w: 300, h: 130 };
    else st.box = { w, h: w };
    void H0; return st;
  }
  // where an item sits (world centre); price / stamp items sit on their target unless given x / y
  function posOf(st, all) {
    const it = st.it;
    if ((it.kind === 'price' || it.kind === 'stamp') && it.target && (it.x == null || it.y == null)) {
      const tg = all.find((s) => s.it.id === it.target);
      if (tg) { const [tx, ty] = posOf(tg, all); return it.kind === 'price' ? [tx + tg.box.w * 0.34, ty - tg.box.h * 0.32] : [tx, ty + tg.box.h * 0.05]; }
    }
    return [(it.x ?? 0.5) * BW, (it.y ?? 0.5) * (st.BH || BH)];
  }
  const ENTERS = ['place', 'flip', 'drop', 'place', 'slap'];
  // entrance envelope in world units; k = drawings since `at`
  function enterOf(kind, k, side) {
    if (kind === 'flip') { const f = P.cardFlip(k); return f ? { dx: 0, dy: 0, sx: f.sx, s: 1, rot: f.rot, moving: f.moving, hand: false } : null; }
    if (kind === 'slap') { const e = P.slap(k / 12, 0, 3); return e ? { dx: 0, dy: 0, sx: 1, s: e.s, rot: 0, moving: k < 2, lift: e.lift, hand: false } : null; }
    if (kind === 'drop') { if (k < -4) return null; if (k < 0) { const u = (4 + k) / 4; return { dx: 0, dy: -900 * (1 - u * u), sx: 1, s: 1, rot: (1 - u) * 5 * DEG, moving: true, hand: false }; } const B = [[0, 1.05], [-18, 0.99], [-4, 1], [0, 1]][Math.min(k, 3)]; return { dx: 0, dy: B[0], sx: 1, s: B[1], rot: 0, moving: k < 3, hand: false }; }
    // place: a hand carries it in diagonally from above (4 drawings), presses it on, lets go
    if (k < -4) return null;
    if (k < 0) { const u = (4 + k) / 4, e = 1 - (1 - u) ** 3; return { dx: side * 700 * (1 - e), dy: -650 * (1 - e), sx: 1, s: 1 + 0.06 * (1 - u), rot: side * 7 * DEG * (1 - u), moving: true, hand: true }; }
    return { dx: 0, dy: 0, sx: 1, s: k === 0 ? 0.97 : 1, rot: 0, moving: k < 2, hand: k < 6 };
  }

  function drawItem(c, st, all, t, pinT) {
    const it = st.it, at = it.at ?? 0, k = ks(t, at), id = seedOf(it.id), side = hash(id, 3) < 0.5 ? -1 : 1;
    const kind = it.enter || (it.kind === 'price' || it.kind === 'stamp' ? 'slap' : ENTERS[(st.index ?? 0) % ENTERS.length]);
    if (it.kind === 'stamp') { const [x, y] = posOf(st, all); stampMark(c, it.text || 'STAMP', x, y, (it.rot ?? -10) * DEG, k, id, it.size ?? 76, it.ink); return; }
    if (it.kind === 'price') {
      if (k < -1) return; const [x, y] = posOf(st, all), tg = all.find((s) => s.it.id === it.target);
      if (tg && k >= 0) { const [tx, ty] = posOf(tg, all); string(c, [x - st.box.w * 0.34, y], [tx + tg.box.w * 0.18, ty - tg.box.h / 2 + 18], k, id + 4, 3); }
      if (k >= 0 && k < 6) P.starburst(c, x, y, st.box.w * 0.62, k, id + 9, { n: 14, hold: 5 });
      c.save(); c.translate(x, y); c.rotate((it.rot ?? -12) * DEG); drawTag(c, it.value || '$', it.sub, k, id, st.box.w); c.restore(); return;
    }
    const e = enterOf(kind, k, side); if (!e) return;
    const [x, y] = posOf(st, all), [jx, jy, jr] = P.jit(id, t, e.moving ? 2 : 1.1, 12), rot = (it.rot ?? (hash(id, 1) * 8 - 4)) * DEG;
    const bw = st.box.w, bh = st.box.h;
    c.save(); c.translate(x + e.dx + jx, y + e.dy + jy); c.rotate(rot + e.rot + jr); c.scale(e.sx * e.s, e.s);
    if (it.kind === 'photo') {                                       // a print with a white border, label in the margin
      P.shadow(c, e.moving ? 0.4 : 0.1, 0.34); c.fillStyle = PAPER; c.fillRect(-bw / 2, -bh / 2, bw, bh); P.noShadow(c);
      if (st.img) c.drawImage(st.img, -bw / 2 + 18, -bh / 2 + 18, bw - 36, st.box.ih);
      if (it.label) { c.font = '700 46px "Caveat"'; c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.label, 0, bh / 2 - 34); }
    } else if (it.kind === 'object') {
      if (st.img) { P.shadow(c, e.moving ? 0.4 : 0.1, 0.3); c.drawImage(st.img, -bw / 2, -bh / 2, bw, st.box.ih); P.noShadow(c); }
      if (it.label) { c.font = '400 44px "Bebas Neue"'; c.letterSpacing = '2px'; const s = it.label.toUpperCase(), tw = c.measureText(s).width;
        c.save(); c.translate(0, bh / 2 - 34); c.rotate(-2 * DEG); P.tornStrip(c, tw + 36, 58, id + 6, 5); c.fillStyle = P.YEL; c.fill(); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 3); c.restore(); }
    } else if (it.kind === 'chat') drawChat(c, it, st.L, t, bw, id);
    else if (it.kind === 'cctv') { c.save(); c.translate(0, it.label ? -30 : 0); drawCctv(c, it, st.L, t, bw, id, st.grey); c.restore();
      if (it.label) { c.font = '700 44px "Caveat"'; c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.label, 0, bh / 2 - 22); } }
    else if (it.kind === 'note') { P.shadow(c, 0.1, 0.3); P.cutQuad(c, bw, bh, id, 5); c.fillStyle = '#FFFDF2'; c.fill(); P.noShadow(c);
      c.strokeStyle = 'rgba(80,120,190,.35)'; c.lineWidth = 2; for (let yy = -bh / 2 + 44; yy < bh / 2; yy += 52) { c.beginPath(); c.moveTo(-bw / 2 + 14, yy + 10); c.lineTo(bw / 2 - 14, yy + 10); c.stroke(); }
      c.font = '700 46px "Caveat"'; c.fillStyle = INK; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; st.lines.forEach((ln, i) => c.fillText(ln, -bw / 2 + 26, -bh / 2 + 52 + i * 52)); }
    c.restore();
    // fastening: a pushpin (prints, cards, notes) or tape (cut-out objects), one drawing after the landing
    // chat windows and monitors carry text across their top edge: pin them at the top-left corner instead
    const pinXY = it.kind === 'chat' || it.kind === 'cctv' ? [x + jx - bw / 2 + 30, y + jy - bh / 2 + 16] : [x + jx, y + jy - bh / 2 + (it.kind === 'photo' ? 8 : 22)];
    if (it.kind === 'object') { tape(c, x - bw * 0.25, y - bh / 2 + 10, Math.min(170, bw * 0.4), -18 * DEG, id + 2, t); }
    else pushpin(c, pinXY[0], pinXY[1], k - 1, id + 1);
    st.pin = pinXY; void pinT;
    // the placing hand pinches the top corner on the side the piece arrives from
    return { hand: e.hand, k, x: x + e.dx + side * bw * 0.32, y: y + e.dy - bh / 2 + 18, side };
  }

  // ------------------------------------------------------------------ the board (reel-wide layer)
  // row: {start, until, h? (board height, world units; width 1000), items[...], views?[{at, focus: 'all' | [ids]}],
//       timeline?, hand?: {src, tip?, angle?}}
  function corkTile() {
    const c = P.off(512, 512), x = c.getContext('2d'), d = x.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) { const n = hash(i, 17) * 0.22 + hash(i >> 2, 23) * 0.12; d.data[i * 4] = 178 * (0.82 + n); d.data[i * 4 + 1] = 136 * (0.82 + n); d.data[i * 4 + 2] = 92 * (0.8 + n); d.data[i * 4 + 3] = 255; }
    x.putImageData(d, 0, 0);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${hash(i, 5) < 0.5 ? '70,48,26' : '230,200,150'},${0.15 + hash(i, 6) * 0.25})`; x.beginPath(); x.arc(hash(i, 7) * 512, hash(i, 8) * 512, 1 + hash(i, 9) * 3, 0, 2 * PI); x.fill(); }
    return c;
  }
  let CORK = null;
  function drawBoardBg(c, x0, y0, w, h, t, seed) {
    if (!CORK) CORK = c.createPattern(corkTile(), 'repeat');
    const [jx, jy] = P.jit(seed, t, 1, 12);
    c.save(); c.translate(jx, jy);
    P.shadow(c, 0.15, 0.35); c.fillStyle = '#3B2A1C'; c.fillRect(x0 - 26, y0 - 26, w + 52, h + 52); P.noShadow(c);   // wooden frame
    c.fillStyle = CORK; c.fillRect(x0, y0, w, h);
    const g = c.createRadialGradient(x0 + w / 2, y0 + h / 2, w * 0.2, x0 + w / 2, y0 + h / 2, w * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = g; c.fillRect(x0, y0, w, h);
    c.restore();
  }

  MG.scene('gcBoard', {
    async preload() { await P.base(); await document.fonts.load('700 46px "Caveat"'); return {}; },
    async prepare(el, row) {
      let hand = null;
      if (row.hand?.src) { try { const im = await P.load(row.hand.src), tr = P.trim(im); hand = { grey: P.greyHand(tr), ...window.GCO.measureHand(tr, row.hand) }; } catch (e) { console.warn('gcBoard hand', e.message); } }
      const items = await Promise.all((row.items || []).map((it) => prepItem(it, hand)));
      const bh = row.h || BH;                                     // board height in world units (width is always 1000)
      items.forEach((s, i) => { s.index = i; s.BH = bh; });
      const tlH = row.timeline ? 190 : 0, worldH = bh + tlH;
      // camera events: frame each newly pinned item (arrive just before its word), plus the storyboard's views
      const bbox = (sts) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of sts) { const [x, y] = posOf(s, items); x0 = Math.min(x0, x - s.box.w / 2); x1 = Math.max(x1, x + s.box.w / 2); y0 = Math.min(y0, y - s.box.h / 2); y1 = Math.max(y1, y + s.box.h / 2); } return { x0, y0, x1, y1 }; };
      const ev = [];
      const allBox = { x0: -30, y0: -30, x1: BW + 30, y1: worldH + 10 };
      ev.push({ t: row.start, box: items.length ? bbox([items[0]]) : allBox, pad: 1.45 });
      for (const s of items) { if (s.it.camera === false) continue; const tg = s.it.target ? items.filter((o) => o.it.id === s.it.target || o === s) : [s]; ev.push({ t: (s.it.at ?? 0) - 0.55, box: bbox(tg), pad: s.it.pad ?? 1.45 }); }
      for (const v of row.views || []) ev.push({ t: v.at, box: v.focus === 'all' ? allBox : bbox(items.filter((s) => v.focus.includes(s.it.id))), pad: v.pad ?? 1.08, hold: true });
      ev.sort((a, b) => a.t - b.t);
      return { items, hand, ev, worldH, bh };
    },
    draw(c, tw, row, box, _s, est) {
      clear(c);
      const t = tw + box.start, world = window.GCAM?.on(); if (!est || t < row.start - 1e-6 || (!world && t >= (row.until ?? 1e9))) return;
      // collage-camera: the board stays on the table after its last chapter, frozen on its final framing
      const tb = world ? Math.min(t, (row.until ?? 1e9) - 0.05) : t;
      const lay = layoutAt(tb); if (lay === 'face' || lay === 'close' || lay === 'phone') return;
      const z = zoneAt(tb); if (!z) return;
      // camera: the latest event's frame, eased in over 6 drawings from the one before
      const fitS = (b, pad) => Math.min(2.6, Math.min(z.w / ((b.x1 - b.x0) * pad), z.h / ((b.y1 - b.y0) * pad)));
      const camOf = (e) => ({ x: (e.box.x0 + e.box.x1) / 2, y: (e.box.y0 + e.box.y1) / 2, s: fitS(e.box, e.pad) });
      let i = 0; while (i + 1 < est.ev.length && est.ev[i + 1].t <= tb + 1e-6) i++;
      const A = camOf(est.ev[Math.max(0, i - 1)]), B = camOf(est.ev[i]), u = i === 0 ? 1 : Math.min(1, Math.max(0, (q(tb) - est.ev[i].t) / 0.5)), e = M() ? M().ease.expoInOut(u) : u;
      const cam = { x: A.x + (B.x - A.x) * e, y: A.y + (B.y - A.y) * e, s: Math.exp(Math.log(A.s) + (Math.log(B.s) - Math.log(A.s)) * e) };
      // the board arrives (slapped on over 3 drawings) and flips away on its last 4
      const kIn = ks(t, row.start), kOut = world ? -1 : ks(t, (row.until ?? 1e9) - 4 / 12), f = kOut >= 0 ? P.cardFlip(kOut, true) : null;
      if (kOut >= 0 && !f) return;
      const sIn = kIn < 3 ? [1.25, 1.08, 0.98][Math.max(0, kIn)] : 1;
      c.save(); c.beginPath(); c.rect(z.x, z.y, z.w, z.h); c.clip();
      c.translate(z.x + z.w / 2, z.y + z.h / 2); if (f) { c.scale(f.sx, 1); c.rotate(f.rot); } c.scale(cam.s * sIn, cam.s * sIn); c.translate(-cam.x, -cam.y);
      drawBoardBg(c, -10, -10, BW + 20, est.worldH + 20, t, 31);
      // strings first (under the pieces), then the pieces in order, then the hand on top
      for (const s of est.items) { const it = s.it; if (!it.link || ['price', 'stamp'].includes(it.kind)) continue; const fr = est.items.find((o) => o.it.id === it.link); if (!fr || !fr.pin) continue;
        const k = ks(t, (it.at ?? 0) + 2 / 12); if (k >= 0) { const [x, y] = posOf(s, est.items); string(c, fr.pin, [x, y - s.box.h / 2 + 22], k, seedOf(it.id) + 40, 5); } }
      let hand = null;
      for (const s of est.items) { if (ks(t, s.it.at ?? 0) < -5) continue; const h = drawItem(c, s, est.items, t); if (h && h.hand) hand = h; }
      if (row.timeline) drawTimeline(c, row.timeline, t, 0, est.bh + 95, BW, 61);
      if (hand && est.hand) {                                        // the hand that placed the newest piece, pinching its top edge
        // fingers point down-and-in along the piece's flight path; leaves the way it came over 3 drawings
        const out = hand.k >= 3 ? Math.min(3, hand.k - 2) : 0, off = [0, 220, 520, 950][out], dir = Math.atan2(0.65, -hand.side * 0.7);
        window.GCO.drawHand(c, est.hand, hand.x - Math.cos(dir) * off, hand.y - Math.sin(dir) * off, dir, 400, { t, id: 91, moving: hand.k < 1 || out > 0 });
      }
      c.restore();
    },
  });

  // ------------------------------------------------------------------ standalone chapter blocks
  // row times are reel seconds; box = the chapter window. Each draws centred in the chapter's zone.
  function inZone(c, box, fn) { const z = zoneAt(box.start); c.save(); c.beginPath(); c.rect(z.x, z.y, z.w, z.h); c.clip(); fn(z); c.restore(); }   // the zone is inside the platform safe box: clip to it exactly
  const envIn = (t, at, kind, id) => enterOf(kind, ks(t, at), hash(id, 3) < 0.5 ? -1 : 1);
  const outFlip = (t, box) => P.cardFlip(ks(t, box.end - 4 / 12), true);

  // chat: {prompts[{text, at}], title?, reply?, at?} — the window lands on `at` (default: 0.35 s before the first prompt)
  MG.scene('gcChat', {
    async preload() { await P.base(); return {}; },
    draw(c, tw, row, box) {
      clear(c); const t = tw + box.start, id = seedOf(row.id || 'chat');
      inZone(c, box, (z) => {
        const w = Math.min(z.w * 0.9, 860), L = chatLayout(row, w), at = row.at ?? (row.prompts?.[0]?.at ?? box.start + 0.4) - 0.35;
        const e = envIn(t, at, row.enter || 'slap', id), f = outFlip(t, box); if (!e || !f) return;
        c.translate(z.x + z.w / 2, z.y + z.h / 2); c.rotate((row.rot ?? -1.5) * DEG + f.rot); c.scale(f.sx * e.s * e.sx, e.s);
        const [jx, jy] = P.jit(id, t, 1.2, 12); c.translate(jx + e.dx, jy + e.dy); drawChat(c, row, L, t, w, id);
      });
    },
  });
  // cctv: {src (image), stamp?, cam?, at, zoom?{u, v, r, at}, label?}
  MG.scene('gcCctv', {
    async preload() { await P.base(); return {}; },
    async prepare(el, row) { const st = {}; try { if (row.src) { const im = await P.load(row.src); const g = P.off(im.width, im.height), x = g.getContext('2d'); x.filter = 'grayscale(1) contrast(1.25) brightness(0.95)'; x.drawImage(im, 0, 0); st.grey = g; st.img = im; } } catch (e) { console.warn('gcCctv', e.message); } return st; },
    draw(c, tw, row, box, _s, est) {
      clear(c); const t = tw + box.start, id = seedOf(row.id || 'cctv');
      inZone(c, box, (z) => {
        const w = Math.min(z.w * 0.94, 900), L = cctvLayout(est?.img, w), at = row.at ?? box.start + 0.3;
        const e = envIn(t, at, row.enter || 'flip', id), f = outFlip(t, box); if (!e || !f) return;
        c.translate(z.x + z.w / 2, z.y + z.h / 2 - (row.label ? 30 : 0)); c.rotate((row.rot ?? 1.2) * DEG + f.rot + e.rot); c.scale(f.sx * e.sx * e.s, e.s);
        const [jx, jy] = P.jit(id, t, 1.2, 12); c.translate(jx, jy); drawCctv(c, row, L, t, w, id, est?.grey);
        if (row.label && ks(t, at) >= 2) { c.save(); c.translate(0, L.h / 2 + 46); c.rotate(-2 * DEG); c.font = '400 52px "Bebas Neue"'; c.letterSpacing = '3px'; const s = row.label.toUpperCase(), tw2 = c.measureText(s).width;
          P.tornStrip(c, tw2 + 50, 72, id + 6, 6); c.fillStyle = INK; c.fill(); c.fillStyle = PAPER; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 3); c.restore(); }
      });
    },
  });
  // price tag: {value, sub?, src? (the thing it is slapped on), at, photoAt?}
  MG.scene('gcPriceTag', {
    async preload() { await P.base(); await document.fonts.load('700 46px "Caveat"'); return {}; },
    async prepare(el, row) { const st = {}; try { if (row.src) st.img = await P.load(row.src); } catch (e) { console.warn('gcPriceTag', e.message); } return st; },
    draw(c, tw, row, box, _s, est) {
      clear(c); const t = tw + box.start, id = seedOf(row.id || 'price'), f = outFlip(t, box); if (!f) return;
      inZone(c, box, (z) => {
        const cx = z.x + z.w / 2, cy = z.y + z.h * 0.46, at = row.at ?? box.start + 1, pAt = row.photoAt ?? Math.min(at - 0.6, box.start + 0.3);
        let tx = cx + z.w * 0.24, ty = cy - z.h * 0.2;
        if (est?.img) { const e = envIn(t, pAt, row.enter || 'flip', id); if (e) { const im = est.img, w = Math.min(z.w * 0.66, im.width * 2), h = w * im.height / im.width, bw = w + 36, bh = h + 36;
          c.save(); c.translate(cx + e.dx, cy + e.dy); c.rotate(-3 * DEG + e.rot + f.rot); c.scale(f.sx * e.sx * e.s, e.s); const [jx, jy] = P.jit(id, t, 1.2, 12); c.translate(jx, jy);
          P.shadow(c, 0.1, 0.3); c.fillStyle = PAPER; c.fillRect(-bw / 2, -bh / 2, bw, bh); P.noShadow(c); c.drawImage(im, -bw / 2 + 18, -bh / 2 + 18, w, h); c.restore();
          tx = cx + bw * 0.36; ty = cy - bh * 0.34; } }
        const k = ks(t, at); if (k < 0) return;
        const half = (row.size ?? 330) * 0.56; tx = Math.min(tx, z.x + z.w - half); ty = Math.max(ty, z.y + half * 0.6);   // keep the whole tag in frame
        if (k < 6) P.starburst(c, tx, ty, 190, k, id + 9, { n: 14, hold: 5 });
        c.save(); c.translate(tx, ty); c.rotate((row.rot ?? -12) * DEG); c.scale(f.sx, 1); drawTag(c, row.value || '$', row.sub, k, id, row.size ?? 330); c.restore();
      });
    },
  });
  // timeline: {items[{date, text?, at}], stamp?{index, text, at}, title?}
  MG.scene('gcTimeline', {
    async preload() { await P.base(); await document.fonts.load('700 46px "Caveat"'); return {}; },
    draw(c, tw, row, box) {
      clear(c); const t = tw + box.start, id = seedOf(row.id || 'timeline'), f = outFlip(t, box); if (!f) return;
      inZone(c, box, (z) => { c.translate(z.x + z.w / 2, 0); c.scale(f.sx, 1); c.translate(-(z.x + z.w / 2), 0); drawTimeline(c, row, t, z.x, z.y + z.h * 0.52, z.w, id); });
    },
  });

  // clip: {src (sprite sheet: frames left→right, top→bottom, offset by pad px), frames, cols, fw, fh, pad?, at, label?, tag?, rot?, w?, enter?,
  // loop?, zoom?{from, to, u?, v?}} — real footage as a stop-motion print: one frame per drawing (the pack's 12 fps),
  // white border, two tape strips, an optional blinking tag ("LIVE"); holds its last frame when it runs out (or loops).
  MG.scene('gcClip', {
    async preload() { await P.base(); return {}; },
    async prepare(el, row) { const st = {}; try { if (row.src) st.img = await P.load(row.src); } catch (e) { console.warn('gcClip', e.message); } return st; },
    draw(c, tw, row, box, _s, est) {
      clear(c); const t = tw + box.start, id = seedOf(row.id || 'clip'), f = outFlip(t, box); if (!f || !est?.img) return;
      inZone(c, box, (z) => {
        const at = row.at ?? box.start + 0.2, e = envIn(t, at, row.enter || 'slap', id); if (!e) return;
        const ar = row.fw / row.fh, maxH = z.h * 0.9 - (row.label ? 80 : 0);
        let w = z.w * (row.w ?? 0.9), h = w / ar; if (h > maxH) { h = maxH; w = h * ar; }
        const n = Math.max(0, K(t) - Math.round(at * 12)), fi = row.loop ? n % row.frames : Math.min(n, row.frames - 1);
        const pd = row.pad ?? 0, sx = pd + (fi % row.cols) * row.fw, sy = pd + Math.floor(fi / row.cols) * row.fh;
        const zm = row.zoom ? row.zoom.from + (row.zoom.to - row.zoom.from) * Math.min(1, n / row.frames) : 1;
        const cw = row.fw / zm, ch = row.fh / zm, ox = (row.fw - cw) * (row.zoom?.u ?? 0.5), oy = (row.fh - ch) * (row.zoom?.v ?? 0.5);
        c.translate(z.x + z.w / 2 + e.dx, z.y + z.h / 2 - (row.label ? 34 : 0) + e.dy); c.rotate((row.rot ?? -1.5) * DEG + e.rot + f.rot); c.scale(f.sx * e.sx * e.s, e.s);
        const [jx, jy] = P.jit(id, t, 1.2, 12); c.translate(jx, jy);
        const b = 16, bw = w + 2 * b, bh = h + 2 * b;
        P.shadow(c, 0.1, 0.3); c.fillStyle = PAPER; c.fillRect(-bw / 2, -bh / 2, bw, bh); P.noShadow(c);
        c.save(); c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip(); c.drawImage(est.img, sx + ox, sy + oy, cw, ch, -w / 2, -h / 2, w, h); c.restore();
        tape(c, -bw * 0.3, -bh / 2, 150, -0.22, id + 3, t); tape(c, bw * 0.3, -bh / 2, 150, 0.18, id + 4, t);
        // collage-camera: while the camera fills the frame with this footage, its tag and label stay out of the shot (safe box)
        const camZ = window.GCAM?.on() ? window.GCAM.state(t).z : 1;
        if (row.tag && camZ < 1.3) {
          c.save(); c.font = MONO(30, 600); const s = row.tag.toUpperCase(), tw2 = c.measureText(s).width;
          c.fillStyle = 'rgba(0,0,0,.66)'; rrect(c, -w / 2 + 18, -h / 2 + 18, tw2 + 70, 50, 8); c.fill();
          if (K(t) % 12 < 8) { c.fillStyle = '#E5322D'; c.beginPath(); c.arc(-w / 2 + 44, -h / 2 + 43, 10, 0, 2 * PI); c.fill(); }
          c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(s, -w / 2 + 62, -h / 2 + 45); c.restore();
        }
        if (row.label && n >= 2 && camZ < 1.3) { c.save(); c.translate(0, bh / 2 + 44); c.rotate(-2 * DEG); c.font = '400 52px "Bebas Neue"'; c.letterSpacing = '3px'; const s = row.label.toUpperCase(), tw2 = c.measureText(s).width;
          P.tornStrip(c, tw2 + 50, 72, id + 6, 6); c.fillStyle = INK; c.fill(); c.fillStyle = PAPER; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 3); c.restore(); }
      });
    },
  });

  // ------------------------------------------------------------------ prints: one to three photos side by side
  // {items[{src, label?, at, enter?, rot?, mark?: 'tick'|'cross', markAt?, stamp?{text, at, ink?, size?, rot?}}]} —
  // screenshots / frames as white-bordered prints, fitted to one height across the zone; each lands on its `at`,
  // a label strip under it, a ticked yellow disc or a red cross on its corner on `markAt`, a stamp on `stamp.at`.
  function markGlyph(c, kind, x, y, k) {
    if (k < 0) return; const s = [1.5, 1.1, 1][Math.min(k, 2)];
    c.save(); c.translate(x, y); c.scale(s, s); P.shadow(c, 0.05, 0.25);
    c.fillStyle = kind === 'cross' ? PAPER : P.YEL; c.beginPath(); c.arc(0, 0, 58, 0, 2 * PI); c.fill(); P.noShadow(c);
    c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 15;
    if (kind === 'cross') { c.strokeStyle = '#E5322D'; c.beginPath(); c.moveTo(-26, -26); c.lineTo(26, 26); c.moveTo(26, -26); c.lineTo(-26, 26); c.stroke(); }
    else { c.strokeStyle = INK; c.beginPath(); c.moveTo(-28, 2); c.lineTo(-8, 24); c.lineTo(30, -22); c.stroke(); }
    c.restore();
  }
  function labelStrip(c, text, y, seed) {
    c.save(); c.translate(0, y); c.rotate(-2 * DEG); c.font = '400 52px "Bebas Neue"'; c.letterSpacing = '3px'; const s = text.toUpperCase(), tw2 = c.measureText(s).width;
    P.tornStrip(c, tw2 + 50, 72, seed, 6); c.fillStyle = INK; c.fill(); c.fillStyle = PAPER; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 3); c.restore();
  }
  MG.scene('gcPrints', {
    async preload() { await P.base(); return {}; },
    async prepare(el, row) { const imgs = []; for (const it of row.items || []) { try { imgs.push(it.src ? await P.load(it.src) : null); } catch (e) { console.warn('gcPrints', e.message); imgs.push(null); } } return { imgs }; },
    draw(c, tw, row, box, _s, est) {
      clear(c); const t = tw + box.start, id = seedOf(row.id || 'prints'), f = outFlip(t, box); if (!f || !est) return;
      inZone(c, box, (z) => {
        const items = row.items || [], n = items.length, b = 14, gap = 56, lab = 96;
        const ars = items.map((_, i) => est.imgs[i] ? est.imgs[i].width / est.imgs[i].height : 1);
        const H = Math.min(z.h - lab - 70, (z.w * 0.92 - gap * (n - 1) - 2 * b * n) / ars.reduce((a, x) => a + x, 0), row.maxH ?? 1e9);
        const ws = ars.map((a) => a * H), tot = ws.reduce((a, w) => a + w + 2 * b, 0) + gap * (n - 1);
        let x0 = z.x + z.w / 2 - tot / 2; const cy = z.y + (z.h - lab) / 2 + 20;
        items.forEach((it, i) => {
          const w = ws[i], bw = w + 2 * b, bh = H + 2 * b, cx = x0 + bw / 2; x0 += bw + gap;
          const iid = id + 131 * (i + 1), at = it.at ?? box.start + 0.2, e = envIn(t, at, it.enter || (i % 2 ? 'slap' : 'flip'), iid); if (!e) return;
          c.save(); c.translate(cx + e.dx, cy + e.dy); c.rotate((it.rot ?? (i % 2 ? 2 : -2.5)) * DEG + e.rot + f.rot); c.scale(f.sx * e.sx * e.s, e.s);
          const [jx, jy] = P.jit(iid, t, 1.2, 12); c.translate(jx, jy);
          P.shadow(c, e.moving ? 0.35 : 0.1, 0.3); c.fillStyle = PAPER; c.fillRect(-bw / 2, -bh / 2, bw, bh); P.noShadow(c);
          if (est.imgs[i]) c.drawImage(est.imgs[i], -w / 2, -H / 2, w, H);
          tape(c, 0, -bh / 2, 150, i % 2 ? 0.12 : -0.16, iid + 3, t);
          if (it.label && ks(t, at) >= 2) labelStrip(c, it.label, bh / 2 + 46, iid + 6);
          if (it.mark) markGlyph(c, it.mark, bw / 2 - 30, bh / 2 - 60, ks(t, it.markAt ?? at + 0.5));
          if (it.stamp) stampMark(c, it.stamp.text, 0, it.stamp.y ?? 0, (it.stamp.rot ?? -10) * DEG, ks(t, it.stamp.at), iid + 9, it.stamp.size ?? 60, it.stamp.ink);
          c.restore();
        });
      });
    },
  });

  // ------------------------------------------------------------------ power-off: the phone's "slide to power off" screen
  // {at, slideAt, slideEnd, offAt, label?, labelAt?} — a drawn phone screen as a print (no footage of it exists): the
  // slider knob steps across between slideAt and slideEnd (one step per drawing), then the screen cuts to black on offAt.
  function powerGlyph(c, x, y, r, col) {
    c.save(); c.strokeStyle = col; c.lineWidth = r * 0.22; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r, -PI / 2 + 0.75, -PI / 2 - 0.75 + 2 * PI); c.stroke();
    c.beginPath(); c.moveTo(x, y - r * 1.25); c.lineTo(x, y - r * 0.2); c.stroke(); c.restore();
  }
  MG.scene('gcPowerOff', {
    async preload() { await P.base(); return {}; },
    draw(c, tw, row, box) {
      clear(c); const t = tw + box.start, id = seedOf(row.id || 'poweroff'), f = outFlip(t, box); if (!f) return;
      inZone(c, box, (z) => {
        const at = row.at ?? box.start + 0.1, e = envIn(t, at, row.enter || 'slap', id); if (!e) return;
        const lab = row.label ? 90 : 0, sh = Math.min(z.h - lab - 60, 900), sw = Math.min(z.w * 0.8, sh * 1.05), b = 16, bw = sw + 2 * b, bh = sh + 2 * b;
        c.translate(z.x + z.w / 2 + e.dx, z.y + (z.h - lab) / 2 + 14 + e.dy); c.rotate((row.rot ?? -1.5) * DEG + e.rot + f.rot); c.scale(f.sx * e.sx * e.s, e.s);
        const [jx, jy] = P.jit(id, t, 1.2, 12); c.translate(jx, jy);
        P.shadow(c, e.moving ? 0.35 : 0.1, 0.3); c.fillStyle = PAPER; c.fillRect(-bw / 2, -bh / 2, bw, bh); P.noShadow(c);
        c.save(); c.beginPath(); c.rect(-sw / 2, -sh / 2, sw, sh); c.clip();
        const off = row.offAt != null && t >= row.offAt;
        if (off) { c.fillStyle = '#000'; c.fillRect(-sw / 2, -sh / 2, sw, sh); }
        else {
          const g = c.createLinearGradient(-sw / 2, -sh / 2, sw / 2, sh / 2); g.addColorStop(0, '#16112b'); g.addColorStop(0.55, '#3b2f73'); g.addColorStop(1, '#6d5fb5'); c.fillStyle = g; c.fillRect(-sw / 2, -sh / 2, sw, sh);
          c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-sw / 2, sh * (0.1 + i * 0.2)); c.bezierCurveTo(-sw * 0.1, sh * (-0.2 + i * 0.2), sw * 0.1, sh * (0.4 + i * 0.1), sw / 2, sh * (-0.3 + i * 0.25)); c.stroke(); }
          c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(-sw / 2, -sh / 2, sw, sh);                                // the dimmed power-off backdrop
          c.fillStyle = '#fff'; c.font = '600 30px "IBM Plex Mono"'; c.textBaseline = 'middle'; c.fillText('11:12', -sw / 2 + 34, -sh / 2 + 36);
          const pw = sw - 70, ph = Math.min(130, sh * 0.23), px = -pw / 2, py = -sh / 2 + sh * 0.2, r = ph / 2 - 9;
          c.fillStyle = 'rgba(255,255,255,.3)'; rrect(c, px, py, pw, ph, ph / 2); c.fill();
          const n = Math.max(1, Math.round(((row.slideEnd ?? at + 1) - (row.slideAt ?? at + 0.3)) * 12)), u = Math.min(1, Math.max(0, ks(t, row.slideAt ?? at + 0.3) / n)), ue = 1 - (1 - u) ** 2;
          c.save(); c.globalAlpha = Math.max(0, 1 - ue * 1.6); c.fillStyle = '#fff'; c.font = `400 ${Math.round(ph * 0.46)}px "Bebas Neue"`; c.letterSpacing = '2px'; c.textAlign = 'center'; c.fillText('SLIDE TO POWER OFF', px + pw / 2 + ph * 0.4, py + ph / 2 + 2); c.restore();
          const kx = px + 9 + r + ue * (pw - 18 - 2 * r), ky = py + ph / 2;
          c.fillStyle = 'rgba(255,255,255,.55)'; rrect(c, px + 4, py + 4, kx - px + r, ph - 8, (ph - 8) / 2); c.fill();
          c.fillStyle = '#fff'; c.beginPath(); c.arc(kx, ky, r, 0, 2 * PI); c.fill(); powerGlyph(c, kx, ky + 3, r * 0.42, '#E5322D');
          const cy2 = sh / 2 - sh * 0.2; c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(0, cy2, 46, 0, 2 * PI); c.fill();
          c.strokeStyle = '#fff'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-14, cy2 - 14); c.lineTo(14, cy2 + 14); c.moveTo(14, cy2 - 14); c.lineTo(-14, cy2 + 14); c.stroke();
          c.fillStyle = '#fff'; c.font = '500 26px "IBM Plex Mono"'; c.textAlign = 'center'; c.fillText('Cancel', 0, cy2 + 76);
        }
        c.restore();
        tape(c, -bw * 0.3, -bh / 2, 150, -0.2, id + 3, t); tape(c, bw * 0.3, -bh / 2, 150, 0.16, id + 4, t);
        if (row.label && t >= (row.labelAt ?? at + 0.2)) labelStrip(c, row.label, bh / 2 + 46, id + 6);
      });
    },
  });

  // ------------------------------------------------------------------ browser: a too-good-to-be-true download page
  // {at, url, title, sub?, badgeAt?, buttonAt?, button?, stamp?{text, at, ink?}, crossAt?} — a browser card (no brand
  // UI): the address types on, the headline, a fake five-star badge pops on badgeAt, the DOWNLOAD button pulses from
  // buttonAt, a red stamp slams across on stamp.at, a red cross lands on the button on crossAt.
  MG.scene('gcBrowser', {
    async preload() { await P.base(); return {}; },
    draw(c, tw, row, box) {
      clear(c); const t = tw + box.start, id = seedOf(row.id || 'browser'), f = outFlip(t, box); if (!f) return;
      inZone(c, box, (z) => {
        const at = row.at ?? box.start + 0.1, e = envIn(t, at, row.enter || 'slap', id); if (!e) return;
        const w = Math.min(z.w * 0.94, 860), h = Math.min(z.h * 0.86, 900);
        c.translate(z.x + z.w / 2 + e.dx, z.y + z.h / 2 + e.dy); c.rotate((row.rot ?? 1.5) * DEG + e.rot + f.rot); c.scale(f.sx * e.sx * e.s, e.s);
        const [jx, jy] = P.jit(id, t, 1.2, 12); c.translate(jx, jy);
        const L = -w / 2, T = -h / 2, bar = 96;
        P.shadow(c, e.moving ? 0.35 : 0.1, 0.3); c.fillStyle = PAPER; rrect(c, L, T, w, h, 22); c.fill(); P.noShadow(c);
        c.lineWidth = 5; c.strokeStyle = INK; rrect(c, L, T, w, h, 22); c.stroke();
        c.fillStyle = '#E4E4DF'; rrect(c, L + 2.5, T + 2.5, w - 5, bar, 20); c.fill(); c.fillRect(L + 2.5, T + bar - 20, w - 5, 22);
        c.beginPath(); c.moveTo(L, T + bar); c.lineTo(L + w, T + bar); c.stroke();
        ['#141414', '#141414', '#141414'].forEach((col, i) => { c.beginPath(); c.arc(L + 40 + i * 34, T + bar / 2, 11, 0, 2 * PI); c.lineWidth = 4; c.stroke(); });
        c.fillStyle = '#fff'; rrect(c, L + 150, T + 22, w - 180, bar - 44, (bar - 44) / 2); c.fill(); c.lineWidth = 3; c.stroke();
        const url = row.url || 'free-download.site', nch = Math.min(url.length, Math.max(0, ks(t, at) * 3));
        c.fillStyle = INK; c.font = MONO(28); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(url.slice(0, nch) + (nch < url.length && K(t) % 2 ? '|' : ''), L + 180, T + bar / 2 + 1);
        // headline + sub
        c.textAlign = 'center'; c.font = '400 92px "Anton"'; c.letterSpacing = '1px';
        const lines = wrap(c, (row.title || 'FREE DOWNLOAD').toUpperCase(), w - 90); let y = T + bar + 92;
        for (const ln of lines) { c.fillText(ln, 0, y); y += 104; }
        if (row.sub) { c.font = '400 50px "Bebas Neue"'; c.letterSpacing = '3px'; c.fillStyle = '#555'; c.fillText(row.sub.toUpperCase(), 0, y - 20); y += 50; }
        // badge
        const kb = ks(t, row.badgeAt ?? at + 0.6), by = y + 50;
        if (kb >= 0) { c.save(); c.translate(0, by); c.scale(...(kb < 2 ? [[1.4, 1.4], [1.08, 1.08]][kb] : [1, 1])); P.starburst(c, -250, 0, 80, Math.min(kb, 3), id + 2, { n: 12 });
          c.fillStyle = P.YEL; c.font = '400 64px "Anton"'; c.letterSpacing = '6px'; c.fillText('★★★★★', 20, 0);
          c.fillStyle = INK; c.font = MONO(26, 600); c.letterSpacing = '0px'; c.fillText(row.badge || '4.9 · 2,000,000 downloads', 20, 52); c.restore(); }
        // button
        const kn = ks(t, row.buttonAt ?? at + 1), btnY = h / 2 - 150, pulse = kn >= 0 ? (K(t) % 6 < 3 ? 1.07 : 1) : 1;
        c.save(); c.translate(0, btnY); c.scale(pulse, pulse); P.shadow(c, 0.05, 0.3); c.fillStyle = P.YEL; rrect(c, -290, -62, 580, 124, 62); c.fill(); P.noShadow(c);
        c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); c.fillStyle = INK; c.font = '400 70px "Anton"'; c.letterSpacing = '4px'; c.fillText((row.button || '⬇ DOWNLOAD').toUpperCase(), 0, 4); c.restore();
        if (row.crossAt != null) markGlyph(c, 'cross', 270, btnY - 40, ks(t, row.crossAt));
        if (row.stamp) stampMark(c, row.stamp.text, 0, row.stamp.y ?? -40, (row.stamp.rot ?? -14) * DEG, ks(t, row.stamp.at), id + 9, row.stamp.size ?? 150, row.stamp.ink ?? '#E5322D');
      });
    },
  });

  window.GCS = { drawChat, chatLayout, drawCctv, cctvLayout, drawTag, drawTimeline, stampMark, pushpin, string, tape };
})();

// ---------------------------------------------------------------- collage-camera: the speaker as a cut-out reporter
// {sheet (transparent sprite sheet from tools/reporter-sheet.sh), frames, cols, fw, fh, from (reel s of frame 0), at,
//  side? 'left'|'right', h? (fraction of the zone height, default 0.46), x? (zone fraction of the centre)} — the
// background-removed speaker standing in the collage world on a torn newsprint ledge, lip-synced at 12 fps (one frame
// per drawing), white scissor rim like every cut-out; pops up from the ledge on `at`.
(() => {
  const P = window.GCC, { DEG } = P, W = 1080, H = 1920;
  const K = (t) => Math.floor(t * 12 + 1e-4);
  const zoneAt0 = (t) => window.GCAM?.cur?.zone || window.REEL.geometry.full.zone;
  const clear = (c) => window.GCAM.clear(c);
  MG.scene('gcReporter', {
    async preload() { await P.base(); return {}; },
    async prepare(el, row) { const st = {}; try { if (row.src) { st.img = P.rimmed(await P.load(row.src), 5); } } catch (e) { console.warn('gcReporter', e.message); } return st; },
    draw(c, tw, row, box, _s, est) {
      clear(c); if (!est?.img) return;
      const t = tw + box.start, z = zoneAt0(t), at = row.at ?? box.start + 0.2, k = K(t) - Math.round(at * 12);
      if (k < -1) return;
      const dh = z.h * (row.h ?? 0.46), dw = dh * row.fw / row.fh, right = row.side !== 'left';
      const cx = z.x + z.w * (row.x ?? (right ? 1 : 0)) + (row.x != null ? 0 : (right ? -dw / 2 - 10 : dw / 2 + 10)), base = z.y + z.h;
      const pop = k < 0 ? 0.35 : k < 3 ? [0.6, 1.06, 0.98][k] : 1;
      const fi = Math.max(0, Math.min(row.frames - 1, K(t) - Math.round(row.from * 12))), p = est.img.pad || 0;
      const sx = p + (fi % row.cols) * row.fw - p, sy = p + Math.floor(fi / row.cols) * row.fh - p;
      const [jx, jy, jr] = P.jit(4242, t, 1.1, 12);
      c.save(); c.beginPath(); c.rect(z.x - 4, z.y, z.w + 8, z.h + 2); c.clip();
      c.translate(cx + jx, base + jy); c.rotate((right ? 1.5 : -1.5) * DEG + jr); c.scale(1, pop);
      P.shadow(c, 0.15, 0.3);
      c.drawImage(est.img, sx, sy, row.fw + 2 * p, row.fh + 2 * p, -dw / 2 - p * dh / row.fh, -dh - p * dh / row.fh, dw + 2 * p * dh / row.fh, dh + 2 * p * dh / row.fh);
      P.noShadow(c); c.restore();
      // the torn newsprint ledge it stands behind (hides the flat cut at the chest)
      c.save(); c.translate(cx + jx * 0.5, base - 22); c.rotate((right ? -2 : 2) * DEG);
      P.shadow(c, 0.1, 0.3); P.tornStrip(c, dw + 70, 64, 4243, 7); c.fillStyle = P.PAT.news; c.fill(); P.noShadow(c);
      c.fillStyle = 'rgba(246,246,242,.45)'; c.fill(); c.restore();
    },
  });
})();
