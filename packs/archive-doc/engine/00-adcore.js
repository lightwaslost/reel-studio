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
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.globalAlpha = a;
    c.font = `${size}px ${F.type}`; const w = c.measureText(text).width + size * 0.8, h = size * (sub ? 1.95 : 1.45);
    c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 7; c.strokeRect(-w / 2, -h / 2, w, h); c.lineWidth = 2.5; c.strokeRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, sub ? -size * 0.18 : 4);
    if (sub) { c.font = `${size * 0.32}px ${F.type}`; c.fillText(sub, 0, size * 0.55); }
    // distress: knock paper-coloured specks out of the ink (fixed pattern, so it doesn't crawl)
    c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 0.85; const r = rng(77);
    for (let i = 0; i < 260; i++) { c.beginPath(); c.arc((r() - 0.5) * w, (r() - 0.5) * h, r() * 3.2, 0, 2 * PI); c.fill(); }
    c.restore(); return true;
  }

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

  function loadImage(src) { return new Promise((res) => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }

  window.ADC = { FPS, K, ST, clamp, lerp, easeOut, easeInOut, hash, rng, off, INK, RED, PAPER, F, paper, patent, film, words, typewriter, annotate, stamp, archival, photo, inkLogo, loadImage };
})();
