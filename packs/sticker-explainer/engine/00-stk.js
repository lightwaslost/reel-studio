// sticker-explainer engine core → window.STK. Lifted from mg-styles-15 demos/19-paperclip/index.html @49052d80
// (MIT, © Vincentwei1021): palette (INK #25313D, MID #8C9AA8, accent #FF5A36, card #F7F9FB on a #E9EEF2 board with a
// 48-px dot grid), easing set (oC/oQ/oB/bez fly), the sticker "slap" (drop from 1.3× with 6° spin, lift shadow,
// damped wobble), drop-shadow lift, and the die-cut sticker outline from tools/stickers.py (10-px white border),
// ported from Python/PIL to canvas: dilate the image's alpha by drawing it on a ring of offsets, fill white, put the
// image back on top. Opaque images (photos, boxed logos) get a rounded die-cut print instead.
(() => {
  const INK = '#25313D', MID = '#8C9AA8', OR = '#FF5A36', CARD = '#F7F9FB', BOARD = '#E9EEF2', DOT = '#C5CFD8';
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, u) => a + (b - a) * u;
  const oC = (u) => 1 - Math.pow(1 - u, 3), oQ = (u) => 1 - Math.pow(1 - u, 4), iQ = (u) => u * u;
  const ioC = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const oB = (u, s = 1.7) => 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2);
  function bez(x1, y1, x2, y2) {
    return (u) => { if (u <= 0) return 0; if (u >= 1) return 1; let t = u;
      for (let i = 0; i < 8; i++) { const cx = 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 - u; const d = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t; if (Math.abs(d) < 1e-6) break; t = clamp(t - cx / d); }
      return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3; };
  }
  const eFly = bez(0.62, 0, 0.22, 1);
  const wob = (dt, f = 5, k = 11) => (dt < 0 ? 0 : Math.exp(-k * dt) * Math.cos(2 * Math.PI * f * dt));
  const mixc = (a, b, u) => { const A = a.match(/\w\w/g).map((h) => parseInt(h, 16)), B = b.match(/\w\w/g).map((h) => parseInt(h, 16)); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], u))).join(',')})`; };
  // The film's sticker slap, landing at `land` (s): {o, s, r, lift}.
  function slap(t, land, dur = 0.2, amp = 0.3) {
    const p = (t - (land - dur)) / dur;
    if (p < 0) return { o: 0, s: 1 + amp, r: 6, lift: 1 };
    if (p < 1) { const L = 1 - iQ(p); return { o: clamp(p * 5), s: 1 + amp * L, r: 6 * L, lift: L }; }
    const w = wob(t - land, 4.5, 10); return { o: 1, s: 1 - 0.035 * w, r: -0.8 * w, lift: 0 };
  }

  // ---------------------------------------------------------------- canvas setup + board
  // Prepare a 2D context in CSS px for a panel box; returns {ctx, W, H}.
  function begin(ctx, box) {
    const k = ctx.canvas.width / box.w;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalAlpha = 1; ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    return { W: box.w, H: box.h };
  }
  // Board: cool off-white with the film's dot grid (static, aligned with the page background).
  function board(ctx, W, H) {
    ctx.fillStyle = BOARD; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = DOT;
    for (let y = 24; y < H; y += 48) for (let x = 24; x < W; x += 48) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill(); }
  }
  // Camera on the content layer: a long eased push-in over the chapter, drifting toward `focus` (the newest element).
  function camera(ctx, W, H, t, dur, focus) {
    const u = ioC(clamp(t / Math.max(1, dur))), z = 1 + 0.045 * u;
    const fx = focus ? (focus.x - W / 2) * 0.12 * u : 0, fy = focus ? (focus.y - H / 2) * 0.12 * u : 0;
    ctx.translate(W / 2 - fx * z, H / 2 - fy * z); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  }

  // ---------------------------------------------------------------- stickers
  const loadImage = (src) => new Promise((res) => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  function opaqueCorners(img) {
    const c = document.createElement('canvas'); c.width = 16; c.height = 16; const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data;
    return [0, 15, 240, 255].every((i) => d[i * 4 + 3] > 240);
  }
  // Die-cut sticker of `img` fitted in maxW×maxH. shape: 'contour' (transparent art), 'round' (opaque prints) or
  // 'auto'. o = white border px. pad = inner white margin for round prints. Returns {cv, w, h}.
  function sticker(img, maxW, maxH, { shape = 'auto', o = 10, radius = 22, pad = 0, bg = null } = {}) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const round = shape === 'round' || (shape === 'auto' && opaqueCorners(img));
    const k = Math.min((maxW - 2 * o - 2 * pad) / iw, (maxH - 2 * o - 2 * pad) / ih), w = Math.round(iw * k), h = Math.round(ih * k);
    const cv = document.createElement('canvas'); cv.width = w + 2 * (o + pad) + 4; cv.height = h + 2 * (o + pad) + 4; const x = cv.getContext('2d');
    const ox = o + pad + 2, oy = o + pad + 2;
    if (round) {
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(2, 2, cv.width - 4, cv.height - 4, radius + o); x.fill();
      x.save(); x.beginPath(); x.roundRect(o + 2, o + 2, cv.width - 2 * o - 4, cv.height - 2 * o - 4, radius); x.clip();
      x.fillStyle = bg || '#fff'; x.fillRect(0, 0, cv.width, cv.height);
      x.drawImage(img, ox, oy, w, h); x.restore();
    } else {
      // silhouette dilated by o: draw the art on 2 rings of 24 offsets, then fill white through it
      const sil = document.createElement('canvas'); sil.width = cv.width; sil.height = cv.height; const s = sil.getContext('2d');
      for (const r of [o * 0.5, o]) for (let a = 0; a < 24; a++) s.drawImage(img, ox + Math.cos(a / 24 * 2 * Math.PI) * r, oy + Math.sin(a / 24 * 2 * Math.PI) * r, w, h);
      s.drawImage(img, ox, oy, w, h);
      s.globalCompositeOperation = 'source-in'; s.fillStyle = '#fff'; s.fillRect(0, 0, sil.width, sil.height);
      x.drawImage(sil, 0, 0); x.drawImage(img, ox, oy, w, h);
    }
    return { cv, w: cv.width, h: cv.height };
  }
  // Text sticker: rounded white card with text (or any fill). Returns {cv, w, h}.
  function textSticker(lines, { font = '800 44px Inter', color = INK, fill = '#fff', padX = 30, padY = 22, lh = 1.15, radius = 22, o = 0, maxW = 900 } = {}) {
    const m = document.createElement('canvas').getContext('2d'); m.font = font;
    const size = parseFloat(font.match(/(\d+)px/)[1]), tw = Math.min(maxW, Math.max(...lines.map((l) => m.measureText(l).width)));
    const cv = document.createElement('canvas'); cv.width = Math.ceil(tw + 2 * padX + 2 * o + 4); cv.height = Math.ceil(lines.length * size * lh + 2 * padY + 2 * o + 4);
    const x = cv.getContext('2d');
    if (o) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(2, 2, cv.width - 4, cv.height - 4, radius + o); x.fill(); }
    x.fillStyle = fill; x.beginPath(); x.roundRect(o + 2, o + 2, cv.width - 2 * o - 4, cv.height - 2 * o - 4, radius); x.fill();
    x.font = font; x.fillStyle = color; x.textBaseline = 'alphabetic';
    lines.forEach((l, i) => x.fillText(l, o + 2 + padX, o + 2 + padY + size * 0.86 + i * size * lh, maxW));
    return { cv, w: cv.width, h: cv.height };
  }
  // Draw a sticker centred at (cx, cy) with slap state {o, s, r, lift} and the film's drop-shadow lift.
  function put(ctx, st, cx, cy, sl = { o: 1, s: 1, r: 0, lift: 0 }, rot = 0) {
    if (!st || sl.o <= 0) return;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(((sl.r + rot) * Math.PI) / 180); ctx.scale(sl.s, sl.s); ctx.globalAlpha = sl.o;
    ctx.shadowColor = `rgba(22,34,46,${0.26 - 0.08 * sl.lift})`; ctx.shadowBlur = 10 + 34 * sl.lift; ctx.shadowOffsetY = 6 + 34 * sl.lift;
    ctx.drawImage(st.cv, -st.w / 2, -st.h / 2);
    ctx.restore();
  }

  // ---------------------------------------------------------------- type, tags, marks
  function wrap(ctx, str, maxW, font) {
    ctx.font = font; const lines = []; let cur = '';
    for (const w of String(str).split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxW) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  // Dark pill tag with white text (the film's label chips). Returns its width.
  function tag(ctx, text, x, y, { bg = INK, fg = '#fff', size = 28, a = 1 } = {}) {
    ctx.save(); ctx.globalAlpha *= a; ctx.font = `700 ${size}px Inter`; const w = ctx.measureText(text).width + size * 1.1, h = size * 1.6;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = fg; ctx.textBaseline = 'middle'; ctx.fillText(text, x + size * 0.55, y + h / 2 + 1); ctx.restore(); return w;
  }
  // Section heading: accent square + heavy title, top-left (film: equal-weight sans, strict alignment).
  function heading(ctx, text, t, x = 54, y = 84) {
    if (!text) return; const u = oC(clamp(t / 0.35));
    ctx.save(); ctx.globalAlpha = u; ctx.translate(-(1 - u) * 30, 0);
    ctx.fillStyle = OR; ctx.fillRect(x, y - 38, 16, 44);
    ctx.fillStyle = INK; ctx.font = '800 54px Inter'; ctx.textBaseline = 'alphabetic'; ctx.fillText(String(text), x + 30, y); ctx.restore();
  }
  // Highlighter swipe (accent, translucent) growing left→right with u.
  function marker(ctx, x, y, w, h, u, color = 'rgba(255,90,54,0.32)') { if (u <= 0) return; ctx.fillStyle = color; ctx.fillRect(x - 4, y, (w + 8) * clamp(u), h); }
  // Dashed arrow drawn from (x0,y0) to (x1,y1), u = 0..1 growth.
  function arrow(ctx, x0, y0, x1, y1, u, color = OR, wdt = 5) {
    if (u <= 0) return; const x = lerp(x0, x1, u), y = lerp(y0, y1, u);
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = wdt; ctx.setLineDash([14, 10]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
    if (u > 0.9) { const a = Math.atan2(y1 - y0, x1 - x0); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 22 * Math.cos(a - 0.45), y1 - 22 * Math.sin(a - 0.45)); ctx.lineTo(x1 - 22 * Math.cos(a + 0.45), y1 - 22 * Math.sin(a + 0.45)); ctx.fill(); }
    ctx.restore();
  }
  window.STK = { INK, MID, OR, CARD, BOARD, clamp, lerp, oC, oQ, oB, ioC, eFly, wob, mixc, slap, begin, board, camera, loadImage, sticker, textSticker, put, wrap, tag, heading, marker, arrow };
})();
