// shape-morph scenes — the canonical content blocks (pipeline/lib/blocks.mjs) drawn by ONE hero shape that runs
// through the whole reel and becomes whatever the speaker names: the outline of each country, a card that the real
// logo settles onto, a window revealing the real photo, the glyph outlines of the number said, list bars, chain
// nodes, a speech bubble, a pill, two cards. Built on SMC (engine/00-morph-core.js, lifted from mg-styles-15
// demos/08-morph/index.html @49052d80, MIT): A → circle → B vertex-matched blend, cubic-bezier(0.7,0,0.3,1) with
// 3-frame cushions, 10–15 % stretch along the arc, impact squash, colour fields blooming from the hero.
// Each scene enters as the shape the previous chapter ended on (the reel-wide chain is derived from the page).
(() => {
  const S = window.SMC, { clamp, lerp, EM, EO, EIO, deg } = S;
  const C = { ink: '#16151B', cream: '#F4EEE3', mari: '#FFB627', verm: '#FF4F2B', ultra: '#2438E8', white: '#FFFFFF' };
  // field / hero pairs, one step per landed beat across the reel (the hero never matches the field it flies over)
  const PAIRS = [[C.cream, C.ink], [C.mari, C.verm], [C.verm, C.cream], [C.ultra, C.cream], [C.ink, C.mari], [C.cream, C.verm]];
  const pair = (g) => PAIRS[((g % 6) + 6) % 6];
  const inkOn = (field) => (field === C.cream || field === C.mari || field === C.white ? C.ink : C.cream);
  const shapes = new Map(), images = new Map();
  let GL = null;

  // ---------------------------------------------------------------- shape factories (paths in a 256 box)
  const rrD = (w, h, r) => { const x = (256 - w) / 2, y = (256 - h) / 2;
    return `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`; };
  // speech bubble: rounded rect + a tail at the bottom-left
  const bubbleD = (w, h, r) => { const x = (256 - w) / 2, y = (256 - h) / 2 - 8, tx = x + w * 0.2;
    return `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${tx + 34}L${tx},${y + h + 22}L${tx + 6},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`; };
  const put = (key, d) => { if (!shapes.has(key)) shapes.set(key, S.shapeFromPaths([d], 256)); };
  shapes.set('circle', S.circleShape(0.4));

  const rowsOnPage = () => [...document.querySelectorAll('canvas.mg[data-mg-row]')].map((el) => {
    const ch = el.closest('[data-start][data-duration]');
    return { el, row: JSON.parse(el.dataset.mgRow), start: ch ? +ch.dataset.start : 0 };
  }).sort((a, b) => a.start - b.start);

  // ---------------------------------------------------------------- preload: fonts, glyphs, logos, photos, shapes
  let PRE = null;
  const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  const measure = (font, s) => { const c = document.createElement('canvas').getContext('2d'); c.font = font; return c.measureText(s).width; };
  const preload = () => PRE || (PRE = (async () => {
    if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r));
    await Promise.all([document.fonts.load('700 120px Outfit'), document.fonts.load('600 60px Outfit'), document.fonts.load('500 30px Outfit')]);
    GL = await (await fetch(MG.url('glyphs.json'))).json();
    put('tile', rrD(256, 168, 34));
    put('bar', rrD(256, 46, 23));
    const jobs = [];
    for (const { row } of rowsOnPage()) {
      for (const c of row.countries || []) if (c.d) put('c:' + c.name, c.d);
      for (const it of row.items || []) if (it.src && !images.has(it.src)) { images.set(it.src, null); jobs.push(loadImg(it.src).then((im) => images.set(it.src, im))); }
      if (row.src && !images.has(row.src)) { images.set(row.src, null); jobs.push(loadImg(row.src).then((im) => images.set(row.src, im))); }
      if (row.type === 'stamp') { const w = measure('700 96px Outfit', String(row.text).toUpperCase()); put('pill:' + row.id, rrD(256, Math.max(60, Math.min(140, 256 * 120 / (w + 140))), 30)); }
      if (row.type === 'clipping') { const lines = quoteLines(row.text); put('bubble:' + row.id, bubbleD(256, Math.min(220, 40 + lines * 32), 26)); }
    }
    await Promise.all(jobs);
    for (const { row } of rowsOnPage()) if (row.type === 'image' && row.src) {
      const im = images.get(row.src), a = im ? im.naturalHeight / im.naturalWidth : 0.62;
      put('photo:' + row.id, rrD(256, Math.round(256 * clamp(a, 0.45, 0.85)), 22));
    }
    return {};
  })());
  const quoteLines = (text) => { const w = measure('600 50px Outfit', String(text)); return Math.max(2, Math.ceil(w / 860)); };

  // ---------------------------------------------------------------- the reel-wide chain
  // beats: [{key, at, label, ...}] — the shapes the hero becomes, in order. endKey: the shape it leaves on.
  const beatsOf = (row) => {
    switch (row.type) {
      case 'map': return row.countries.map((c) => ({ key: 'c:' + c.name, at: c.at, label: c.label || c.name }));
      case 'logos': return row.items.map((it) => ({ key: 'tile', at: it.at, label: it.label || it.name, src: it.src }));
      case 'image': return [{ key: 'photo:' + row.id, at: row.at, label: row.label, src: row.src }];
      case 'stamp': return [{ key: 'pill:' + row.id, at: row.at }];
      case 'clipping': return [{ key: 'bubble:' + row.id, at: row.at, label: row.label }];
      case 'checklist': case 'chain': case 'boxes': return (row.items || []).map((it) => ({ key: 'circle', at: it.at, label: it.text || it.label }));
      default: return [{ key: 'circle', at: row.at, label: row.label || row.sub }];
    }
  };
  const endKey = (row) => (['map', 'logos', 'image', 'stamp', 'clipping'].includes(row.type) ? beatsOf(row).at(-1).key : row.type === 'boxes' ? 'tile' : 'circle');
  let CHAIN = null;
  function chain() {
    if (CHAIN) return CHAIN;
    CHAIN = new Map(); let key = null, g = 0;
    for (const { row } of rowsOnPage()) { CHAIN.set(row.id, { entry: key, g0: g }); g += Math.max(1, beatsOf(row).length); key = endKey(row); }
    return CHAIN;
  }
  const S_ = (key) => { const s = shapes.get(key); if (!s) throw new Error('missing shape ' + key); return s; };

  // ---------------------------------------------------------------- hero: morph through the beats (local time)
  // always: hop through the circle even between equal shapes (logo → logo), so every beat is a visible morph.
  function heroAt(t, beats, entry, g0, C0, Spx, { always = false, fillOf = (k) => pair(g0 + k)[1] } = {}) {
    const n = beats.length, keyAt = (i) => (i < 0 ? entry || 'circle' : beats[i].key);
    const win = beats.map((b, i) => { const prev = i ? beats[i - 1].L : -1; const d = Math.max(0.3, Math.min(0.62, b.L - Math.max(0.05, prev + 0.12))); return { t0: b.L - d, t1: b.L, d }; });
    let i = -1; for (let k = 0; k < n; k++) if (t >= win[k].t0) i = k;
    let pop = 1; if (!entry) pop = EO(clamp((t - 0.05) / 0.32));
    let parts, fill = fillOf(Math.max(-1, i)), sweep = null, pos = C0, rot = 0, k = 1, phi = Math.PI / 2, q = 0, uni = 0, piv = [0, 0], u = 1;
    if (i >= 0 && t < win[i].t1 && (always || keyAt(i - 1) !== keyAt(i))) {
      const w = win[i]; u = S.cushion(clamp((t - w.t0) / w.d), w.d); const g = EM(u);
      const A = S_(keyAt(i - 1)), B = S_(keyAt(i));
      parts = S.blend(A, B, u);
      const side = i % 2 ? 1 : -1, ctrl = [C0[0] + side * 0.2 * Spx, C0[1] - 0.26 * Spx];
      pos = S.qbez(C0, ctrl, C0, g);
      const p2 = S.qbez(C0, ctrl, C0, Math.min(1, g + 0.02)), p1 = S.qbez(C0, ctrl, C0, Math.max(0, g - 0.02));
      if (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) > 0.5) phi = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      rot = side * 14 * deg * Math.sin(Math.PI * g);
      k = 1 + 0.13 * Math.sin(Math.PI * g);                                       // 10–15 % stretch along the arc
      fill = fillOf(i - 1);
      if (fillOf(i - 1) !== fillOf(i)) sweep = { to: fillOf(i), p: clamp((u - 0.08) / 0.37), dir: phi };
      piv = [0, B.bottom];
    } else {
      const key = keyAt(i), A = S_(key); parts = A; piv = [0, A.bottom];
      if (i >= 0) { const tau = t - win[i].t1 + 2 / 30; q = S.impactQ(tau, 0.12); }
      rot = 1.2 * deg * Math.sin(2 * Math.PI * t / 3.4);
    }
    const M = S.makeM(pos, rot, Spx * pop * (1 + uni), phi, k, q, piv);
    return { parts, M, fill, sweep, i, win, u };
  }
  const worldBox = (parts, M) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of parts.body) { const x = M.A[0] * p[0] + M.A[1] * p[1] + M.b[0], y = M.A[2] * p[0] + M.A[3] * p[1] + M.b[1]; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; };
  const heroPath = (parts, M) => { const T = (p) => [M.A[0] * p[0] + M.A[1] * p[1] + M.b[0], M.A[2] * p[0] + M.A[3] * p[1] + M.b[1]];
    const path = new Path2D(); S.polyPath(path, parts.body.map(T)); for (const h of parts.inners) S.polyPath(path, h.map(T)); return path; };

  // ---------------------------------------------------------------- fields + labels (the film's UI)
  function fields(ctx, t, beats, g0, W, H, C0, Spx) {
    ctx.fillStyle = pair(g0 - 1)[0]; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < beats.length; k++) {
      const t0 = beats[k].L - 0.1, r = S.bloomR(t, t0, t0 + 0.6, C0, 0.3 * Spx, W, H); if (!r) continue;
      ctx.fillStyle = pair(g0 + k)[0];
      if (r === Infinity) { ctx.fillRect(0, 0, W, H); continue; }
      ctx.beginPath(); ctx.arc(C0[0], C0[1], r, 0, 2 * Math.PI); ctx.fill();
    }
  }
  function fieldAt(t, beats, g0, C0, Spx, W, H, p) {
    let c = pair(g0 - 1)[0];
    for (let k = 0; k < beats.length; k++) { const t0 = beats[k].L - 0.1, r = S.bloomR(t, t0, t0 + 0.6, C0, 0.3 * Spx, W, H); if (r && Math.hypot(p[0] - C0[0], p[1] - C0[1]) <= r) c = pair(g0 + k)[0]; }
    return c;
  }
  function wrapText(ctx, s, maxW) {
    const out = []; let cur = '';
    for (const w of String(s).split(/\s+/).filter(Boolean)) { const tt = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(tt).width > maxW) { out.push(cur); cur = w; } else cur = tt; }
    if (cur) out.push(cur); return out;
  }
  // index + label; the new one rises 46 px into place while the old one leaves upward; progress capsule dots.
  function labels(ctx, t, beats, W, H, colAt, y) {
    const x = Math.round(W * 0.08), n = beats.length;
    let i = -1; for (let k = 0; k < n; k++) if (t >= beats[k].L - 0.05) i = k;
    if (i < 0) return;
    const p = clamp((t - (beats[i].L - 0.05)) / 0.36), e = EM(p);
    ctx.save(); ctx.beginPath(); ctx.rect(0, y - 220, W, 300); ctx.clip();
    const draw = (k, dy, al) => {
      if (al <= 0.001 || !beats[k].label) return; const col = colAt([x, y - 30]);
      ctx.globalAlpha = al; ctx.fillStyle = col; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      ctx.font = '600 60px Outfit'; ctx.letterSpacing = '0px';
      const lines = wrapText(ctx, beats[k].label, W - 2 * x - 120).slice(0, 2), top = y - 30 - (lines.length - 1) * 66;
      lines.forEach((ln, j) => ctx.fillText(ln, x, top + j * 66 + dy));
      if (n > 1) { ctx.font = '500 26px Outfit'; ctx.letterSpacing = '2px';
        ctx.fillText(String(k + 1).padStart(2, '0'), x, top - 62 + dy);
        ctx.globalAlpha = al * 0.45; ctx.fillText('/' + String(n).padStart(2, '0'), x + 40, top - 62 + dy); ctx.globalAlpha = al; }
    };
    if (i > 0 && p < 1) { draw(i - 1, -46 * e, 1 - e); draw(i, 46 * (1 - e), e); } else draw(i, 46 * (1 - e), i === 0 ? e : 1);
    if (n > 1) { const act = i - 1 + (i === 0 ? 1 : e); let xr = W - x; const yd = y - 100; ctx.globalAlpha = 1; ctx.fillStyle = colAt([xr, yd]);
      for (let k = n - 1; k >= 0; k--) { const wgt = Math.max(0, 1 - Math.abs(k - act)), len = 22 * EM(wgt), r = 5;
        ctx.globalAlpha = 0.3 + 0.7 * wgt; ctx.beginPath(); ctx.arc(xr - len, yd, r, Math.PI / 2, 3 * Math.PI / 2); ctx.arc(xr, yd, r, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill(); xr -= len + 20; } }
    ctx.restore();
  }
  // Text that rises out of a baseline mask (the film's title move).
  function rise(ctx, t, t0, x, y, font, color, text, align = 'center', spacing = '0px') {
    const p = clamp((t - t0) / 0.42); if (p <= 0) return; const e = EM(p), size = parseFloat(font.split(' ')[1]);
    ctx.save(); ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.letterSpacing = spacing;
    ctx.beginPath(); ctx.rect(0, y - size * 1.05, 99999, size * 1.32); ctx.clip(); ctx.fillText(text, x, y + size * 1.1 * (1 - e)); ctx.restore();
  }
  // soft drop shadow for white cards / bars / bubbles so they separate from a cream field
  const shadowed = (ctx, fn) => { ctx.save(); ctx.shadowColor = 'rgba(22,21,27,0.22)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 14; fn(); ctx.restore(); };
  const setup = (ctx, box) => { const W = box.w, H = box.h, dpr = ctx.canvas.width / W; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; return { W, H, full: H > 1500 }; };
  const localBeats = (row, box) => beatsOf(row).map((b) => ({ ...b, L: (Number.isFinite(b.at) ? b.at : box.start + 0.8) - box.start }));
  // Geometry per layout: split panel (1100) vs full frame (content above the 1480 caption band).
  const geo = (W, H, full, cy = 0.40, size = 0.44) => full ? { C0: [W / 2, 1440 * cy], Spx: Math.min(W, 1440) * size, ly: 1440 * 0.9 } : { C0: [W / 2, H * cy], Spx: Math.min(W, H) * size, ly: H * 0.88 };
  // the company's logo on its card, or its name set in Outfit when no logo could be found
  function logoIn(ctx, beat, b, inset, alpha) {
    const im = beat.src ? images.get(beat.src) : null;
    if (im) return drawImageIn(ctx, im, b, inset, alpha);
    if (alpha <= 0) return; ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let size = b.h * 0.34; ctx.font = `700 ${size}px Outfit`; const w = ctx.measureText(beat.label).width; if (w > b.w * 0.8) { size *= (b.w * 0.8) / w; ctx.font = `700 ${size}px Outfit`; }
    ctx.fillText(beat.label, b.x0 + b.w / 2, b.y0 + b.h / 2); ctx.restore();
  }
  function drawImageIn(ctx, im, b, inset, alpha, cover = false, zoom = 1) {
    if (!im || alpha <= 0) return;
    const bw = b.w * (1 - 2 * inset), bh = b.h * (1 - 2 * inset), r = im.naturalWidth / im.naturalHeight;
    let w = bw, h = bw / r; if (cover ? h < bh : h > bh) { h = bh; w = bh * r; }
    w *= zoom; h *= zoom;
    ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(im, b.x0 + (b.w - w) / 2, b.y0 + (b.h - h) / 2, w, h); ctx.restore();
  }

  // ---------------------------------------------------------------- map: the hero becomes each country named
  // row: {countries[{name, at, label?, d}], full?}. Countries already named collect as small silhouettes below.
  MG.scene('smMap', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const { C0, Spx, ly } = geo(W, H, full, 0.36, 0.56);
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const h = heroAt(t, beats, info.entry, info.g0, C0, Spx);
      S.fillShape(ctx, h.parts, h.M, h.fill, h.sweep);
      // collected strip: every country already passed, in order, as an ink silhouette
      const done = beats.filter((b, k) => k < h.i);
      if (beats.length > 1 && done.length) {
        const sz = Math.min(110, (W * 0.8) / beats.length), y = C0[1] + Spx * 0.62, x0 = W / 2 - (beats.length * sz) / 2 + sz / 2;
        done.forEach((b, k) => { const age = t - h.win[k + 1].t0, s = sz * 0.8 * EO(clamp(age / 0.3));
          const col = inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, [x0 + k * sz, y]));
          S.fillShape(ctx, S_(b.key), S.makeM([x0 + k * sz, y], 0, s, Math.PI / 2, 1, 0, [0, 0]), col, null); });
      }
      labels(ctx, t, beats, W, H, (p) => inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, p)), ly);
    },
  });

  // ---------------------------------------------------------------- logos: a card per company, the real logo on it
  // row: {items[{name, label?, src, at}]}. The hero hops through the circle into a white card for every name; the
  // logo settles on in 6 frames; companies already named line up as small cards.
  MG.scene('smLogos', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const { C0, Spx, ly } = geo(W, H, full, 0.34, 0.62);
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const h = heroAt(t, beats, info.entry, info.g0, C0, Spx, { always: true, fillOf: (k) => (k < 0 ? pair(info.g0 - 1)[1] : C.white) });
      shadowed(ctx, () => S.fillShape(ctx, h.parts, h.M, h.fill, h.sweep));
      if (h.i >= 0) {
        const b = worldBox(h.parts, h.M), landed = t - h.win[h.i].t1, leaving = h.i + 1 < beats.length ? clamp((t - h.win[h.i + 1].t0) / 0.15) : 0;
        if (landed >= -0.05 && h.parts === S_('tile')) logoIn(ctx, beats[h.i], b, 0.14, EO(clamp((landed + 0.05) / 0.2)) * (1 - leaving));
      }
      // collected strip
      const done = beats.slice(0, Math.max(0, h.i));
      if (beats.length > 1 && done.length) {
        const n = beats.length, cw = Math.min(170, (W * 0.88 - (n - 1) * 14) / n), chh = cw * 0.62, y = C0[1] + Spx * 0.5, x0 = W / 2 - (n * cw + (n - 1) * 14) / 2;
        done.forEach((bt, k) => { const age = t - h.win[k + 1].t0, s = EO(clamp(age / 0.3)); if (s <= 0) return;
          const x = x0 + k * (cw + 14), w = cw * s, hh = chh * s, bx = { x0: x + (cw - w) / 2, y0: y + (chh - hh) / 2, w, h: hh };
          shadowed(ctx, () => { ctx.fillStyle = C.white; ctx.beginPath(); ctx.roundRect(bx.x0, bx.y0, w, hh, 14 * s); ctx.fill(); });
          logoIn(ctx, bt, bx, 0.12, 1); });
      }
      labels(ctx, t, beats, W, H, (p) => inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, p)), ly);
    },
  });

  // ---------------------------------------------------------------- photo: the hero opens into a window on the photo
  // row: {src, label?, at}. The photo shows only inside the hero's outline, fading up through the second half of
  // the morph; a slow 6 % push-in while it holds.
  MG.scene('smPhoto', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const { C0, Spx, ly } = geo(W, H, full, 0.38, 0.86);
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const h = heroAt(t, beats, info.entry, info.g0, C0, Spx);
      S.fillShape(ctx, h.parts, h.M, h.fill, h.sweep);
      const im = images.get(row.src), a = h.i < 0 ? 0 : t >= h.win[0].t1 ? 1 : clamp((h.u - 0.5) / 0.5);
      if (im && a > 0) { const b = worldBox(h.parts, h.M); ctx.save(); ctx.clip(heroPath(h.parts, h.M), 'nonzero');
        drawImageIn(ctx, im, b, 0, EIO(a), true, 1 + 0.06 * clamp((t - beats[0].L) / 4)); ctx.restore(); }
      labels(ctx, t, beats, W, H, (p) => inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, p)), ly);
    },
  });

  // ---------------------------------------------------------------- glyphs: text built from the hero (stat/title/cta)
  const glyphCache = new Map();
  function glyphShapes(lines, W, cy, maxH) {
    const k = lines.join('\n') + '|' + W + '|' + cy + '|' + maxH; if (glyphCache.has(k)) return glyphCache.get(k);
    const adv = (ch) => (ch === ' ' ? GL.upm * 0.28 : GL.glyphs[ch] ? GL.glyphs[ch].adv : 0);
    const widths = lines.map((ln) => [...ln].reduce((a, ch) => a + adv(ch), 0) - 10 * (ln.length - 1));
    const lh = GL.upm * 0.82, s = Math.min((W * 0.86) / Math.max(...widths), maxH / (GL.upm * 0.7 + (lines.length - 1) * lh));
    const out = []; const top = cy - ((GL.upm * 0.7 + (lines.length - 1) * lh) * s) / 2;
    lines.forEach((ln, li) => {
      let x = W / 2 - (widths[li] * s) / 2; const base = top + GL.upm * 0.7 * s + li * lh * s;
      for (const ch of ln) {
        const g = GL.glyphs[ch];
        if (g) { const cs = g.contours.map((c) => c.map(([gx, gy]) => [x + gx * s, base - gy * s]));
          let oi = 0; g.areas.forEach((a, i) => { if (Math.abs(a) > Math.abs(g.areas[oi])) oi = i; });
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [px, py] of cs[oi]) { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
          out.push({ shape: S.fromContours([cs[oi], ...cs.filter((_, i) => i !== oi)], 1, 4), pos: [(x0 + x1) / 2, (y0 + y1) / 2] }); }
        x += (adv(ch) - 10) * s;
      }
    });
    glyphCache.set(k, out); return out;
  }
  const glyphLines = (text, maxChars) => { const words = String(text).toUpperCase().split(/\s+/), out = []; let cur = '';
    for (const w of words) { const tt = cur ? cur + ' ' + w : w; if (cur && tt.length > maxChars) { out.push(cur); cur = w; } else cur = tt; } if (cur) out.push(cur);
    return out.slice(0, 2).map((l) => [...l].filter((ch) => ch === ' ' || GL.glyphs[ch]).join('')); };
  // The hero folds into the circle, the circle buds one disc per glyph, each disc morphs into its glyph on its slot
  // (2-frame stagger) and lands with a squash. Lands on L.
  function budGlyphs(ctx, t, L, entry, lines, W, C0, Spx, cy, maxH, fillA, fillB) {
    const tFold = L - 0.75, tSplit = L - 0.28;
    if (t < tSplit) {
      const A = S_(entry || 'circle'), u = S.cushion(clamp((t - tFold) / 0.45), 0.45), g = EM(u);
      const parts = entry && entry !== 'circle' ? S.blend(A, S_('circle'), u) : S_('circle');
      const pop = entry ? 1 : EO(clamp((t - 0.05) / 0.32));
      S.fillShape(ctx, parts, S.makeM(C0, 0, Spx * pop * (1 - 0.35 * g), Math.PI / 2, 1, 0, [0, 0]), fillA, null);
      return;
    }
    const gs = glyphShapes(lines, W, cy, maxH), r0 = 0.4 * Spx * 0.65;
    gs.forEach((gl, j) => {
      const t0 = tSplit + j * Math.min(2 / 30, 0.45 / gs.length), d = 0.5, u = S.cushion(clamp((t - t0) / d), d), g = EM(u);
      const circle = { body: S.circ(0, 0, r0 / Math.max(1, gs.length * 0.6), S.NB), inners: [] };
      const parts = u < 1 ? S.blend(circle, gl.shape, u) : gl.shape;
      const ctrl = [lerp(C0[0], gl.pos[0], 0.5), Math.min(C0[1], gl.pos[1]) - 0.18 * maxH * 1.6];
      const pos = S.qbez(C0, ctrl, gl.pos, g), p2 = S.qbez(C0, ctrl, gl.pos, Math.min(1, g + 0.02)), p1 = S.qbez(C0, ctrl, gl.pos, Math.max(0, g - 0.02));
      const phi = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]), q = S.impactQ(t - (t0 + d) + 2 / 30, 0.1);
      const M = S.makeM(pos, 12 * deg * Math.sin(Math.PI * g) * (j % 2 ? 1 : -1), 1, phi, 1 + 0.13 * Math.sin(Math.PI * g), q, [0, gl.shape.bottom]);
      S.fillShape(ctx, parts, M, u < 0.5 ? fillA : fillB, u >= 0.08 && u < 0.5 ? { to: fillB, p: clamp((u - 0.08) / 0.37), dir: phi } : null);
    });
  }
  // stat / comment: {value, label?, at, full?}
  MG.scene('smStat', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const { C0, Spx, ly } = geo(W, H, full);
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      budGlyphs(ctx, t, beats[0].L, info.entry, glyphLines(row.value, 8), W, C0, Spx, C0[1], (full ? 1440 : H) * 0.3, pair(info.g0 - 1)[1], pair(info.g0)[1]);
      labels(ctx, t, beats.map((b) => ({ ...b, L: b.L + 0.2 })), W, H, (p) => inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, p)), ly);
    },
  });
  // headline: {text, sub?, at, full?}
  MG.scene('smTitle', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const { C0, Spx, ly } = geo(W, H, full);
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const lines = glyphLines(row.text, 11);
      budGlyphs(ctx, t, beats[0].L, info.entry, lines, W, C0, Spx, C0[1], (full ? 1440 : H) * (lines.length > 1 ? 0.42 : 0.24), pair(info.g0 - 1)[1], pair(info.g0)[1]);
      labels(ctx, t, beats.map((b) => ({ ...b, L: b.L + 0.3 })), W, H, (p) => inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, p)), ly);
    },
  });

  // ---------------------------------------------------------------- stamp: the hero becomes a pill with the verdict
  // row: {text, at}
  MG.scene('smStamp', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const { C0, Spx } = geo(W, H, full, 0.45, 0.86);
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const h = heroAt(t, beats, info.entry, info.g0, C0, Spx);
      S.fillShape(ctx, h.parts, h.M, h.fill, h.sweep);
      if (h.i >= 0) { const b = worldBox(h.parts, h.M), txt = String(row.text).toUpperCase(); ctx.font = '700 96px Outfit';
        const size = Math.min(96, 96 * (b.w * 0.84) / ctx.measureText(txt).width);
        rise(ctx, t, beats[0].L - 0.02, C0[0], b.y0 + b.h / 2 + size * 0.36, `700 ${Math.round(size)}px Outfit`, inkOn(h.fill), txt, 'center', '-2px'); }
    },
  });

  // ---------------------------------------------------------------- quote: the hero becomes a speech bubble
  // row: {text (verbatim), label?, marks[{phrase, at}], at}. Lines rise in; each marked phrase gets a marker
  // sweep (accent) when it is said.
  MG.scene('smQuote', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const { C0, Spx } = geo(W, H, full, 0.44, 0.94);
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const h = heroAt(t, beats, info.entry, info.g0, C0, Spx, { fillOf: (k) => (k < 0 ? pair(info.g0 - 1)[1] : C.white) });
      shadowed(ctx, () => S.fillShape(ctx, h.parts, h.M, h.fill, h.sweep));
      if (h.i < 0 || t < h.win[0].t1 - 0.05) return;
      const b = worldBox(h.parts, h.M); ctx.font = '600 50px Outfit'; ctx.letterSpacing = '0px';
      const lines = wrapText(ctx, row.text, b.w * 0.84), lh = 62, y0 = b.y0 + (b.h - 22 - lines.length * lh) / 2 + 46, x0 = b.x0 + b.w * 0.08;
      if (row.label) rise(ctx, t, beats[0].L, b.x0 + 4, b.y0 - 22, '600 34px Outfit', inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, [b.x0, b.y0 - 30])), String(row.label).toUpperCase(), 'left', '2px');
      // marker sweeps under marked phrases (computed per word)
      const norm = (s) => s.toLowerCase().replace(/[^a-z0-9%$]/g, '');
      lines.forEach((ln, li) => {
        const ws = ln.split(' '); let x = x0; const y = y0 + li * lh;
        const pos = ws.map((w) => { const p = { w, x, wd: ctx.measureText(w).width }; x += p.wd + ctx.measureText(' ').width; return p; });
        for (const m of row.marks || []) { const ph = String(m.phrase).split(/\s+/).map(norm), mt = m.at - box.start;
          for (let i = 0; i + ph.length <= pos.length; i++) if (ph.every((p, j) => norm(pos[i + j].w) === p)) {
            const a = pos[i], z = pos[i + ph.length - 1], wfull = z.x + z.wd - a.x, pr = EIO(clamp((t - mt) / 0.3));
            if (pr > 0) { ctx.fillStyle = C.mari; ctx.fillRect(a.x - 6, y - 38, (wfull + 12) * pr, 50); } } }
        rise(ctx, t, beats[0].L + li * 0.08, x0, y, '600 50px Outfit', C.ink, ln, 'left');
      });
    },
  });

  // ---------------------------------------------------------------- list: one bar per item, out of the hero
  // row: {title?, items[{text, at}]}. The hero folds into the circle; each item's bar stretches out of it to its
  // slot (circle → bar morph along an arc) and the words rise inside.
  MG.scene('smList', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box), n = beats.length;
      const top = row.title ? 190 : 110, bot = (full ? 1440 : H) - 60, slot = Math.min(150, (bot - top) / n), bw = W * 0.84;
      const C0 = [W / 2, top + (n * slot) / 2], Spx = bw;
      fields(ctx, t, beats, info.g0, W, H, C0, 300);
      if (row.title) rise(ctx, t, 0.1, W * 0.08, 120, '700 64px Outfit', inkOn(pair(info.g0 - 1)[0]), String(row.title), 'left', '-1px');
      // the hero folds to a small circle at the centre before the first bar
      const L0 = beats[0].L, fold = S.cushion(clamp((t - (L0 - 0.75)) / 0.45), 0.45);
      if (t < L0) { const A = S_(info.entry || 'circle'), parts = info.entry && info.entry !== 'circle' ? S.blend(A, S_('circle'), fold) : S_('circle');
        S.fillShape(ctx, parts, S.makeM(C0, 0, 300 * (info.entry ? 1 - 0.6 * EM(fold) : EO(clamp(t / 0.3)) * 0.4), Math.PI / 2, 1, 0, [0, 0]), pair(info.g0 - 1)[1], null); }
      beats.forEach((b, k) => {
        const t0 = b.L - 0.45, u = S.cushion(clamp((t - t0) / 0.45), 0.45); if (t < t0) return;
        const pos = [W / 2, top + k * slot + slot / 2], g = EM(u), fill = pair(info.g0 + k)[1];
        const ctrl = [C0[0] + (k % 2 ? 1 : -1) * 120, (C0[1] + pos[1]) / 2 - 40], p = S.qbez(C0, ctrl, pos, g);
        const barKey = 'bar:' + Math.round(slot * 0.72) + 'x' + Math.round(bw); put(barKey, rrD(256, Math.round(256 * slot * 0.72 / bw), Math.round(128 * slot * 0.72 / bw)));
        const parts = u < 1 ? S.blend({ body: S.circ(0, 0, 0.05, S.NB), inners: [] }, S_(barKey), u) : S_(barKey);
        const q = S.impactQ(t - b.L + 2 / 30, 0.08);
        shadowed(ctx, () => S.fillShape(ctx, parts, S.makeM(p, 8 * deg * Math.sin(Math.PI * g) * (k % 2 ? 1 : -1), Spx, Math.PI / 2, 1 + 0.12 * Math.sin(Math.PI * g), q, [0, 0]), fill, null));
        if (u >= 1) { ctx.font = '600 46px Outfit'; const txt = wrapText(ctx, b.label, bw * 0.84)[0] || '';
          rise(ctx, t, b.L, W / 2 - bw / 2 + 44, pos[1] + 16, '600 46px Outfit', inkOn(fill), txt, 'left'); }
      });
    },
  });

  // ---------------------------------------------------------------- chain: linked nodes out of the hero
  // row: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?, full?}
  MG.scene('smChain', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box), n = beats.length;
      const area = full ? 1440 : H, perRow = n > 4 ? Math.ceil(n / 2) : n, rowsN = Math.ceil(n / perRow);
      const gap = (W * 0.88) / perRow, r = Math.min(gap * 0.36, 78), rowH = r * 2 + 120, y0 = area * 0.5 - ((rowsN - 1) * rowH) / 2 + (row.title ? 30 : 0);
      const pos = beats.map((_, i) => { const rr = Math.floor(i / perRow), c = i % perRow, cnt = rr === rowsN - 1 ? n - rr * perRow : perRow;
        return [W / 2 - ((cnt - 1) * gap) / 2 + c * gap, y0 + rr * rowH]; });
      const C0 = [W / 2, area * 0.5], fB = Number.isFinite(row.breakAt) ? row.breakAt - box.start : 1e9, bi = row.breakIndex ?? Math.floor(n / 2);
      fields(ctx, t, beats, info.g0, W, H, C0, 300);
      const fieldNow = fieldAt(t, beats, info.g0, C0, 300, W, H, [W / 2, 40]), ink = inkOn(fieldNow);
      if (row.title) rise(ctx, t, 0.1, W * 0.08, area * 0.14, '700 72px Outfit', ink, String(row.title), 'left', '-1px');
      // hero folds into the first node
      if (t < beats[0].L) { const L0 = beats[0].L, fold = S.cushion(clamp((t - (L0 - 0.75)) / 0.45), 0.45), A = S_(info.entry || 'circle');
        const parts = info.entry && info.entry !== 'circle' ? S.blend(A, S_('circle'), fold) : S_('circle');
        S.fillShape(ctx, parts, S.makeM(C0, 0, 300 * (info.entry ? 1 - 0.5 * EM(fold) : EO(clamp(t / 0.3)) * 0.5), Math.PI / 2, 1, 0, [0, 0]), pair(info.g0 - 1)[1], null); }
      // links (behind nodes): grow when the next node lands, retract outward from the break
      ctx.lineCap = 'round';
      for (let i = 0; i < n - 1; i++) {
        if (Math.floor(i / perRow) !== Math.floor((i + 1) / perRow)) continue;
        const grow = EM(clamp((t - beats[i + 1].L) / 0.3)); if (grow <= 0) continue;
        const dead = clamp((t - fB - 0.08 * Math.abs(i + 0.5 - bi)) / 0.25), a = pos[i], b = pos[i + 1];
        const touches = i === bi || i + 1 === bi;
        let s0 = r, s1 = gap - r; const len = (s1 - s0) * grow * (touches ? 1 - EM(dead) : 1);
        ctx.strokeStyle = ink; ctx.globalAlpha = dead > 0 && !touches ? 1 - 0.6 * EM(dead) : 1;
        ctx.lineWidth = 12; ctx.beginPath();
        if (touches && i + 1 === bi) { ctx.moveTo(a[0] + s0, a[1]); ctx.lineTo(a[0] + s0 + len, a[1]); } else if (touches) { ctx.moveTo(b[0] - s0, b[1]); ctx.lineTo(b[0] - s0 - len, b[1]); }
        else { ctx.moveTo(a[0] + s0, a[1]); ctx.lineTo(a[0] + s0 + len, a[1]); }
        ctx.stroke(); ctx.globalAlpha = 1;
      }
      beats.forEach((b, k) => {
        const t0 = b.L - 0.45, u = S.cushion(clamp((t - t0) / 0.45), 0.45); if (t < t0) return;
        const g = EM(u), ctrl = [(C0[0] + pos[k][0]) / 2, Math.min(C0[1], pos[k][1]) - 160], p = S.qbez(C0, ctrl, pos[k], g);
        let scale = r / 0.4, fill = pair(info.g0 + k)[1];
        if (fill === fieldNow) fill = fieldNow === C.ink ? C.cream : C.ink;          // never the field colour
        if (k === bi && t >= fB) { const e = clamp((t - fB) / 0.32); fill = C.verm; scale *= e < 0.25 ? 1 + 0.25 * (e / 0.25) : Math.max(0, 1.25 - 1.6 * (e - 0.25)); }
        if (scale <= 0.5) return;
        const q = S.impactQ(t - b.L + 2 / 30, 0.1);
        S.fillShape(ctx, S_('circle'), S.makeM(p, 0, scale * (0.4 + 0.6 * g), Math.PI / 2, 1 + 0.12 * Math.sin(Math.PI * g), q, [0, 0.4]), fill, null);
        if (u >= 1 && !(k === bi && t >= fB)) {
          const lab = String(b.label).toUpperCase(); let fs = r * 0.62; ctx.font = `700 ${fs}px Outfit`;
          const lw = ctx.measureText(lab).width; if (lw > r * 1.6) { fs *= (r * 1.6) / lw; ctx.font = `700 ${fs}px Outfit`; }
          ctx.fillStyle = inkOn(fill); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.letterSpacing = '0px';
          ctx.fillText(lab, pos[k][0], pos[k][1] + 2);
          const sub = row.items[k].sub; if (sub) rise(ctx, t, b.L + 0.1, pos[k][0], pos[k][1] + r + 50, '500 30px Outfit', ink, String(sub), 'center');
        }
      });
      if (t >= fB + 0.2) rise(ctx, t, fB + 0.2, W / 2, y0 + (rowsN - 1) * rowH + r + (full ? 210 : 150), `700 ${full ? 110 : 86}px Outfit`, C.verm, String(row.breakText || 'It stops').toUpperCase(), 'center', '-2px');
    },
  });

  // ---------------------------------------------------------------- compare: the hero splits into cards
  // row: {items[{label, sub?, at}], vs?}
  MG.scene('smCompare', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H, full } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box), n = beats.length;
      const area = full ? 1440 : H, gapX = n === 2 ? 110 : 30, cw = (W * 0.9 - (n - 1) * gapX) / n, C0 = [W / 2, area * 0.46];
      fields(ctx, t, beats, info.g0, W, H, C0, 300);
      const L0 = beats[0].L;
      if (t < L0) { const fold = S.cushion(clamp((t - (L0 - 0.75)) / 0.45), 0.45), A = S_(info.entry || 'circle');
        const parts = info.entry && info.entry !== 'circle' ? S.blend(A, S_('circle'), fold) : S_('circle');
        S.fillShape(ctx, parts, S.makeM(C0, 0, 300 * (info.entry ? 1 - 0.4 * EM(fold) : EO(clamp(t / 0.3)) * 0.6), Math.PI / 2, 1, 0, [0, 0]), pair(info.g0 - 1)[1], null); }
      beats.forEach((b, k) => {
        const t0 = b.L - 0.45, u = S.cushion(clamp((t - t0) / 0.45), 0.45); if (t < t0) return;
        const pos = [W * 0.05 + cw / 2 + k * (cw + gapX), C0[1]], g = EM(u), fill = C.white;
        const p = S.qbez(C0, [(C0[0] + pos[0]) / 2, C0[1] - 140], pos, g);
        const parts = u < 1 ? S.blend(S_('circle'), S_('tile'), u) : S_('tile');
        shadowed(ctx, () => S.fillShape(ctx, parts, S.makeM(p, (k % 2 ? 1 : -1) * 10 * deg * Math.sin(Math.PI * g), cw, Math.PI / 2, 1 + 0.12 * Math.sin(Math.PI * g), S.impactQ(t - b.L + 2 / 30, 0.1), [0, 0]), fill, null));
        if (u >= 1) { const it = row.items[k], txtW = cw * 0.84; ctx.font = '700 58px Outfit';
          const size = Math.min(58, 58 * txtW / ctx.measureText(String(it.label)).width);
          rise(ctx, t, b.L, pos[0], pos[1] - (it.sub ? 18 : -18), `700 ${Math.round(size)}px Outfit`, C.ink, String(it.label), 'center', '-1px');
          if (it.sub) { ctx.font = '500 34px Outfit'; const sl = wrapText(ctx, it.sub, txtW).slice(0, 2);
            sl.forEach((ln, j) => rise(ctx, t, b.L + 0.12 + j * 0.06, pos[0], pos[1] + 44 + j * 40, '500 34px Outfit', '#5a5763', ln, 'center')); } }
      });
      if (n === 2 && row.vs !== false && t >= beats[1].L + 0.15) {
        const e = EO(clamp((t - beats[1].L - 0.15) / 0.3)); ctx.save(); ctx.translate(W / 2, C0[1]); ctx.scale(e, e);
        ctx.fillStyle = C.verm; ctx.beginPath(); ctx.arc(0, 0, 58, 0, 2 * Math.PI); ctx.fill();
        ctx.font = '700 52px Outfit'; ctx.fillStyle = C.cream; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('VS', 0, 3); ctx.restore(); }
    },
  });
})();
