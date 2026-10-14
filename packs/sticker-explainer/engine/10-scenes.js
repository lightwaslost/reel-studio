// sticker-explainer scenes — the canonical content blocks (pipeline/lib/blocks.mjs) as a PaperClip-style explainer
// board: the named company's real logo as a die-cut sticker, the named countries filled on a flat map with pins,
// the real photo as a white-bordered print, the said number counting up, lists/chains/quotes/stamps/compare as
// stickers and dashed arrows. Built on STK (engine/00-stk.js, lifted from mg-styles-15 demos/19-paperclip @49052d80,
// MIT). Each canvas spans its chapter: t = s since the chapter started; row times are absolute (local = at − start).
(() => {
  const S = window.STK, { INK, MID, OR, clamp, oC, oB, eFly, slap, put, tag } = S;
  // Engine scripts run in <head> before the @font-face styles are parsed: wait for the DOM, then load the faces.
  const fonts = async () => {
    if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
    await Promise.all(['800 44px Inter', '700 30px Inter', '500 30px Inter', '900 60px Nunito', '800 40px Nunito'].map((f) => document.fonts.load(f, 'Aa 0123456789')));
    return {};
  };
  const loc = (at, box, d = 0.3) => (Number.isFinite(at) ? at - box.start : d);
  const area = (H) => ({ top: 120, bottom: H > 1400 ? 1330 : H - 50 });          // full frames keep the caption band clear
  const frame = (ctx, box, t, focus) => { const { W, H } = S.begin(ctx, box); S.board(ctx, W, H); ctx.save(); S.camera(ctx, W, H, t, box.end - box.start, focus); return { W, H }; };
  // Close the camera layer; the section heading sits outside it so the push-in never crops it.
  const done = (ctx, row, t) => { ctx.restore(); if (row) S.heading(ctx, row.title, t); };
  const lastLanded = (list, t) => list.filter((p) => t >= p.lt).pop();

  // ---------------------------------------------------------------- logos
  // row: {title?, items[{name, label?, src, at}]}: real logos as die-cut stickers in a 1/2/2×2/3×2 grid, name tags below.
  MG.scene('stkLogos', {
    preload: fonts,
    async prepare(el, row) {
      const { w: W, h: H } = el._mg.box, items = row.items || [], n = items.length, A = area(H);
      const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols), gap = 40;
      const cw = n === 1 ? 720 : Math.floor((W - 108 - (cols - 1) * gap) / cols), ch = Math.min(Math.floor((A.bottom - A.top - 60 - (rows - 1) * gap) / rows), n === 1 ? 520 : n <= 2 ? 460 : 380);
      const y0 = A.top + 40 + Math.floor((A.bottom - A.top - 60 - rows * ch - (rows - 1) * gap) / 2);
      const cells = await Promise.all(items.map(async (it, i) => {
        const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols;
        const x = (W - (inRow * cw + (inRow - 1) * gap)) / 2 + (i % cols) * (cw + gap) + cw / 2, y = y0 + r * (ch + gap) + ch / 2 - 24;
        const img = await S.loadImage(it.src);
        const st = img ? S.sticker(img, cw - 10, ch - 80, { pad: 22, o: 14 }) : S.textSticker([String(it.name)], { font: '800 64px Inter', o: 14, padX: 44, padY: 34 });
        return { x, y, it, st, ch, lt: loc(it.at, el._mg.box) };
      }));
      return { cells };
    },
    draw(ctx, t, row, box, _s, st) {
      const last = lastLanded(st.cells, t);
      frame(ctx, box, t, last && { x: last.x, y: last.y });
      st.cells.forEach((c, i) => {
        const sl = slap(t, c.lt); put(ctx, c.st, c.x, c.y, sl, i % 2 ? 2 : -2);
        const a = clamp((t - c.lt - 0.12) / 0.2);
        if (a > 0) { ctx.font = '700 34px Inter'; const w = ctx.measureText(String(c.it.label || c.it.name)).width + 37; tag(ctx, String(c.it.label || c.it.name), c.x - w / 2, c.y + Math.min(c.st.h / 2, c.ch / 2 - 30) + 18 + (1 - oC(a)) * 14, { a, size: 34 }); }
      });
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- map
  // row: {title?, countries[{name, at, label?}]} + <template> with the pipeline's projected SVG map. Flat explainer
  // map; each named country fills accent as it is said and an accent pin sticker drops on it with its tag.
  MG.scene('stkMap', {
    preload: fonts,
    async prepare(el) {
      const holder = document.createElement('div'); holder.innerHTML = el.nextElementSibling.innerHTML;
      const top = +el.dataset.mapTop || 0;
      const base = [...holder.querySelectorAll('.map-base path')].map((p) => new Path2D(p.getAttribute('d')));
      const hits = [...holder.querySelectorAll('.map-hit')].map((p) => ({ p: new Path2D(p.getAttribute('d')), lt: loc(+p.dataset.in, el._mg.box) }));
      const labels = [...holder.querySelectorAll('.map-label')].map((l) => ({ x: parseFloat(l.style.left), y: parseFloat(l.style.top) + top, text: l.textContent, lt: loc(+l.dataset.in, el._mg.box) }));
      return { top, base, hits, labels };
    },
    draw(ctx, t, row, box, _s, st) {
      const last = lastLanded(st.labels, t);
      const { W } = frame(ctx, box, t, last);
      ctx.save(); ctx.translate(0, st.top);
      ctx.fillStyle = '#D3DCE3'; ctx.strokeStyle = '#F7F9FB'; ctx.lineWidth = 1.4;
      for (const p of st.base) { ctx.fill(p); ctx.stroke(p); }
      for (const h of st.hits) { const u = clamp((t - h.lt) / 0.25); ctx.fillStyle = u > 0 ? S.mixc('D3DCE3', 'FF5A36', oC(u)) : '#D3DCE3'; ctx.fill(h.p); ctx.stroke(h.p); }
      ctx.restore();
      // pins + tags, nearest free spot per tag (in speaking order)
      const placed = [];
      for (const l of [...st.labels].sort((a, b) => a.lt - b.lt)) {
        if (t < l.lt - 0.2) continue;
        const sl = slap(t, l.lt);
        ctx.save(); ctx.globalAlpha = sl.o; ctx.translate(l.x, l.y - 8 * sl.lift * 6); ctx.scale(sl.s, sl.s);
        ctx.shadowColor = 'rgba(22,34,46,0.25)'; ctx.shadowBlur = 10 + 30 * sl.lift; ctx.shadowOffsetY = 6 + 20 * sl.lift;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.fillStyle = OR; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        ctx.font = '700 32px Inter'; const text = String(l.text), w = ctx.measureText(text).width + 35, h = 51;
        let best = null, cost = 1e12;
        for (let y = 130; y < box.h - h - 60; y += 12) for (let x = 20; x < W - w - 20; x += 12) {
          if (placed.some((q) => x < q.x + q.w + 8 && q.x < x + w + 8 && y < q.y + q.h + 8 && q.y < y + h + 8)) continue;
          const dx = x + w / 2 - l.x, dy = y + h - l.y + 30, c = dx * dx + dy * dy * 1.4; if (c < cost) { cost = c; best = { x, y }; }
        }
        best = best || { x: l.x - w / 2, y: l.y - 70 }; placed.push({ ...best, w, h });
        const a = clamp((t - l.lt - 0.1) / 0.2);
        ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(best.x + w / 2, best.y + (best.y < l.y ? h : 0)); ctx.stroke(); ctx.restore();
        tag(ctx, text, best.x, best.y, { a, size: 32 });
      }
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- photo
  // row: {src, label?, at?}: the real photo as a white-bordered rounded print, slapped down at a slight angle.
  MG.scene('stkPhoto', {
    preload: fonts,
    async prepare(el, row) {
      const { w: W, h: H } = el._mg.box, A = area(H), img = await S.loadImage(row.src);
      return { st: img ? S.sticker(img, W - 140, A.bottom - A.top - 80, { shape: 'round', o: 12, radius: 18 }) : null, cy: (A.top + A.bottom) / 2 };
    },
    draw(ctx, t, row, box, _s, st) {
      const { W } = frame(ctx, box, t, null);
      const lt = loc(row.at, box, 0.1), sl = slap(t, lt), drift = 1 + 0.03 * clamp((t - lt) / 4);
      if (st.st) put(ctx, st.st, W / 2, st.cy, { ...sl, s: sl.s * drift }, -2);
      const a = clamp((t - lt - 0.2) / 0.2);
      if (row.label && a > 0 && st.st) tag(ctx, String(row.label), W / 2 - st.st.w / 2 + 30, st.cy + st.st.h / 2 - 30, { a, bg: OR, size: 30 });
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- number
  // row: {value, label?, sub?, at}: the said figure counts up on a white sticker card (heavy sans, accent suffix).
  MG.scene('stkNumber', {
    preload: fonts,
    draw(ctx, t, row, box) {
      const { W, H } = frame(ctx, box, t, null), A = area(H);
      const lt = loc(row.at, box, 0.3), sl = slap(t, lt), m = String(row.value).match(/^([^\d]*)([\d][\d.,]*)(.*)$/);
      const u = oC(clamp((t - lt) / 0.7));
      let pre = '', num = String(row.value), suf = '';
      if (m) { pre = m[1]; suf = m[3]; const target = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length; num = (target * u).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
      let size = 300; ctx.font = `800 ${size}px Inter`;
      const full = pre + (m ? m[2] : num) + suf; while (ctx.measureText(full).width > W - 220 && size > 80) { size -= 10; ctx.font = `800 ${size}px Inter`; }
      const tw = ctx.measureText(full).width, cy = (A.top + A.bottom) / 2 - 30, cw = tw + 120, ch = size * 1.05;
      ctx.save(); ctx.translate(W / 2, cy); ctx.rotate((sl.r - 1.5) * Math.PI / 180); ctx.scale(sl.s, sl.s); ctx.globalAlpha = sl.o;
      ctx.shadowColor = `rgba(22,34,46,${0.26 - 0.08 * sl.lift})`; ctx.shadowBlur = 10 + 34 * sl.lift; ctx.shadowOffsetY = 6 + 34 * sl.lift;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 34); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.textBaseline = 'middle'; ctx.font = `800 ${size}px Inter`; let x = -tw / 2;
      ctx.fillStyle = INK; ctx.fillText(pre + num, x, size * 0.04); x += ctx.measureText(pre + num).width; ctx.fillStyle = OR; ctx.fillText(suf, x, size * 0.04);
      ctx.restore();
      const a = clamp((t - lt - 0.5) / 0.25);
      if (row.label && a > 0) { ctx.font = '700 44px Inter'; const w = ctx.measureText(String(row.label)).width + 48; tag(ctx, String(row.label), W / 2 - w / 2, cy + ch / 2 + 36, { a, size: 44, bg: OR }); }
      if (row.sub && a > 0) { ctx.globalAlpha = a; ctx.fillStyle = MID; ctx.font = '500 32px Inter'; ctx.textAlign = 'center'; ctx.fillText(String(row.sub), W / 2, cy + ch / 2 + 130); ctx.textAlign = 'left'; ctx.globalAlpha = 1; }
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- list
  // row: {title?, items[{text, at}]}: numbered sticker chips stuck down in order.
  MG.scene('stkList', {
    preload: fonts,
    draw(ctx, t, row, box) {
      const { W, H } = frame(ctx, box, t, null), A = area(H), items = row.items || [];
      const font = '700 48px Inter', lines = items.map((it) => S.wrap(ctx, it.text, W - 330, font).slice(0, 2));
      const hs = lines.map((l) => 52 + l.length * 56), gap = 30, total = hs.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
      let y = Math.max(A.top + 40, (A.top + A.bottom - total) / 2);
      items.forEach((it, i) => {
        const lt = loc(it.at, box), sl = slap(t, lt), h = hs[i];
        ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.rotate(((sl.r + (i % 2 ? 0.8 : -0.8)) * Math.PI) / 180); ctx.scale(sl.s, sl.s); ctx.globalAlpha = sl.o;
        ctx.shadowColor = `rgba(22,34,46,${0.24 - 0.08 * sl.lift})`; ctx.shadowBlur = 10 + 30 * sl.lift; ctx.shadowOffsetY = 6 + 28 * sl.lift;
        const cw = W - 150; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-cw / 2, -h / 2, cw, h, 22); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(-cw / 2 + 20, -h / 2 + 20, 72, 72, 16); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '800 34px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), -cw / 2 + 56, -h / 2 + 57); ctx.textAlign = 'left';
        ctx.fillStyle = INK; ctx.font = font; ctx.textBaseline = 'alphabetic'; lines[i].forEach((ln, k) => ctx.fillText(ln, -cw / 2 + 118, -h / 2 + 72 + k * 56));
        ctx.restore();
        y += h + gap;
      });
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- chain
  // row: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?}: sticker nodes linked by dashed arrows
  // that draw on as each next node lands; breakAt greys a node, crosses it out and slaps a CHAIN STOPS badge.
  MG.scene('stkChain', {
    preload: fonts,
    draw(ctx, t, row, box) {
      const { W, H } = frame(ctx, box, t, null), A = area(H), items = row.items || [], n = items.length;
      const perRow = n <= 3 ? n : Math.ceil(n / 2), rowsN = Math.ceil(n / perRow);
      const nw = Math.min(300, Math.floor((W - 100 - (perRow - 1) * 60) / perRow)), nh = 160, gx = (W - perRow * nw) / (perRow + 1);
      const yMid = (A.top + A.bottom) / 2, ys = Array.from({ length: rowsN }, (_, r) => yMid + (r - (rowsN - 1) / 2) * 300);
      const pos = items.map((_, i) => ({ x: gx + (i % perRow) * (nw + gx) + nw / 2, y: ys[Math.floor(i / perRow)] }));
      const bt = Number.isFinite(row.breakAt) ? loc(row.breakAt, box) : 1e9, bi = row.breakIndex ?? Math.floor(n / 2), broke = t >= bt;
      for (let i = 0; i < n - 1; i++) {
        const lt = loc(items[i + 1].at, box), u = eFly(clamp((t - lt + 0.15) / 0.35)), a = pos[i], b = pos[i + 1];
        const dead = broke && (i === bi || i + 1 === bi);
        if (a.y === b.y) S.arrow(ctx, a.x + nw / 2 + 10, a.y, b.x - nw / 2 - 14, b.y, u, dead ? MID : OR);
        else S.arrow(ctx, a.x, a.y + nh / 2 + 12, b.x, b.y - nh / 2 - 16, u, dead ? MID : OR);
      }
      items.forEach((it, i) => {
        const lt = loc(it.at, box), sl = slap(t, lt), off = broke && i === bi, { x, y } = pos[i];
        ctx.save(); ctx.translate(x, y); ctx.rotate(((sl.r + (off ? -4 * clamp((t - bt) / 0.2) : 0)) * Math.PI) / 180); ctx.scale(sl.s, sl.s); ctx.globalAlpha = sl.o;
        ctx.shadowColor = `rgba(22,34,46,${0.24 - 0.08 * sl.lift})`; ctx.shadowBlur = 10 + 30 * sl.lift; ctx.shadowOffsetY = 6 + 28 * sl.lift;
        ctx.fillStyle = off ? '#C5CFD8' : '#fff'; ctx.beginPath(); ctx.roundRect(-nw / 2, -nh / 2, nw, nh, 24); ctx.fill(); ctx.shadowColor = 'transparent';
        let fs = 64; ctx.font = `800 ${fs}px Inter`; while (ctx.measureText(String(it.text)).width > nw - 36 && fs > 24) { fs -= 2; ctx.font = `800 ${fs}px Inter`; }
        ctx.fillStyle = off ? MID : INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(it.text), 0, it.sub ? -12 : 2);
        if (it.sub) { ctx.font = '500 34px Inter'; ctx.fillStyle = MID; ctx.fillText(String(it.sub), 0, 46); }
        ctx.textAlign = 'left';
        if (off) { const u = clamp((t - bt) / 0.15); ctx.strokeStyle = OR; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-nw / 2 + 20, -nh / 2 + 20); ctx.lineTo(-nw / 2 + 20 + (nw - 40) * u, -nh / 2 + 20 + (nh - 40) * u); ctx.stroke(); }
        ctx.restore();
      });
      if (broke) { const txt = String(row.breakText || 'Chain stops'), st = S.textSticker([txt.toUpperCase()], { font: '800 46px Inter', color: '#fff', fill: OR, o: 10, radius: 18 });
        put(ctx, st, W / 2, Math.min(...ys) - 190, slap(t, bt + 0.25, 0.2, 0.5), -5); }
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- headline
  // row: {text, sub?, at?}: heavy sans lines rising in, the accent highlighter swiping behind the last line on `at`.
  MG.scene('stkTitle', {
    preload: fonts,
    draw(ctx, t, row, box) {
      const { W, H } = frame(ctx, box, t, null), A = area(H), lt = loc(row.at, box, 0.4);
      const font = '800 132px Inter', lines = S.wrap(ctx, String(row.text), W - 140, font), lh = 140;
      let y = (A.top + A.bottom) / 2 - (lines.length * lh) / 2 + 80;
      lines.forEach((ln, i) => {
        const u = oC(clamp((t - (lt - 0.35) - i * 0.08) / 0.35)); if (u <= 0) return;
        ctx.save(); ctx.globalAlpha = u; ctx.font = font;
        if (i === lines.length - 1) S.marker(ctx, 70, y + i * lh - 92, ctx.measureText(ln).width, 104, eFly(clamp((t - lt - 0.05) / 0.35)));
        ctx.fillStyle = INK; ctx.fillText(ln, 70, y + i * lh + (1 - u) * 40); ctx.restore();
      });
      if (row.sub) { const u = oC(clamp((t - lt - 0.35) / 0.3)); ctx.globalAlpha = u; ctx.fillStyle = MID; ctx.font = '500 48px Inter'; ctx.fillText(String(row.sub), 72, y + lines.length * lh + 20); ctx.globalAlpha = 1; }
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- quote
  // row: {text (verbatim), label?, marks[{phrase, at}], at?}: a speech-bubble sticker with the speaker's words; each
  // marked phrase gets the accent highlighter as it is said.
  MG.scene('stkQuote', {
    preload: fonts,
    draw(ctx, t, row, box) {
      const { W, H } = frame(ctx, box, t, null), A = area(H), lt = loc(row.at, box, 0.1);
      const font = '700 46px Inter', size = 46, lh = 64, maxW = W - 250; ctx.font = font;
      const words = String(row.text).split(/\s+/), norm = (s) => s.toLowerCase().replace(/[^a-z0-9%$]/g, ''), sp = ctx.measureText(' ').width;
      const pos = []; let x = 0, line = 0;
      words.forEach((w) => { const ww = ctx.measureText(w).width; if (x > 0 && x + ww > maxW) { x = 0; line++; } pos.push({ x, line, w: ww }); x += ww + sp; });
      const lines = line + 1, bw = W - 150, bh = lines * lh + 90, cy = (A.top + A.bottom) / 2 - 20, sl = slap(t, lt);
      ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(((sl.r - 1) * Math.PI) / 180); ctx.scale(sl.s, sl.s); ctx.globalAlpha = sl.o;
      ctx.shadowColor = `rgba(22,34,46,${0.24 - 0.08 * sl.lift})`; ctx.shadowBlur = 10 + 30 * sl.lift; ctx.shadowOffsetY = 6 + 28 * sl.lift;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 36);
      ctx.moveTo(-bw / 2 + 90, bh / 2 - 2); ctx.lineTo(-bw / 2 + 70, bh / 2 + 56); ctx.lineTo(-bw / 2 + 160, bh / 2 - 2); ctx.fill(); ctx.shadowColor = 'transparent';
      const ox = -bw / 2 + 50, oy = -bh / 2 + 45 + size * 0.85;
      for (const m of row.marks || []) { const ph = String(m.phrase).split(/\s+/).map(norm), ml = loc(m.at, box);
        for (let i = 0; i + ph.length <= words.length; i++) if (ph.every((p, j) => norm(words[i + j]) === p)) {
          const u = eFly(clamp((t - ml) / 0.3)), span = pos.slice(i, i + ph.length), byLine = {};
          span.forEach((p) => { (byLine[p.line] ||= []).push(p); });
          const total = span.reduce((a, p) => a + p.w + sp, 0); let done2 = 0;
          for (const [li, ps] of Object.entries(byLine)) { const x0 = ps[0].x, x1 = ps[ps.length - 1].x + ps[ps.length - 1].w, segW = x1 - x0, part = clamp((u * total - done2) / segW); done2 += segW + sp;
            S.marker(ctx, ox + x0, oy + li * lh - size * 0.8, segW, size * 1.05, part); }
          break; } }
      ctx.font = font; ctx.fillStyle = INK;
      words.forEach((w, i) => { const a = clamp((t - lt - 0.1 - pos[i].line * 0.08) / 0.2); if (a <= 0) return; ctx.globalAlpha = sl.o * a; ctx.fillText(w, ox + pos[i].x, oy + pos[i].line * lh); });
      ctx.restore();
      const a = clamp((t - lt - 0.2) / 0.2);
      if (row.label && a > 0) tag(ctx, String(row.label), W / 2 - bw / 2 + 20, cy - bh / 2 - 66, { a, bg: OR, size: 30 });
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- stamp
  // row: {text, at}: a round accent badge sticker slapped on with a spin.
  MG.scene('stkStamp', {
    preload: fonts,
    draw(ctx, t, row, box) {
      const { W, H } = frame(ctx, box, t, null), A = area(H), lt = loc(row.at, box, 0.2), sl = slap(t, lt, 0.22, 0.6);
      const R = 220, cy = (A.top + A.bottom) / 2 - 20;
      ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(((sl.r * 2 - 8) * Math.PI) / 180); ctx.scale(sl.s, sl.s); ctx.globalAlpha = sl.o;
      ctx.shadowColor = `rgba(22,34,46,${0.26 - 0.08 * sl.lift})`; ctx.shadowBlur = 10 + 34 * sl.lift; ctx.shadowOffsetY = 6 + 34 * sl.lift;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R + 14, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.fillStyle = OR; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.setLineDash([16, 12]); ctx.beginPath(); ctx.arc(0, 0, R - 26, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      const lines = S.wrap(ctx, String(row.text).toUpperCase(), R * 1.5, '800 74px Inter'); ctx.font = '800 74px Inter';
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; lines.forEach((ln, i) => ctx.fillText(ln, 0, (i - (lines.length - 1) / 2) * 82)); ctx.textAlign = 'left';
      ctx.restore();
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- compare
  // row: {title?, items[{label, sub?, at}], vs?}: two to four sticker cards; VS badge between two.
  MG.scene('stkVs', {
    preload: fonts,
    draw(ctx, t, row, box) {
      const { W, H } = frame(ctx, box, t, null), A = area(H), items = row.items || [], n = items.length;
      const gap = n === 2 ? 110 : 30, cw = (W - 100 - (n - 1) * gap) / n, ch = 460, cy = (A.top + A.bottom) / 2;
      items.forEach((it, i) => {
        const lt = loc(it.at, box), sl = slap(t, lt), x = 50 + i * (cw + gap) + cw / 2;
        ctx.save(); ctx.translate(x, cy); ctx.rotate(((sl.r + (i % 2 ? 2 : -2)) * Math.PI) / 180); ctx.scale(sl.s, sl.s); ctx.globalAlpha = sl.o;
        ctx.shadowColor = `rgba(22,34,46,${0.24 - 0.08 * sl.lift})`; ctx.shadowBlur = 10 + 30 * sl.lift; ctx.shadowOffsetY = 6 + 28 * sl.lift;
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 30); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.fillStyle = i === 0 ? OR : INK; ctx.fillRect(-cw / 2 + 30, -ch / 2 + 34, 44, 8);
        let fs = 72; ctx.font = `800 ${fs}px Inter`; while (ctx.measureText(String(it.label)).width > cw - 60 && fs > 26) { fs -= 2; ctx.font = `800 ${fs}px Inter`; }
        ctx.fillStyle = INK; ctx.textBaseline = 'alphabetic'; ctx.fillText(String(it.label), -cw / 2 + 30, -ch / 2 + 140);
        if (it.sub) { ctx.fillStyle = MID; S.wrap(ctx, String(it.sub), cw - 60, '500 46px Inter').slice(0, 3).forEach((ln, k) => ctx.fillText(ln, -cw / 2 + 30, -ch / 2 + 230 + k * 58)); }
        ctx.restore();
      });
      if (n === 2 && row.vs !== false && items.every((it) => t >= loc(it.at, box))) {
        const u = oB(clamp((t - Math.max(...items.map((it) => loc(it.at, box)))) / 0.3)); ctx.save(); ctx.translate(W / 2, cy); ctx.scale(u, u);
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '800 38px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('VS', 0, 2); ctx.restore(); ctx.textAlign = 'left';
      }
      done(ctx, row, t);
    },
  });

  // ---------------------------------------------------------------- cta
  // row: {keyword, label?, at}: the keyword as a big sticker, a COMMENT tag, an accent arrow pointing at it.
  MG.scene('stkCta', {
    preload: fonts,
    draw(ctx, t, row, box) {
      const { W, H } = frame(ctx, box, t, null), A = area(H), lt = loc(row.at, box, 0.3), cy = (A.top + A.bottom) / 2;
      const st = S.textSticker([String(row.keyword).toUpperCase()], { font: '900 190px Nunito', color: OR, o: 14, radius: 30, padX: 50, padY: 30 });
      put(ctx, st, W / 2, cy, slap(t, lt, 0.22, 0.5), -3);
      const a = clamp((t - lt - 0.25) / 0.2);
      if (a > 0) { ctx.font = '700 40px Inter'; const label = String(row.label || 'Comment'), w = ctx.measureText(label).width + 44; tag(ctx, label, W / 2 - w / 2, cy - st.h / 2 - 90, { a, size: 40 });
        const bob = Math.sin((t - lt) * 2 * Math.PI * 1.4) * 14, ax = W / 2 - st.w / 2 + 150 + bob, ay = cy + st.h / 2 + 40 + bob;   // points up-left at the sticker's lower edge
        ctx.globalAlpha = a; ctx.strokeStyle = OR; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ax + 130, ay + 130); ctx.lineTo(ax, ay); ctx.stroke();
        ctx.fillStyle = OR; ctx.beginPath(); ctx.moveTo(ax - 10, ay - 10); ctx.lineTo(ax + 62, ay - 8); ctx.lineTo(ax - 8, ay + 62); ctx.fill(); ctx.globalAlpha = 1; }
      done(ctx, row, t);
    },
  });
})();
