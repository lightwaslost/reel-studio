// archive-doc scenes: the canonical content blocks drawn as a documentary on film paper. Each row canvas is full
// frame and transparent, draws inside its layout's zone and spans its chapter (box.start/end). The page (paper) and
// the film overlay (grain/flicker/vignette, 10 fps, never over the face) are separate whole-reel canvases.
// Density rule (the test felt sparse): pictures fill the zone, type is display size, nothing sits on bare paper.
(() => {
  const A = window.ADC, { INK, RED, F } = A;
  const ZONES = { split: { x: 60, y: 100, w: 960, h: 890 }, full: { x: 60, y: 130, w: 960, h: 1380 } };
  const zoneOf = (row) => (row.full ? ZONES.full : ZONES.split);
  const clear = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); };
  const fonts = async () => {
    await Promise.all([`400 40px ${F.serif}`, `italic 400 40px ${F.serif}`, `40px ${F.type}`, `600 40px ${F.hand}`].map((f) => document.fonts.load(f, 'Aa 0123')));
    return {};
  };
  const layoutAt = (t) => { const R = window.REEL; let cur = R.layouts[0].layout; for (const l of R.layouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };
  const abs = (tl, box) => box.start + tl;
  const fitFont = (c, text, font, max, start) => { let s = start; c.font = font(s); while (s > 20 && c.measureText(text).width > max) { s -= 4; c.font = font(s); } return s; };
  // entrance: 'drop' falls in from above over 3 steps with a settle; 'press' appears half-inked then full; 'cut' just appears
  const enter = (t, t0, kind) => {
    const k = A.K(t) - Math.round(t0 * A.FPS);
    if (kind === 'drop') return { dy: [-140, -40, 8, 0][Math.min(3, k)] ?? 0, a: 1, rot: [0.03, 0.012, -0.004, 0][Math.min(3, k)] ?? 0, s: 1 };
    if (kind === 'press') return { dy: 0, a: k === 0 ? 0.5 : 1, rot: 0, s: k === 0 ? 1.06 : 1 };
    return { dy: 0, a: 1, rot: 0, s: 1 };
  };

  // ---------------------------------------------------------------- whole-reel layers
  MG.scene('adPage', { preload: fonts, draw(c) { clear(c); A.paper(c); } });
  MG.scene('adOverlay', {
    draw(c, t) {
      clear(c);
      const f = window.REEL.geometry[layoutAt(t)].face, hole = f.hide ? null : { x: f.x - 16, y: f.y - 16, w: f.w + 32, h: f.h + 32 };
      A.film(c, t, hole);
    },
  });

  // ---------------------------------------------------------------- THEN vs NOW: dark modern panel (+ UI chips) → hard cut → patent page
  // row: {now: {src, label, chips[{text, at}]}, cutAt, title, items[{text, at}], seed?}
  MG.scene('adThenNow', {
    preload: fonts,
    async prepare(el, row) { return { img: await A.loadImage(row.now?.src) }; },
    draw(c, tl, row, box, _s, st) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t);
      if (T < row.cutAt) {
        c.save(); c.fillStyle = '#0b0e12'; c.fillRect(0, 0, 1080, z.y + z.h + 20);
        const w = z.w, h = Math.round(z.h * 0.62), rx = z.x, ry = z.y + 170;
        if (st.img) { const iw = st.img.naturalWidth, ih = st.img.naturalHeight, k = Math.max(w / iw, h / ih), s = 1 + 0.05 * A.easeInOut((T - box.start) / 3);
          c.save(); c.beginPath(); c.roundRect(rx, ry, w, h, 28); c.clip(); c.drawImage(st.img, rx + (w - iw * k * s) / 2, ry + (h - ih * k * s) / 2, iw * k * s, ih * k * s); c.restore();
          const g = c.createLinearGradient(0, ry, 0, ry + h); g.addColorStop(0.55, 'rgba(11,14,18,0)'); g.addColorStop(1, 'rgba(11,14,18,0.9)'); c.fillStyle = g; c.fillRect(rx, ry, w, h); }
        c.font = `600 34px ${F.sans}`; c.fillStyle = '#7d8794'; c.fillText('NOW', z.x + 4, z.y + 56);
        c.font = `700 96px ${F.sans}`; c.fillStyle = '#f4f6f8'; c.fillText(row.now?.label || '', z.x, z.y + 150);
        (row.now?.chips || []).forEach((ch, i) => { if (T < ch.at) return; const k = A.K(t) - Math.round(ch.at * A.FPS); c.font = `600 50px ${F.sans}`; const cw = c.measureText(ch.text).width + 64, x = z.x + 30 + i * 30, y = ry + h - 120 - ((row.now.chips.length - 1 - i) * 92) + (k === 0 ? 14 : 0);
          c.globalAlpha = k === 0 ? 0.6 : 1; c.fillStyle = '#2f6fe4'; c.beginPath(); c.roundRect(x, y, cw, 76, 12); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#fff'; c.fillText(ch.text, x + 32, y + 54); c.globalAlpha = 1; });
        c.restore(); return;
      }
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 4, 0.24);
      A.typewriter(c, (row.title || '').toUpperCase(), z.x + 40, z.y + 120, t, row.cutAt, { size: 76, cps: 26, cursor: false, maxW: 880 });
      c.save(); c.strokeStyle = RED; c.lineWidth = 4; c.beginPath(); c.moveTo(z.x + 40, z.y + 160); c.lineTo(z.x + 40 + Math.min(1, (T - row.cutAt) / 0.6) * 760, z.y + 160); c.stroke(); c.restore();
      const n = (row.items || []).length, gap = Math.min(190, (z.h - 280) / Math.max(1, n));
      if (n <= 2) A.drawArt(c, row.art || 'machine', z.x + z.w * 0.2, z.y + 320 + n * gap, z.w * 0.6, z.y + z.h - (z.y + 320 + n * gap) - 10, t, row.cutAt, { steps: 8, color: 'rgba(27,24,20,0.8)' });
      (row.items || []).forEach((it, i) => {
        const y = z.y + 320 + i * gap, live = T >= it.at && (i === n - 1 || T < row.items[i + 1].at);
        c.save(); c.font = `italic 400 70px ${F.serif}`; c.fillStyle = RED; if (T >= it.at) c.fillText(`${i + 1}.`, z.x + 40, y); c.restore();
        A.typewriter(c, it.text.toUpperCase(), z.x + 140, y, t, it.at, { size: 70, cps: 22, cursor: live, maxW: 780 });
      });
    },
  });

  // ---------------------------------------------------------------- logos: a composed specimen sheet of ink impressions
  // row: {items[{name, label?, sub?, src, at}], enter?: 'press'|'drop', mark?{index, at, text}}
  const logoGrid = (n, z) => {
    if (n === 1) return { cols: 1, cw: 720, ch: 620 };
    if (n === 2) return { cols: 2, cw: 455, ch: 620 };
    if (n <= 4) return { cols: 2, cw: 455, ch: 400 };
    return { cols: 3, cw: 300, ch: 400 };
  };
  MG.scene('adLogos', {
    preload: fonts,
    async prepare(el, row) {
      const z = zoneOf(row), g = logoGrid(row.items.length, z);
      return { g, logos: await Promise.all(row.items.map(async (it) => { const im = await A.loadImage(it.src); return im ? A.inkLogo(im, g.cw - 90, Math.round(g.ch * 0.52)) : null; })) };
    },
    draw(c, tl, row, box, _s, st) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t), { cols, cw, ch } = st.g, n = row.items.length, rows = Math.ceil(n / cols), gap = 40;
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 6, 0.1);
      const H = rows * ch + (rows - 1) * gap, y0 = z.y + (z.h - H) / 2;
      const pos = row.items.map((_, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), c0 = i - r * cols, W = inRow * cw + (inRow - 1) * gap;
        return { x: 540 - W / 2 + c0 * (cw + gap), y: y0 + r * (ch + gap) }; });
      row.items.forEach((it, i) => {
        if (T < it.at) return;
        const e = enter(t, it.at, row.enter || 'press'), rot = (A.hash(i, 9) - 0.5) * 0.04 + e.rot, { x, y } = pos[i];
        c.save(); c.translate(x + cw / 2, y + ch / 2 + e.dy); c.rotate(rot); c.scale(e.s, e.s); c.translate(-cw / 2, -ch / 2);
        A.card(c, 0, 0, cw, ch);
        const lg = st.logos[i];
        if (lg) { c.globalAlpha = e.a * 0.95; c.drawImage(lg, (cw - lg.width) / 2, 40); c.globalAlpha = 1; }
        else { c.font = `italic 400 ${Math.round(ch * 0.36)}px ${F.serif}`; c.fillStyle = INK; c.textAlign = 'center'; c.fillText(it.name.slice(0, 2), cw / 2, ch * 0.5); }
        c.textAlign = 'center'; c.fillStyle = INK; const ls = fitFont(c, it.label || it.name, (s) => `400 ${s}px ${F.serif}`, cw - 60, n <= 2 ? 64 : 48); c.font = `400 ${ls}px ${F.serif}`;
        c.fillText(it.label || it.name, cw / 2, ch - (it.sub ? 78 : 48));
        if (it.sub) { c.font = `italic 400 ${n <= 2 ? 40 : 32}px ${F.serif}`; c.fillStyle = RED; c.fillText(it.sub, cw / 2, ch - 34); }
        c.restore();
      });
      if (row.mark && T >= row.mark.at && pos[row.mark.index]) { const p = pos[row.mark.index];
        A.circle(c, p.x + cw / 2, p.y + ch / 2, cw * 0.62, ch * 0.6, t, row.mark.at);
        if (row.mark.text) A.annotate(c, row.mark.text, Math.min(820, Math.max(260, p.x + cw / 2 + (p.x > 400 ? -200 : 200))), Math.max(z.y + 60, p.y - 40), p.x + cw / 2, p.y + 10, t, row.mark.at + 0.2, { color: RED, size: 76 }); }
    },
  });

  // ---------------------------------------------------------------- stamp: big archival stamp slammed on its subject (photo or patent)
  // row: {text, sub?, at, src? (subject photo)}
  MG.scene('adStamp', {
    preload: fonts,
    async prepare(el, row) { const z = zoneOf(row), img = await A.loadImage(row.src); return { a: img ? A.archival(img, z.w - 60, Math.round(z.h - 60)) : null }; },
    draw(c, tl, row, box, _s, st) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row);
      if (st.a) A.photo(c, st.a, z.x + 30, z.y + 30, st.a.width, st.a.height, t, box.start, box.end, { push: 0.05 });
      else { A.patent(c, z.x, z.y, z.w, z.h, row.seed || 9, 0.3); A.drawArt(c, row.art || 'chip', z.x + z.w * 0.2, z.y + z.h * 0.08, z.w * 0.6, z.h * 0.6, t, box.start, { steps: 6, color: 'rgba(27,24,20,0.55)', pulse: false }); }
      A.stamp(c, row.text.toUpperCase(), 540, z.y + z.h * (st.a ? 0.5 : 0.62), t, row.at, { size: 150, sub: row.sub, rot: -0.07 });
    },
  });

  // ---------------------------------------------------------------- photo: archival print / gilded frame, push, isolation, crash zoom, note
  // row: {src, at?, enter?, caption?, gilded?, colour?, crashAt?, focus?, isolate?{at,u,v,r}, note?{text, at, pos, tip, color}}
  MG.scene('adPhoto', {
    preload: fonts,
    async prepare(el, row) {
      const z = zoneOf(row), img = await A.loadImage(row.src); if (!img) return { a: null };
      const fw = row.gilded ? z.w - 150 : z.w - 40, fh = Math.round(row.full ? Math.min(z.h - 260, fw * 1.15) : Math.min(z.h - (row.caption ? 150 : 60), fw * 0.78));
      const a = A.archival(img, fw, fh); return { a };
    },
    draw(c, tl, row, box, _s, st) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row); if (!st.a) return;
      const t0 = row.at ?? box.start; if (A.ST(t) < t0) return;
      const fw = st.a.width, fh = st.a.height, e = enter(t, t0, row.enter || (row.gilded ? 'drop' : 'cut')), fx = 540 - fw / 2, fy = z.y + (row.gilded ? 56 : 20) + e.dy;
      c.save(); if (e.rot) { c.translate(540, fy + fh / 2); c.rotate(e.rot); c.translate(-540, -(fy + fh / 2)); }
      const src = row.gilded || row.colour ? st.a.colour : st.a;
      if (!src.colour) src.colour = st.a.colour;                       // colour isolation always reads the colour copy
      if (row.gilded) A.gilt(c, fx, fy, fw, fh);
      const r = A.photo(c, src, fx, fy, fw, fh, t, t0, box.end, { crashAt: row.crashAt ?? null, focus: row.focus || [0.5, 0.5], isolate: row.isolate || null, mat: !row.gilded, push: row.gilded ? 0.03 : 0.07 });
      c.restore(); if (!r) return;
      if (row.caption) { c.save(); c.textAlign = 'center'; c.fillStyle = INK; const cap = typeof row.caption === 'string' ? { text: row.caption } : row.caption;
        if (A.ST(t) >= (cap.at ?? t0)) { c.font = `italic 400 ${row.gilded ? 64 : 56}px ${F.serif}`; c.fillText(cap.text, 540, fy + fh + (row.gilded ? 120 : 82));
          if (cap.sub) { c.font = `30px ${F.type}`; c.fillStyle = RED; c.fillText(cap.sub.toUpperCase(), 540, fy + fh + (row.gilded ? 170 : 126)); } }
        c.restore(); }
      if (row.note && A.ST(t) >= row.note.at) {
        const map = ([u, v]) => [r.dx + u * r.dw, r.dy + v * r.dh];
        const [ax, ay] = map(row.note.tip), [tx, ty] = row.note.pos ? [fx + row.note.pos[0] * fw, fy + row.note.pos[1] * fh] : [ax, ay - 160];
        A.annotate(c, row.note.text, tx, ty, Math.min(fx + fw - 10, Math.max(fx + 10, ax)), Math.min(fy + fh - 10, Math.max(fy + 10, ay)), t, row.note.at, { color: row.note.color || '#fbf8f0', bend: row.note.bend ?? 0.3, size: 84 });
      }
    },
  });

  // ---------------------------------------------------------------- map: an old atlas plate; countries tint red as named, a red route joins them
  // row: {title?, countries[{name, at, label?}], full?} + <template> with the pipeline's projected SVG (pipeline/lib/map.mjs)
  MG.scene('adMap', {
    preload: fonts,
    async prepare(el) {
      const holder = document.createElement('div'); holder.innerHTML = el.nextElementSibling.innerHTML;
      const base = [...holder.querySelectorAll('.map-base path')].map((p) => new Path2D(p.getAttribute('d')));
      const hits = [...holder.querySelectorAll('.map-hit')].map((p) => ({ p: new Path2D(p.getAttribute('d')), at: +p.dataset.in }));
      const labels = [...holder.querySelectorAll('.map-label')].map((l) => ({ x: parseFloat(l.style.left), y: parseFloat(l.style.top), text: l.textContent, at: +l.dataset.in }));
      const svg = holder.querySelector('svg'); return { base, hits, labels, w: +svg.getAttribute('width'), h: +svg.getAttribute('height') };
    },
    draw(c, tl, row, box, _s, st) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t), ox = z.x, oy = z.y;
      const s = 1 + 0.04 * A.easeInOut((T - box.start) / Math.max(0.5, box.end - box.start));
      // plate: double rule, graticule, sea hatching
      c.save(); c.fillStyle = '#e6e0d2'; c.fillRect(ox, oy, st.w, st.h); c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(ox, oy, st.w, st.h); c.lineWidth = 1.2; c.strokeRect(ox + 10, oy + 10, st.w - 20, st.h - 20);
      c.beginPath(); c.rect(ox + 12, oy + 12, st.w - 24, st.h - 24); c.clip();
      c.translate(ox + st.w / 2, oy + st.h / 2); c.scale(s, s); c.translate(-st.w / 2, -st.h / 2);
      c.strokeStyle = 'rgba(27,24,20,0.08)'; c.lineWidth = 1; for (let y = 0; y < st.h; y += 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(st.w, y); c.stroke(); }
      c.strokeStyle = 'rgba(27,24,20,0.18)'; c.setLineDash([6, 8]); for (let x = 80; x < st.w; x += 160) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, st.h); c.stroke(); } for (let y = 80; y < st.h; y += 160) { c.beginPath(); c.moveTo(0, y); c.lineTo(st.w, y); c.stroke(); } c.setLineDash([]);
      c.fillStyle = '#efe9db'; c.strokeStyle = INK; c.lineWidth = 1.6; for (const p of st.base) { c.fill(p); c.stroke(p); }
      st.hits.forEach((h) => { const k = A.K(t) - Math.round(h.at * A.FPS); c.fillStyle = '#efe9db'; c.fill(h.p);
        if (k >= 0) { c.globalAlpha = k === 0 ? 0.45 : 0.85; c.fillStyle = RED; c.fill(h.p); c.globalAlpha = 1; }
        c.lineWidth = 2; c.stroke(h.p); });
      // red route between countries in speaking order (each leg draws on over 4 steps when the next country is named)
      const L = st.labels.filter((l) => true).sort((a, b) => a.at - b.at);
      c.strokeStyle = RED; c.lineWidth = 4; c.setLineDash([14, 10]); c.lineCap = 'round';
      for (let i = 1; i < L.length; i++) { const k = A.K(t) - Math.round(L[i].at * A.FPS); if (k < 0) continue; const u = A.clamp((k + 1) / 4), a = L[i - 1], b = L[i], mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - Math.abs(b.x - a.x) * 0.25;
        c.beginPath(); for (let j = 0; j <= 20 * u; j++) { const q = j / 20, x = (1 - q) * (1 - q) * a.x + 2 * (1 - q) * q * mx + q * q * b.x, y = (1 - q) * (1 - q) * a.y + 2 * (1 - q) * q * my + q * q * b.y; j ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      c.setLineDash([]); c.restore();
      // labels: italic serif on a paper slip with a leader; stack upward if they would collide
      const placed = [];
      for (const l of L) { if (T < l.at) continue; c.save(); c.font = `italic 400 52px ${F.serif}`; const w = c.measureText(l.text).width + 30, h = 62;
        const px = ox + (l.x - st.w / 2) * s + st.w / 2, py = oy + (l.y - st.h / 2) * s + st.h / 2;
        let x = Math.max(ox + 20, Math.min(ox + st.w - w - 20, px - w / 2)), y = py - 90;
        for (let tries = 0; tries < 8 && placed.some((q) => x < q.x + q.w && q.x < x + w && y < q.y + q.h && q.y < y + h); tries++) y -= h + 6;
        y = Math.max(oy + 20, y); placed.push({ x, y, w, h });
        c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py); c.lineTo(x + w / 2, y + h); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(px, py, 6, 0, 2 * Math.PI); c.fill();
        c.fillStyle = '#f7f4ec'; c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); c.fillStyle = INK; c.fillText(l.text, x + 15, y + 46); c.restore(); }
      if (row.title) { c.save(); c.font = `italic 400 64px ${F.serif}`; c.fillStyle = INK; c.textAlign = 'center'; c.fillText(row.title, 540, oy + st.h + 80); c.restore(); }
      if (row.stamp) A.stamp(c, row.stamp.text.toUpperCase(), ox + st.w * (row.stamp.u ?? 0.7), oy + st.h * (row.stamp.v ?? 0.78), t, row.stamp.at, { size: 96, rot: -0.1, color: row.stamp.color || INK });   // ink, not red: it lands on red countries
    },
  });

  // ---------------------------------------------------------------- number / year: big italic serif, red underline draws on, small caps caption
  // row: {value, label?, sub?, at}
  MG.scene('adNumber', {
    preload: fonts,
    draw(c, tl, row, box) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t), t0 = row.at ?? box.start;
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 12, 0.22);
      if (T < t0) return; const k = A.K(t) - Math.round(t0 * A.FPS);
      c.save(); c.textAlign = 'center'; c.fillStyle = INK; c.globalAlpha = k === 0 ? 0.45 : 1;
      const size = fitFont(c, String(row.value), (s) => `italic 400 ${s}px ${F.serif}`, z.w - 80, row.full ? 420 : 360);
      const by = z.y + z.h * 0.52 + size * 0.3; c.fillText(String(row.value), 540, by); c.globalAlpha = 1;
      const w = Math.min(z.w - 120, c.measureText(String(row.value)).width), u = A.clamp((k - 1) / 4);
      c.strokeStyle = RED; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(540 - w / 2, by + 34); c.lineTo(540 - w / 2 + w * u, by + 34 + Math.sin(u * 3) * 4); c.stroke();
      if (row.label && k >= 3) { c.font = `52px ${F.type}`; c.fillStyle = RED; c.fillText(row.label.toUpperCase(), 540, by + 120); }
      if (row.sub && k >= 6) { c.font = `italic 400 54px ${F.serif}`; c.fillStyle = INK; c.fillText(row.sub, 540, by + 196); }
      c.restore();
    },
  });

  // ---------------------------------------------------------------- list: typewritten entries on a patent page, numbered in red
  // row: {title?, items[{text, at}]}
  MG.scene('adList', {
    preload: fonts,
    draw(c, tl, row, box) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t);
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 14, 0.24);
      let y = z.y + 110;
      if (row.title) { A.typewriter(c, row.title.toUpperCase(), z.x + 40, y, t, box.start, { size: 70, cursor: false, maxW: 880 }); c.save(); c.strokeStyle = RED; c.lineWidth = 4; c.beginPath(); c.moveTo(z.x + 40, y + 36); c.lineTo(z.x + 40 + Math.min(1, (T - box.start) / 0.6) * 760, y + 36); c.stroke(); c.restore(); y += 170; }
      const n = row.items.length, gap = Math.min(170, (z.y + z.h - y) / n);
      row.items.forEach((it, i) => { const live = T >= it.at && (i === n - 1 || T < row.items[i + 1].at);
        if (T >= it.at) { c.save(); c.font = `italic 400 70px ${F.serif}`; c.fillStyle = RED; c.fillText(`${i + 1}.`, z.x + 40, y + i * gap); c.restore(); }
        A.typewriter(c, it.text.toUpperCase(), z.x + 140, y + i * gap, t, it.at, { size: 64, cps: 22, cursor: live, maxW: 780 }); });
    },
  });

  // ---------------------------------------------------------------- chain: ink diagram; skeleton draws on, nodes ink as named, red pulses; break = the line snaps
  // row: {items[{text, sub?, at}], breakAt?, breakIndex?, breakText?, full?}
  MG.scene('adChain', {
    preload: fonts,
    draw(c, tl, row, box) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t), n = row.items.length;
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 16, 0.12);
      const cols = row.full && n > 3 ? 3 : n, rowsN = Math.ceil(n / cols), nw = Math.min(row.full ? 270 : 290, (z.w - (cols - 1) * 50) / cols), nh = row.full ? 210 : 250;
      const gx = (z.w - cols * nw) / Math.max(1, cols - 1), gy = row.full ? 300 : 0, y0 = row.art && !row.full ? z.y + 70 : z.y + (z.h - (rowsN * nh + (rowsN - 1) * gy)) / 2 + (row.full ? 40 : 30);
      const P = row.items.map((_, i) => { const r = Math.floor(i / cols), c0 = r % 2 ? cols - 1 - (i % cols) : i % cols; return { x: z.x + c0 * (nw + gx), y: y0 + r * (nh + gy) }; });
      const kS = A.K(t) - Math.round(box.start * A.FPS), skel = A.clamp((kS + 1) / (row.full ? 20 : 8));   // the diagram draws itself while the speaker sets it up
      const fB = Number.isFinite(row.breakAt) ? row.breakAt : 1e9, bi = row.breakIndex ?? Math.floor(n / 2), kB = A.K(t) - Math.round(fB * A.FPS);
      // connectors
      for (let i = 0; i < n - 1; i++) {
        const a = P[i], b = P[i + 1], ax = a.x + nw / 2, ay = a.y + nh / 2, bx = b.x + nw / 2, by = b.y + nh / 2;
        const sx = ax + (a.y === b.y ? Math.sign(bx - ax) * nw / 2 : 0), sy = ay + (a.y === b.y ? 0 : nh / 2), ex = bx - (a.y === b.y ? Math.sign(bx - ax) * nw / 2 : 0), ey = by - (a.y === b.y ? 0 : nh / 2);
        const live = T >= row.items[i + 1].at, snapped = T >= fB && (i === bi || i === bi - 1);
        c.save(); c.lineWidth = live ? 5 : 3; c.strokeStyle = live ? INK : 'rgba(27,24,20,0.3)'; c.setLineDash(live ? [] : [10, 10]); c.lineCap = 'round';
        const L = Math.hypot(ex - sx, ey - sy), ux = (ex - sx) / L, uy = (ey - sy) / L;
        if (snapped) { const gap = Math.min(L * 0.4, 30 + (kB + 1) * 14), mid = L / 2, curl = Math.min(1, (kB + 1) / 3) * 26;
          c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + ux * (mid - gap) * 0.6, sy + uy * (mid - gap) * 0.6 + curl, sx + ux * (mid - gap), sy + uy * (mid - gap) + curl); c.stroke();
          c.beginPath(); c.moveTo(ex, ey); c.quadraticCurveTo(ex - ux * (mid - gap) * 0.6, ey - uy * (mid - gap) * 0.6 - curl, ex - ux * (mid - gap), ey - uy * (mid - gap) - curl); c.stroke(); }
        else { c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + (ex - sx) * Math.min(1, skel * 1.2), sy + (ey - sy) * Math.min(1, skel * 1.2)); c.stroke();
          if (live && T < fB) { c.fillStyle = RED; const ph = ((A.K(t) + i * 2) % 6) / 6; c.beginPath(); c.arc(sx + (ex - sx) * ph, sy + (ey - sy) * ph, 9, 0, 2 * Math.PI); c.fill(); } }
        c.restore();
      }
      // nodes
      row.items.forEach((it, i) => {
        const { x, y } = P[i], live = T >= it.at, broken = T >= fB && i === bi, k = A.K(t) - Math.round(it.at * A.FPS);
        c.save(); c.globalAlpha = live ? (k === 0 ? 0.55 : 1) : skel * 0.5;
        c.fillStyle = broken ? '#d9d2c3' : '#f7f4ec'; c.fillRect(x, y, nw, nh); c.strokeStyle = broken ? 'rgba(27,24,20,0.4)' : INK; c.lineWidth = 3; c.strokeRect(x, y, nw, nh); c.lineWidth = 1.4; c.strokeRect(x + 10, y + 10, nw - 20, nh - 20);
        if (live) { c.textAlign = 'center'; c.fillStyle = broken ? 'rgba(27,24,20,0.45)' : INK; const fs = fitFont(c, it.text, (s) => `italic 400 ${s}px ${F.serif}`, nw - 40, row.full ? 84 : 100); c.font = `italic 400 ${fs}px ${F.serif}`; c.fillText(it.text, x + nw / 2, y + nh / 2 + fs * 0.3 - (it.sub ? 14 : 0));
          if (it.sub) { c.font = `26px ${F.type}`; c.fillStyle = broken ? 'rgba(200,40,31,0.5)' : RED; c.fillText(it.sub.toUpperCase(), x + nw / 2, y + nh - 24); } }
        c.restore();
        if (broken) { c.save(); c.strokeStyle = RED; c.lineWidth = 10; c.lineCap = 'round'; const u = A.clamp((kB + 1) / 3); c.beginPath(); c.moveTo(x + 20, y + 20); c.lineTo(x + 20 + (nw - 40) * u, y + 20 + (nh - 40) * u); c.stroke(); if (u >= 1) { c.beginPath(); c.moveTo(x + nw - 20, y + 20); c.lineTo(x + 20, y + nh - 20); c.stroke(); } c.restore(); }
      });
      if (row.art && !row.full) { const top = y0 + nh + 70, h = z.y + z.h - top - 20; if (h > 160) A.drawArt(c, row.art, 540 - h / 2, top, h, h, t, row.artAt ?? box.start, { steps: 8, color: 'rgba(27,24,20,0.85)' }); }
      if (row.full) { c.save(); c.font = `italic 400 44px ${F.serif}`; c.fillStyle = 'rgba(27,24,20,0.7)'; c.fillText(`Fig. ${row.fig || 1}`, z.x + 20, y0 - 50); c.restore(); }
      if (T >= fB && row.breakText) A.stamp(c, row.breakText.toUpperCase(), 540, row.full ? y0 + rowsN * nh + gy * (rowsN - 1) + 170 : z.y + z.h - 90, t, fB + 0.5, { size: row.full ? 120 : 90, rot: -0.06 });
    },
  });

  // ---------------------------------------------------------------- headline: word-by-word serif (only the claim, never the caption) + line art draw-on
  // row: {text?, words?[{w, at}], art?: 'chip'|'machine'|'tower', artAt?, label?}
  MG.scene('adTitle', {
    preload: fonts,
    draw(c, tl, row, box) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row);
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 18, 0.14);
      const words = row.words || (row.text ? row.text.split(' ').map((w, i) => ({ w, at: (row.at ?? box.start) + i * 0.3 })) : null);
      let y = z.y + 40;
      if (words) y += A.words(c, words, 540, z.y + 150, t, { size: 128, maxW: 900, accent: row.accent }) + 20;
      if (row.art) { const sz = Math.min(z.w * 0.78, z.y + z.h - y - (row.label ? 90 : 20)); A.drawArt(c, row.art, 540 - sz / 2, y, sz, sz, t, row.artAt ?? box.start, { steps: 10, lw: 6 });
        if (row.label && A.ST(t) >= (row.labelAt ?? (row.artAt ?? box.start) + 1)) { c.save(); c.font = `40px ${F.type}`; c.fillStyle = RED; c.textAlign = 'center'; c.fillText(row.label.toUpperCase(), 540, y + sz + 60); c.restore(); } }
    },
  });

  // ---------------------------------------------------------------- quote: the speaker's sentence typewritten on a paper card; marked phrases underlined red
  // row: {text, label?, marks[{phrase, at}], at?}
  MG.scene('adQuote', {
    preload: fonts,
    draw(c, tl, row, box) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t), t0 = row.at ?? box.start;
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 20, 0.14);
      const size = 60, lh = size * 1.32, maxW = z.w - 160; c.font = `${size}px ${F.type}`;
      const words = row.text.split(' '), lines = []; let cur = '';
      for (const w of words) { const tr = cur ? cur + ' ' + w : w; if (cur && c.measureText(tr).width > maxW) { lines.push(cur); cur = w; } else cur = tr; } lines.push(cur);
      const ch = lines.length * lh + 160, cy = z.y + (z.h - ch) / 2;
      A.card(c, z.x + 20, cy, z.w - 40, ch, { rot: -0.012 });
      if (row.label) { c.save(); c.font = `italic 400 44px ${F.serif}`; c.fillStyle = RED; c.fillText(row.label, z.x + 80, cy + 70); c.restore(); }
      const nChars = T < t0 ? 0 : Math.floor((T - t0) * 34 + 1); let used = 0;
      c.save(); c.font = `${size}px ${F.type}`; c.fillStyle = INK;
      lines.forEach((ln, i) => { const show = ln.slice(0, Math.max(0, nChars - used)); c.fillText(show, z.x + 80, cy + 130 + i * lh); used += ln.length + 1; });
      // underlines
      for (const m of row.marks || []) { if (T < m.at) continue; const k = A.K(t) - Math.round(m.at * A.FPS), u = A.clamp((k + 1) / 3); let start = row.text.toLowerCase().indexOf(m.phrase.toLowerCase()); if (start < 0) continue; const end = start + m.phrase.length; let off = 0;
        lines.forEach((ln, i) => { const a = Math.max(start, off), b = Math.min(end, off + ln.length); if (a < b) { const x0 = z.x + 80 + c.measureText(ln.slice(0, a - off)).width, x1 = z.x + 80 + c.measureText(ln.slice(0, b - off)).width, yy = cy + 130 + i * lh + 14;
          c.strokeStyle = RED; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, yy); c.lineTo(x0 + (x1 - x0) * u, yy + 3); c.stroke(); } off += ln.length + 1; }); }
      c.restore();
    },
  });

  // ---------------------------------------------------------------- compare: two specimen cards, a red italic 'vs'
  // row: {items[{label, sub?, at}]}
  MG.scene('adCompare', {
    preload: fonts,
    draw(c, tl, row, box) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t), n = row.items.length, gap = 90, cw = (z.w - gap * (n - 1)) / n, ch = Math.min(z.h - 80, 620), y0 = z.y + (z.h - ch) / 2;
      A.patent(c, z.x, z.y, z.w, z.h, row.seed || 22, 0.12);
      row.items.forEach((it, i) => { if (T < it.at) return; const e = enter(t, it.at, i % 2 ? 'drop' : 'press'), x = z.x + i * (cw + gap);
        c.save(); c.translate(0, e.dy); c.globalAlpha = e.a; A.card(c, x, y0, cw, ch, { rot: (i % 2 ? 0.015 : -0.015) + e.rot });
        c.textAlign = 'center'; c.fillStyle = INK; const fs = fitFont(c, it.label, (s) => `400 ${s}px ${F.serif}`, cw - 70, 96); c.font = `400 ${fs}px ${F.serif}`; c.fillText(it.label, x + cw / 2, y0 + ch * 0.42);
        if (it.sub) { c.font = `italic 400 52px ${F.serif}`; c.fillStyle = RED; const sw = it.sub.split(' '); let l1 = '', l2 = ''; for (const w of sw) { if (c.measureText(l1 + ' ' + w).width < cw - 70 && !l2) l1 = (l1 + ' ' + w).trim(); else l2 = (l2 + ' ' + w).trim(); } c.fillText(l1, x + cw / 2, y0 + ch * 0.62); if (l2) c.fillText(l2, x + cw / 2, y0 + ch * 0.62 + 60); }
        c.restore(); });
      if (n === 2 && T >= row.items[1].at) { c.save(); c.font = `italic 400 110px ${F.serif}`; c.fillStyle = RED; c.textAlign = 'center'; c.fillText('vs', 540, y0 + ch / 2 + 30); c.restore(); }
    },
  });

  // ---------------------------------------------------------------- CTA: a museum placard in a gilded frame
  // row: {keyword, label?, sub?, at}
  MG.scene('adCta', {
    preload: fonts,
    draw(c, tl, row, box) {
      const t = abs(tl, box); clear(c); const z = zoneOf(row), T = A.ST(t), t0 = row.at ?? box.start; if (T < t0) return;
      const e = enter(t, t0, 'drop'), w = z.w - 110, h = Math.min(z.h - 160, 980), x = 540 - w / 2, y = z.y + (z.h - h) / 2 - 40 + e.dy;
      A.gilt(c, x, y, w, h);
      c.save(); c.fillStyle = '#f4efe2'; c.fillRect(x, y, w, h); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(x + 24, y + 24, w - 48, h - 48);
      c.textAlign = 'center'; c.fillStyle = INK; c.font = `64px ${F.type}`; c.fillText((row.label || 'Comment').toUpperCase(), 540, y + h * 0.26);
      const fs = fitFont(c, row.keyword, (s) => `italic 400 ${s}px ${F.serif}`, w - 120, 300); c.font = `italic 400 ${fs}px ${F.serif}`; c.fillStyle = RED; c.fillText(row.keyword, 540, y + h * 0.26 + fs + 10);
      if (row.sub && A.K(t) - Math.round(t0 * A.FPS) >= 6) { c.font = `italic 400 64px ${F.serif}`; c.fillStyle = INK; c.fillText(row.sub, 540, y + h - 90); }
      c.restore();
    },
  });
})();
