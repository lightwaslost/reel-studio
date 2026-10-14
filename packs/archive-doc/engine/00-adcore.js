// archive-doc engine core → window.ADC. Written for this pack from a reference documentary edit (a Pinterest-found
// Hedy Lamarr motion piece; analysed, nothing copied). Its language: off-white film paper, faint patent drawings,
// everything ticking ON 3s (10 fps inside 30 fps, grain included), eased moves sampled at that step, one accent red.
// All drawing is procedural; no texture files. Every function is a pure function of time (seeded noise only).
(() => {
  const PI = Math.PI;
  const FPS = 10;                                            // the animation step: on 3s at 30 fps
  const K = (t) => Math.floor(t * FPS + 1e-4);
  const ST = (t) => K(t) / FPS;                              // stepped time
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
  const easeInOut = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  function hash(a, b = 0) { let h = (a * 374761393 + b * 668265263 + 1013904223) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const off = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  const INK = '#1b1814', RED = '#c8281f', PAPER = '#ebe7de';
  const F = { serif: '"Instrument Serif", serif', type: '"Special Elite", monospace', hand: '"Caveat", cursive', sans: '"Inter", "Helvetica Neue", Arial, sans-serif' };

  // ---------------------------------------------------------------- film paper (cached once per size)
  const paperCache = new Map();
  function paperTile(w, h) {
    const k = w + 'x' + h; if (paperCache.has(k)) return paperCache.get(k);
    const c = off(w, h), x = c.getContext('2d'), r = rng(11);
    x.fillStyle = PAPER; x.fillRect(0, 0, w, h);
    // soft blotches + fibres
    for (let i = 0; i < 90; i++) { const gx = r() * w, gy = r() * h, gr = 60 + r() * 220; const g = x.createRadialGradient(gx, gy, 0, gx, gy, gr);
      const a = 0.025 + r() * 0.03, light = r() < 0.5; g.addColorStop(0, light ? `rgba(255,255,250,${a})` : `rgba(120,105,85,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); }
    x.strokeStyle = 'rgba(90,80,65,0.05)'; x.lineWidth = 1;
    for (let i = 0; i < 700; i++) { const fx = r() * w, fy = r() * h, a = r() * PI, l = 4 + r() * 18; x.beginPath(); x.moveTo(fx, fy); x.quadraticCurveTo(fx + Math.cos(a) * l * 0.5 + r() * 3, fy + Math.sin(a) * l * 0.5, fx + Math.cos(a) * l, fy + Math.sin(a) * l); x.stroke(); }
    paperCache.set(k, c); return c;
  }
  const paper = (c, w = c.canvas.width, h = c.canvas.height) => c.drawImage(paperTile(w, h), 0, 0);

  // ---------------------------------------------------------------- faint patent / blueprint drawing (cached per seed)
  const patentCache = new Map();
  function patentDrawing(w, h, seed) {
    const k = w + 'x' + h + ':' + seed; if (patentCache.has(k)) return patentCache.get(k);
    const c = off(w, h), x = c.getContext('2d'), r = rng(seed);
    x.strokeStyle = INK; x.fillStyle = INK; x.lineWidth = 1.6;
    x.strokeRect(14, 14, w - 28, h - 28);
    // a machine-ish elevation: stacked boxes, a shaft, gears, hatching, numbered leaders
    const cx = w * (0.35 + r() * 0.3), base = h * 0.78;
    let y = base;
    for (let i = 0; i < 4; i++) { const bw = w * (0.18 + r() * 0.3), bh = h * (0.06 + r() * 0.09); x.strokeRect(cx - bw / 2, y - bh, bw, bh);
      if (r() < 0.6) { x.save(); x.beginPath(); x.rect(cx - bw / 2, y - bh, bw, bh); x.clip(); x.lineWidth = 0.8; for (let d = -bh; d < bw; d += 9) { x.beginPath(); x.moveTo(cx - bw / 2 + d, y); x.lineTo(cx - bw / 2 + d + bh, y - bh); x.stroke(); } x.restore(); }
      y -= bh; }
    for (let i = 0; i < 3; i++) { const gx = w * (0.15 + r() * 0.7), gy = h * (0.2 + r() * 0.35), gr = 20 + r() * 50; x.beginPath(); x.arc(gx, gy, gr, 0, 2 * PI); x.stroke(); x.beginPath(); x.arc(gx, gy, gr * 0.35, 0, 2 * PI); x.stroke();
      for (let t = 0; t < 12; t++) { const a = t / 12 * 2 * PI; x.beginPath(); x.moveTo(gx + Math.cos(a) * gr, gy + Math.sin(a) * gr); x.lineTo(gx + Math.cos(a) * (gr + 7), gy + Math.sin(a) * (gr + 7)); x.stroke(); } }
    x.font = `22px ${F.serif}`; x.lineWidth = 0.9;
    for (let i = 0; i < 9; i++) { const px = w * (0.1 + r() * 0.8), py = h * (0.15 + r() * 0.7), lx = px + (r() - 0.5) * 160, ly = py + (r() - 0.5) * 120;
      x.beginPath(); x.moveTo(px, py); x.lineTo(lx, ly); x.stroke(); x.fillText(String(10 + Math.floor(r() * 80)), lx + 4, ly); }
    x.font = `italic 30px ${F.serif}`; x.fillText('Fig. ' + (1 + (seed % 7)), 34, h - 34);
    patentCache.set(k, c); return c;
  }
  function patent(c, x, y, w, h, seed = 3, alpha = 0.16) { c.save(); c.globalAlpha = alpha; c.drawImage(patentDrawing(Math.round(w), Math.round(h), seed), x, y); c.restore(); }

  // ---------------------------------------------------------------- grain + flicker + vignette, ticking at 10 fps
  const grainTiles = [];
  function grainTile(i) {
    if (grainTiles[i]) return grainTiles[i];
    const s = 256, c = off(s, s), x = c.getContext('2d'), id = x.createImageData(s, s), r = rng(101 + i);
    for (let p = 0; p < s * s; p++) { const v = r() * 255, a = r() < 0.5 ? 26 + r() * 40 : 0; id.data[p * 4] = v; id.data[p * 4 + 1] = v; id.data[p * 4 + 2] = v; id.data[p * 4 + 3] = a; }
    x.putImageData(id, 0, 0); grainTiles[i] = c; return c;
  }
  // `hole` = {x, y, w, h} kept clean (the face is never grained or tinted)
  function film(c, t, hole = null, strength = 1) {
    const W = c.canvas.width, H = c.canvas.height, k = K(t);
    c.save();
    if (hole) { c.beginPath(); c.rect(0, 0, W, H); c.rect(hole.x + hole.w, hole.y, -hole.w, hole.h); c.clip('evenodd'); }
    const tile = grainTile(k % 6), ox = Math.floor(hash(k, 1) * 256), oy = Math.floor(hash(k, 2) * 256);
    c.globalAlpha = 0.55 * strength; c.globalCompositeOperation = 'overlay';
    for (let y = -oy; y < H; y += 256) for (let x = -ox; x < W; x += 256) c.drawImage(tile, x, y);
    c.globalCompositeOperation = 'source-over';
    // flicker: a tiny exposure wobble per step
    const fl = (hash(k, 7) - 0.5) * 0.05 * strength; c.globalAlpha = Math.abs(fl); c.fillStyle = fl > 0 ? '#fffdf6' : '#1a1610'; c.fillRect(0, 0, W, H);
    // vignette
    c.globalAlpha = 0.5 * strength; const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,30,20,0.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // a couple of dust specks per step
    c.globalAlpha = 0.6 * strength; c.fillStyle = INK;
    for (let i = 0; i < 3; i++) if (hash(k, 20 + i) < 0.5) { c.beginPath(); c.arc(hash(k, 30 + i) * W, hash(k, 40 + i) * H, 1 + hash(k, 50 + i) * 2.2, 0, 2 * PI); c.fill(); }
    c.restore();
  }

  // ---------------------------------------------------------------- word-by-word italic serif (centred, wrapping)
  // words: [{w, at}] (absolute s) · each word appears on its step, half-exposed for one step first.
  function words(c, list, cx, y, t, { size = 64, italic = true, color = INK, maxW = 900, lh = 1.15, accent = null } = {}) {
    c.save(); c.font = `${italic ? 'italic ' : ''}400 ${size}px ${F.serif}`; c.textBaseline = 'alphabetic';
    const sp = c.measureText(' ').width, lines = []; let cur = [], w = 0;
    for (const it of list) { const ww = c.measureText(it.w).width; if (cur.length && w + sp + ww > maxW) { lines.push({ cur, w }); cur = []; w = 0; } w += (cur.length ? sp : 0) + ww; cur.push({ ...it, ww }); }
    if (cur.length) lines.push({ cur, w });
    const st = ST(t);
    lines.forEach((ln, li) => { let x = cx - ln.w / 2; const yy = y + li * size * lh;
      for (const it of ln.cur) { const a = st >= it.at + 0.1 - 1e-6 ? 1 : st >= it.at - 1e-6 ? 0.45 : 0;
        if (a) { c.globalAlpha = a; c.fillStyle = accent && accent.includes(it.w.toLowerCase().replace(/[^a-z]/g, '')) ? RED : color; c.fillText(it.w, x, yy); }
        x += it.ww + sp; } });
    c.restore(); return lines.length * size * lh;
  }

  // ---------------------------------------------------------------- typewriter caps with a blinking block cursor
  function typewriter(c, text, x, y, t, t0, { size = 46, color = INK, cps = 24, cursor = true, maxW = 900 } = {}) {
    const st = ST(t); if (st < t0) return 0;
    const n = Math.min(text.length, Math.floor((st - t0) * cps + 1));
    c.save(); c.font = `${size}px ${F.type}`; c.fillStyle = color; c.textBaseline = 'alphabetic';
    // wrap on words by width
    const out = []; let line = '';
    for (const word of text.slice(0, n).split(' ')) { const tryL = line ? line + ' ' + word : word; if (line && c.measureText(tryL).width > maxW) { out.push(line); line = word; } else line = tryL; }
    out.push(line);
    out.forEach((l, i) => c.fillText(l, x, y + i * size * 1.25));
    const done = n >= text.length, blink = Math.floor(st * 2) % 2 === 0;
    if (cursor && (!done || blink)) { const lw = c.measureText(out[out.length - 1]).width; c.fillStyle = RED; c.fillRect(x + lw + 4, y + (out.length - 1) * size * 1.25 - size * 0.8, 4, size * 0.95); }
    c.restore(); return out.length * size * 1.25;
  }

  // ---------------------------------------------------------------- handwritten annotation + curved arrow (draws on over 4 steps)
  function annotate(c, text, tx, ty, ax, ay, t, t0, { size = 78, color = INK, bend = 0.35, align = 'center' } = {}) {
    const st = ST(t); if (st < t0) return;
    const k = K(t) - Math.round(t0 * FPS), u = clamp((k + 1) / 4), j = (hash(K(t), 5) - 0.5) * 1.6;
    c.save(); c.font = `600 ${size}px ${F.hand}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
    c.shadowColor = color === INK ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 2;
    c.fillText(text, tx + j, ty);
    // arrow from just past the text toward the tip, bowed
    const sx = tx + (align === 'center' ? 0 : align === 'left' ? c.measureText(text).width / 2 : -c.measureText(text).width / 2), sy = ty + size * 0.6;
    const mx = (sx + ax) / 2 + (ay - sy) * bend, my = (sy + ay) / 2 - (ax - sx) * bend;
    c.strokeStyle = color; c.lineWidth = 6; c.lineCap = 'round';
    const N = 24, upto = Math.floor(N * u); c.beginPath();
    for (let i = 0; i <= upto; i++) { const s = i / N, x = (1 - s) * (1 - s) * sx + 2 * (1 - s) * s * mx + s * s * ax, y = (1 - s) * (1 - s) * sy + 2 * (1 - s) * s * my + s * s * ay; i ? c.lineTo(x + j * 0.5, y) : c.moveTo(x, y); }
    c.stroke();
    if (u >= 1) { const dx = ax - mx, dy = ay - my, a = Math.atan2(dy, dx); c.beginPath(); c.moveTo(ax - Math.cos(a - 0.5) * 22, ay - Math.sin(a - 0.5) * 22); c.lineTo(ax, ay); c.lineTo(ax - Math.cos(a + 0.5) * 22, ay - Math.sin(a + 0.5) * 22); c.stroke(); }
    c.restore();
  }

  // ---------------------------------------------------------------- red archival stamp (slams in over 2 steps, distressed ink)
  function stamp(c, text, x, y, t, t0, { size = 92, rot = -0.08, color = RED, sub = null } = {}) {
    const st = ST(t); if (st < t0) return false;
    const k = K(t) - Math.round(t0 * FPS), s = k === 0 ? 1.35 : k === 1 ? 0.97 : 1, a = k === 0 ? 0.55 : 0.92;
    // the stamp is inked on its own sheet (distress knocks holes in the ink only, never in what's underneath)
    const key = text + '|' + sub + '|' + size + '|' + color;
    if (!stampCache.has(key)) {
      const m = off(10, 10).getContext('2d'); m.font = `${size}px ${F.type}`;
      const w = m.measureText(text).width + size * 0.8, h = size * (sub ? 1.95 : 1.45), cv = off(w + 20, h + 20), x2 = cv.getContext('2d');
      x2.translate(cv.width / 2, cv.height / 2); x2.font = `${size}px ${F.type}`;
      x2.strokeStyle = color; x2.fillStyle = color; x2.lineWidth = 7; x2.strokeRect(-w / 2, -h / 2, w, h); x2.lineWidth = 2.5; x2.strokeRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24);
      x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(text, 0, sub ? -size * 0.18 : 4);
      if (sub) { x2.font = `${size * 0.32}px ${F.type}`; x2.fillText(sub, 0, size * 0.55); }
      x2.globalCompositeOperation = 'destination-out'; x2.globalAlpha = 0.85; const r = rng(77);
      for (let i = 0; i < 260; i++) { x2.beginPath(); x2.arc((r() - 0.5) * w, (r() - 0.5) * h, r() * 3.2, 0, 2 * PI); x2.fill(); }
      stampCache.set(key, cv);
    }
    const cv = stampCache.get(key);
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.globalAlpha = a; c.drawImage(cv, -cv.width / 2, -cv.height / 2); c.restore(); return true;
  }
  const stampCache = new Map();

  // ---------------------------------------------------------------- archival photo treatment (cached per image)
  // B&W with film contrast, slight lift, halftone-ish screen; `isolate` keeps colour inside a circle (u, v, r in 0..1).
  function archival(img, w, h, { tint = null } = {}) {
    const c = off(w, h), x = c.getContext('2d'), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.max(w / iw, h / ih);
    x.drawImage(img, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
    const col = off(w, h); col.getContext('2d').drawImage(c, 0, 0);
    const id = x.getImageData(0, 0, w, h), d = id.data;
    for (let p = 0; p < d.length; p += 4) { let l = 0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]; l = clamp((l - 18) / 220, 0, 1); l = l * l * (3 - 2 * l); l = 12 + l * 228;
      const i = p / 4, sx = i % w, sy = (i / w) | 0, dot = ((sx + sy) % 4 === 0) ? -10 : 0; const v = clamp(l + dot, 0, 255); d[p] = v; d[p + 1] = v * 0.985; d[p + 2] = v * 0.96; }
    x.putImageData(id, 0, 0); c.colour = col; return c;
  }
  // draw an archival canvas into a frame with a slow stepped push (and an optional crash zoom / colour isolation)
  function photo(c, a, fx, fy, fw, fh, t, t0, t1, { push = 0.06, crashAt = null, focus = [0.5, 0.5], crashScale = 1.4, isolate = null, mat = true } = {}) {
    const st = ST(t); if (st < t0) return null;
    let s = 1 + push * easeInOut((st - t0) / Math.max(0.1, t1 - t0)), cxu = 0.5, cyu = 0.5, blur = 0;
    if (crashAt !== null && st >= crashAt) { const k = K(t) - Math.round(crashAt * FPS), u = clamp((k + 1) / 3); s *= lerp(1, crashScale, easeOut(u)); cxu = lerp(0.5, focus[0], easeOut(u)); cyu = lerp(0.5, focus[1], easeOut(u)); blur = k < 2 ? 1 - k / 2 : 0; }
    c.save();
    if (mat) { c.fillStyle = 'rgba(30,20,10,0.25)'; c.fillRect(fx + 6, fy + 10, fw, fh); c.fillStyle = '#f6f3ec'; c.fillRect(fx - 14, fy - 14, fw + 28, fh + 28); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(fx - 1, fy - 1, fw + 2, fh + 2); }
    c.beginPath(); c.rect(fx, fy, fw, fh); c.clip();
    const dw = a.width * s * (fw / a.width), dh = a.height * s * (fh / a.height), dx = fx + fw * cxu - dw * cxu, dy = fy + fh * cyu - dh * cyu;
    const drawAt = (img, sc, al) => { const w2 = dw * sc, h2 = dh * sc; c.globalAlpha = al; c.drawImage(img, fx + fw * cxu - w2 * cxu, fy + fh * cyu - h2 * cyu, w2, h2); };
    if (blur > 0) { for (let i = 0; i < 6; i++) drawAt(a, 1 + i * 0.045 * blur, i === 0 ? 1 : 0.22); c.globalAlpha = 1; }
    else c.drawImage(a, dx, dy, dw, dh);
    if (isolate && st >= isolate.at) { const k = K(t) - Math.round(isolate.at * FPS), r = isolate.r * fw * easeOut(clamp((k + 1) / 3));
      c.save(); c.beginPath(); c.arc(fx + fw * isolate.u, fy + fh * isolate.v, r, 0, 2 * PI); c.clip(); c.globalAlpha = 1; c.drawImage(a.colour, dx, dy, dw, dh); c.restore();
      c.strokeStyle = RED; c.lineWidth = 3; c.globalAlpha = 1; c.beginPath(); c.arc(fx + fw * isolate.u, fy + fh * isolate.v, r + 3, 0, 2 * PI); c.stroke(); }
    c.restore();
    return { s, cxu, cyu, dx, dy, dw, dh };
  }

  // ---------------------------------------------------------------- logo as an ink impression on a specimen card
  function inkLogo(img, w, h, color = INK) {
    const c = off(w, h), x = c.getContext('2d'), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(w / iw, h / ih);
    x.drawImage(img, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
    const id = x.getImageData(0, 0, w, h), d = id.data, r = rng(5);
    for (let p = 0; p < d.length; p += 4) { const l = (0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]) / 255, m = (d[p + 3] / 255) * clamp((0.93 - l) * 3.2);
      const keep = m > 0.35 && r() > 0.06; d[p] = 0; d[p + 1] = 0; d[p + 2] = 0; d[p + 3] = keep ? 255 * Math.min(1, m * 1.2) : 0; }
    x.putImageData(id, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, w, h); return c;
  }


  // ---------------------------------------------------------------- line art: ink drawings that draw on (stepped) + red pulses
  // Drawings are polylines in unit space (0..1). drawArt reveals them by cumulative length over `steps` steps from t0.
  const ART = {
    chip: (() => { const P = [];
      P.push([[0.25, 0.25], [0.75, 0.25], [0.75, 0.75], [0.25, 0.75], [0.25, 0.25]]);
      P.push([[0.37, 0.37], [0.63, 0.37], [0.63, 0.63], [0.37, 0.63], [0.37, 0.37]]);
      for (let i = 0; i < 6; i++) { const u = 0.3 + i * 0.08;
        P.push([[u, 0.25], [u, 0.15], [u + (i - 2.5) * 0.04, 0.06]]); P.push([[u, 0.75], [u, 0.85], [u - (i - 2.5) * 0.04, 0.94]]);
        P.push([[0.25, u], [0.15, u], [0.06, u + (i - 2.5) * 0.04]]); P.push([[0.75, u], [0.85, u], [0.94, u - (i - 2.5) * 0.04]]); }
      P.push([[0.41, 0.45], [0.59, 0.45]]); P.push([[0.41, 0.5], [0.59, 0.5]]); P.push([[0.41, 0.55], [0.52, 0.55]]);
      return { paths: P, pulse: 'traces' }; })(),
    machine: { paths: [
      [[0.08, 0.92], [0.92, 0.92]], [[0.12, 0.92], [0.12, 0.68], [0.88, 0.68], [0.88, 0.92]],
      [[0.12, 0.68], [0.12, 0.34], [0.3, 0.34], [0.3, 0.68]], [[0.7, 0.68], [0.7, 0.34], [0.88, 0.34], [0.88, 0.68]],
      [[0.32, 0.08], [0.68, 0.08], [0.68, 0.18], [0.32, 0.18], [0.32, 0.08]],
      [[0.42, 0.18], [0.42, 0.62]], [[0.58, 0.18], [0.58, 0.62]],
      [[0.38, 0.28], [0.62, 0.28]], [[0.38, 0.38], [0.62, 0.38]], [[0.38, 0.48], [0.62, 0.48]], [[0.4, 0.62], [0.6, 0.62]],
      [[0.34, 0.66], [0.66, 0.66]], [[0.16, 0.42], [0.26, 0.42]], [[0.16, 0.5], [0.26, 0.5]], [[0.74, 0.42], [0.84, 0.42]], [[0.74, 0.5], [0.84, 0.5]],
    ], pulse: 'beam' },
    tower: { paths: [
      [[0.5, 0.08], [0.32, 0.92]], [[0.5, 0.08], [0.68, 0.92]], [[0.42, 0.4], [0.58, 0.4]], [[0.38, 0.58], [0.62, 0.58]], [[0.35, 0.75], [0.65, 0.75]],
      [[0.42, 0.4], [0.62, 0.58]], [[0.58, 0.4], [0.38, 0.58]], [[0.38, 0.58], [0.65, 0.75]], [[0.62, 0.58], [0.35, 0.75]], [[0.25, 0.92], [0.75, 0.92]],
    ], pulse: 'waves' },
  };
  function polyLen(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
  function drawArt(c, name, x, y, w, h, t, t0, { steps = 8, lw = 4, color = INK, pulse = true } = {}) {
    const art = ART[name]; if (!art || ST(t) < t0) return;
    const k = K(t) - Math.round(t0 * FPS), u = clamp((k + 1) / steps), total = art.paths.reduce((a, p) => a + polyLen(p), 0);
    let budget = u * total;
    c.save(); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const p of art.paths) { if (budget <= 0) break; c.beginPath(); c.moveTo(x + p[0][0] * w, y + p[0][1] * h);
      for (let i = 1; i < p.length; i++) { const seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        if (budget >= seg) { c.lineTo(x + p[i][0] * w, y + p[i][1] * h); budget -= seg; }
        else { const f = budget / seg; c.lineTo(x + (p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f) * w, y + (p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f) * h); budget = 0; break; } }
      c.stroke(); }
    if (pulse && u >= 1) {
      const ph = K(t) % 6; c.strokeStyle = RED; c.fillStyle = RED;
      if (art.pulse === 'waves') for (let r = 0; r < 3; r++) { const rr = (0.08 + ((ph + r * 2) % 6) * 0.05) * w; c.globalAlpha = 1 - ((ph + r * 2) % 6) / 6; c.lineWidth = lw * 1.4;
        for (const sd of [-1, 1]) { c.beginPath(); c.arc(x + 0.5 * w, y + 0.12 * h, rr, sd < 0 ? Math.PI * 0.8 : -Math.PI * 0.2, sd < 0 ? Math.PI * 1.2 : Math.PI * 0.2); c.stroke(); } }
      else if (art.pulse === 'beam') { c.globalAlpha = 0.9; for (let i = 0; i < 3; i++) { const v = 0.2 + (((ph + i * 2) % 6) / 6) * 0.42; c.fillRect(x + 0.47 * w, y + v * h, 0.06 * w, 0.03 * h); } }
      else if (art.pulse === 'traces') { for (let i = 0; i < 4; i++) { const p = art.paths[2 + ((i * 7 + Math.floor(K(t) / 6)) % (art.paths.length - 5))], f = (ph / 6), j = Math.min(p.length - 2, Math.floor(f * (p.length - 1))), g = f * (p.length - 1) - j;
        c.beginPath(); c.arc(x + (p[j][0] + (p[j + 1][0] - p[j][0]) * g) * w, y + (p[j][1] + (p[j + 1][1] - p[j][1]) * g) * h, lw * 1.6, 0, 2 * PI); c.fill(); } }
    }
    c.restore();
  }

  // ---------------------------------------------------------------- gilded frame (ornate gilt moulding, procedural)
  function gilt(c, x, y, w, h, { b = 46 } = {}) {
    c.save();
    c.fillStyle = 'rgba(30,18,6,0.38)'; c.fillRect(x - b + 14, y - b + 22, w + b * 2, h + b * 2);
    const g = c.createLinearGradient(x - b, y - b, x + w + b, y + h + b);
    g.addColorStop(0, '#6e4f17'); g.addColorStop(0.18, '#e9c66e'); g.addColorStop(0.35, '#a37a2a'); g.addColorStop(0.55, '#f3dc8e'); g.addColorStop(0.75, '#8a6420'); g.addColorStop(1, '#d9b259');
    c.fillStyle = g; c.fillRect(x - b, y - b, w + b * 2, h + b * 2);
    // mouldings: dark grooves + light ridges
    const ring = (o, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.strokeRect(x - b + o, y - b + o, w + (b - o) * 2, h + (b - o) * 2); };
    ring(3, '#4a330c', 3); ring(10, 'rgba(255,240,190,0.75)', 2); ring(17, '#5a3e10', 4); ring(b - 12, 'rgba(255,236,170,0.8)', 2); ring(b - 5, '#3d2a08', 3);
    // bead ornament along the middle groove
    c.fillStyle = '#fff1bd'; const bo = 24;
    for (let i = 0; i < (w + b * 2 - bo * 2) / 18; i++) { const px = x - b + bo + i * 18; for (const py of [y - b + bo, y + h + b - bo]) { c.beginPath(); c.arc(px, py, 3.2, 0, 2 * PI); c.fill(); } }
    for (let i = 0; i < (h + b * 2 - bo * 2) / 18; i++) { const py = y - b + bo + i * 18; for (const px of [x - b + bo, x + w + b - bo]) { c.beginPath(); c.arc(px, py, 3.2, 0, 2 * PI); c.fill(); } }
    // corner rosettes
    for (const [cx, cy] of [[x - b / 2, y - b / 2], [x + w + b / 2, y - b / 2], [x - b / 2, y + h + b / 2], [x + w + b / 2, y + h + b / 2]]) {
      const rg = c.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, b * 0.55); rg.addColorStop(0, '#fff3c4'); rg.addColorStop(0.5, '#c79a3e'); rg.addColorStop(1, '#5a3e10');
      c.fillStyle = rg; c.beginPath(); c.arc(cx, cy, b * 0.5, 0, 2 * PI); c.fill(); c.strokeStyle = '#3d2a08'; c.lineWidth = 2; c.stroke(); }
    // inner shadow onto the picture
    c.strokeStyle = 'rgba(20,10,0,0.55)'; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, w - 6, h - 6);
    c.restore();
  }

  // ---------------------------------------------------------------- a card on the page (specimen / placard)
  function card(c, x, y, w, h, { fill = '#f7f4ec', rot = 0 } = {}) {
    c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(rot);
    c.fillStyle = 'rgba(40,28,15,0.22)'; c.fillRect(-w / 2 + 8, -h / 2 + 12, w, h);
    c.fillStyle = fill; c.fillRect(-w / 2, -h / 2, w, h); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28);
    c.restore();
  }
  // hand-drawn red ellipse that draws on over 4 steps (emphasis)
  function circle(c, cx, cy, rx, ry, t, t0, { color = RED, lw = 6 } = {}) {
    if (ST(t) < t0) return; const k = K(t) - Math.round(t0 * FPS), u = clamp((k + 1) / 4), j = (hash(Math.round(t0 * 10), 3) - 0.5) * 0.2;
    c.save(); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath();
    for (let i = 0; i <= 40 * u * 1.08; i++) { const a = -Math.PI * 0.6 + (i / 40) * 2 * PI, wob = 1 + Math.sin(a * 3 + j * 10) * 0.025; const px = cx + Math.cos(a) * rx * wob, py = cy + Math.sin(a + j) * ry * wob; i ? c.lineTo(px, py) : c.moveTo(px, py); }
    c.stroke(); c.restore();
  }

  function loadImage(src) { return new Promise((res) => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }

  window.ADC = { ART, drawArt, gilt, card, circle, FPS, K, ST, clamp, lerp, easeOut, easeInOut, hash, rng, off, INK, RED, PAPER, F, paper, patent, film, words, typewriter, annotate, stamp, archival, photo, inkLogo, loadImage };
})();
