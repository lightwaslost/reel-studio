// archive-doc scenes: the canonical content blocks drawn as a documentary on film paper. Each row canvas is full
// frame and transparent, draws inside its layout's zone and spans its chapter (box.start/end). The page (paper) and
// the film overlay (grain/flicker/vignette, 10 fps, never over the face) are separate whole-reel canvases.
(() => {
  const A = window.ADC, { INK, RED, F } = A;
  const ZONES = { split: { x: 60, y: 110, w: 960, h: 880 }, full: { x: 60, y: 130, w: 960, h: 1380 } };
  const zoneOf = (row) => (row.full ? ZONES.full : ZONES.split);
  const clear = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); };
  const fonts = async () => {
    await Promise.all([`400 40px ${F.serif}`, `italic 400 40px ${F.serif}`, `40px ${F.type}`, `600 40px ${F.hand}`].map((f) => document.fonts.load(f, 'Aa 0123')));
    return {};
  };
  const layoutAt = (t) => { const R = window.REEL; let cur = R.layouts[0].layout; for (const l of R.layouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };

  // ---------------------------------------------------------------- whole-reel layers
  MG.scene('adPage', { preload: fonts, draw(c) { clear(c); A.paper(c); } });
  MG.scene('adOverlay', {
    draw(c, t) {
      clear(c);
      const f = window.REEL.geometry[layoutAt(t)].face, hole = f.hide ? null : { x: f.x - 16, y: f.y - 16, w: f.w + 32, h: f.h + 32 };
      A.film(c, t, hole);
    },
  });

  // ---------------------------------------------------------------- THEN vs NOW: modern dark panel → hard cut → film-paper patent page
  // row: {now: {src, label, chips[{text, at}]}, cutAt, title, items[{text, at}], seed?}
  MG.scene('adThenNow', {
    preload: fonts,
    async prepare(el, row) { return { img: await A.loadImage(row.now?.src) }; },
    draw(c, tl, row, box, _s, st) {
      const t = box.start + tl; // absolute reel time (row times are absolute)
      clear(c); const z = zoneOf(row), T = A.ST(t);
      if (T < row.cutAt) {
        // NOW: near-black glass panel, the real photo in colour, UI chips stacking on their words
        c.save(); c.fillStyle = '#0b0e12'; c.fillRect(0, 0, 1080, z.y + z.h + 30);
        if (st.img) { const iw = st.img.naturalWidth, ih = st.img.naturalHeight, w = z.w * 0.82, h = z.h * 0.55, k = Math.max(w / iw, h / ih), s = 1 + 0.04 * A.easeInOut((T - box.start) / 3);
          c.save(); c.beginPath(); const rx = z.x + (z.w - w) / 2, ry = z.y + 150; c.roundRect(rx, ry, w, h, 28); c.clip(); c.drawImage(st.img, rx + (w - iw * k * s) / 2, ry + (h - ih * k * s) / 2, iw * k * s, ih * k * s); c.restore();
          const g = c.createRadialGradient(540, ry + h / 2, h * 0.2, 540, ry + h / 2, w * 0.8); g.addColorStop(0, 'rgba(11,14,18,0)'); g.addColorStop(1, 'rgba(11,14,18,0.85)'); c.fillStyle = g; c.fillRect(rx, ry, w, h); }
        c.font = `600 30px ${F.sans}`; c.fillStyle = '#7d8794'; c.fillText('NOW', z.x + 20, z.y + 60);
        c.font = `700 64px ${F.sans}`; c.fillStyle = '#f4f6f8'; c.fillText(row.now?.label || '', z.x + 20, z.y + 125);
        (row.now?.chips || []).forEach((ch, i) => { if (T < ch.at) return; c.font = `600 40px ${F.sans}`; const w = c.measureText(ch.text).width + 56, x = z.x + 20 + i * 24, y = z.y + z.h - 210 + i * 76;
          c.fillStyle = '#2f6fe4'; c.beginPath(); c.roundRect(x, y, w, 62, 10); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#fff'; c.fillText(ch.text, x + 28, y + 44); });
        c.restore(); return;
      }
      // THEN: a faint patent drawing; the title typed; each item typed on its word, ticked with a red rule
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 4, 0.2);
      A.typewriter(c, (row.title || '').toUpperCase(), z.x + 50, z.y + 120, t, row.cutAt, { size: 58, cps: 26, cursor: false });
      c.save(); c.strokeStyle = RED; c.lineWidth = 3; c.beginPath(); c.moveTo(z.x + 50, z.y + 150); c.lineTo(z.x + 50 + Math.min(1, (T - row.cutAt) / 0.6) * 520, z.y + 150); c.stroke(); c.restore();
      (row.items || []).forEach((it, i) => {
        const y = z.y + 290 + i * 150, live = T >= it.at && (i === row.items.length - 1 || T < row.items[i + 1].at);
        c.save(); c.font = `italic 400 44px ${F.serif}`; c.fillStyle = RED; if (T >= it.at) c.fillText(`${i + 1}.`, z.x + 50, y); c.restore();
        A.typewriter(c, it.text.toUpperCase(), z.x + 120, y, t, it.at, { size: 54, cps: 22, cursor: live });
      });
    },
  });

  // ---------------------------------------------------------------- logos as ink impressions on specimen cards
  // row: {words?[{w, at}], items[{name, label?, sub?, src, at}]}
  MG.scene('adLogos', {
    preload: fonts,
    async prepare(el, row) {
      const n = row.items.length, cw = n === 1 ? 560 : n === 2 ? 430 : 290, ch = n <= 2 ? 360 : 280;
      return { cw, ch, logos: await Promise.all(row.items.map(async (it) => { const im = await A.loadImage(it.src); return im ? A.inkLogo(im, cw - 80, ch - 150) : null; })) };
    },
    draw(c, tl, row, box, _s, st) {
      const t = box.start + tl; // absolute reel time (row times are absolute)
      clear(c); const z = zoneOf(row), T = A.ST(t);
      let top = z.y + 80;
      if (row.words) top += A.words(c, row.words, 540, z.y + 90, t, { size: 76, maxW: 900, accent: row.accent }) + 20;
      const n = row.items.length, gap = 40, totalW = n * st.cw + (n - 1) * gap, y0 = Math.max(top, z.y + (z.h - st.ch) / 2 + 40);
      row.items.forEach((it, i) => {
        if (T < it.at) return;
        const k = A.K(t) - Math.round(it.at * A.FPS), s = k === 0 ? 1.08 : 1, rot = (A.hash(i, 9) - 0.5) * 0.05, x = 540 - totalW / 2 + i * (st.cw + gap) + st.cw / 2, y = y0 + st.ch / 2;
        c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
        c.fillStyle = 'rgba(40,28,15,0.22)'; c.fillRect(-st.cw / 2 + 8, -st.ch / 2 + 12, st.cw, st.ch);
        c.fillStyle = '#f7f4ec'; c.fillRect(-st.cw / 2, -st.ch / 2, st.cw, st.ch); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-st.cw / 2 + 12, -st.ch / 2 + 12, st.cw - 24, st.ch - 24);
        const lg = st.logos[i];
        if (lg) { c.globalAlpha = k === 0 ? 0.6 : 0.95; c.drawImage(lg, -lg.width / 2, -st.ch / 2 + 30); c.globalAlpha = 1; }
        else { c.font = `italic 400 120px ${F.serif}`; c.fillStyle = INK; c.textAlign = 'center'; c.fillText(it.name.slice(0, 2), 0, -10); }
        c.textAlign = 'center'; c.fillStyle = INK; c.font = `400 44px ${F.serif}`; c.fillText(it.label || it.name, 0, st.ch / 2 - 62);
        if (it.sub) { c.font = `italic 400 30px ${F.serif}`; c.fillStyle = RED; c.fillText(it.sub, 0, st.ch / 2 - 26); }
        c.restore();
      });
    },
  });

  // ---------------------------------------------------------------- stamp: a word-by-word line, then the red archival stamp slams
  // row: {words?[{w, at}], text, sub?, at}
  MG.scene('adStamp', {
    preload: fonts,
    draw(c, tl, row, box) {
      const t = box.start + tl; // absolute reel time (row times are absolute)
      clear(c); const z = zoneOf(row);
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 9, 0.12);
      if (row.words) A.words(c, row.words, 540, z.y + 160, t, { size: 84, maxW: 880, accent: row.accent });
      A.stamp(c, row.text.toUpperCase(), 540, z.y + z.h * 0.66, t, row.at, { size: 118, sub: row.sub });
    },
  });

  // ---------------------------------------------------------------- photo: archival print, slow push, colour isolation, crash zoom, annotation
  // row: {src, at?, caption?, crashAt?, focus?[u, v], isolate?{at, u, v, r}, note?{text, at, pos[u, v], tip[u, v]}}
  MG.scene('adPhoto', {
    preload: fonts,
    async prepare(el, row) { const z = zoneOf(row), img = await A.loadImage(row.src); return { a: img ? A.archival(img, z.w - 80, Math.round((z.w - 80) * 0.72)) : null }; },
    draw(c, tl, row, box, _s, st) {
      const t = box.start + tl; // absolute reel time (row times are absolute)
      clear(c); const z = zoneOf(row); if (!st.a) return;
      const fw = st.a.width, fh = st.a.height, fx = 540 - fw / 2, fy = z.y + 40;
      const r = A.photo(c, st.a, fx, fy, fw, fh, t, row.at ?? box.start, box.end, { crashAt: row.crashAt ?? null, focus: row.focus || [0.5, 0.5], isolate: row.isolate || null });
      if (!r) return;
      if (row.caption) { c.save(); c.font = `italic 400 46px ${F.serif}`; c.fillStyle = INK; c.textAlign = 'center'; c.fillText(row.caption, 540, fy + fh + 74); c.restore(); }
      if (row.note && A.ST(t) >= row.note.at) {
        // the annotation follows the subject through the push/crash: map image-relative points through the transform
        const map = ([u, v]) => [r.dx + u * r.dw, r.dy + v * r.dh];
        const [ax, ay] = map(row.note.tip), [tx, ty] = row.note.pos ? [fx + row.note.pos[0] * fw, fy + row.note.pos[1] * fh] : [ax, ay - 160];
        A.annotate(c, row.note.text, tx, ty, Math.min(fx + fw - 10, Math.max(fx + 10, ax)), Math.min(fy + fh - 10, Math.max(fy + 10, ay)), t, row.note.at, { color: row.note.color || '#fbf8f0', bend: row.note.bend ?? 0.3 });
      }
    },
  });
})();
