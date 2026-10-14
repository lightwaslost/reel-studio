// cel-boil content blocks (pipeline/lib/blocks.mjs) — what the speaker names, drawn as boiling hand-made cel art:
// the real logo on a hand-inked card, the real map traced in boiling ink with the named countries hand-coloured,
// the real photo posterised under a boiling frame, hand-written lists, inked chains, speech bubbles, stamps.
// Built on CEL (engine/00-celcore.js, lifted from mg-styles-15 demos/05-cel-boil @49052d80, MIT).
// Cel timing: drawings on 2s (12/s) around a key, on 3s (8/s) in holds; every drawing re-rolls the line boil.
// Panels span their chapter: t = seconds since the chapter started; row times are absolute (local = at − box.start).
(() => {
  const C = window.CEL, P = C.PAL;
  const preload = async (MG) => {
    await C.loadPaper(MG);
    await document.fonts.load('700 120px "Caveat"', 'ABCabc0123456789%$.&!?');
    return {};
  };
  function exposure(t, key) {
    const h = key + 1.4;
    if (t < h) { const id = C.drawingAt(t, 12); return { id, tq: id / 12, hold: false }; }
    const id0 = C.drawingAt(h, 12), k = Math.floor((t - h) * 8 + 1e-6);
    return { id: id0 + 1 + k, tq: h + k / 8, hold: true };
  }
  // drawing clock for panels with several keys: on 2s for the first 1.4 s after ANY key, else on 3s
  function exposureMulti(t, keys) {
    const recent = keys.filter((k) => k <= t + 1e-6).pop();
    return exposure(t, recent ?? (keys[0] ?? 0));
  }
  const local = (at, box, d = 0.3) => (Number.isFinite(at) ? at - box.start : d);
  const clear = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); };
  const scaleTo = (c, box) => { const s = c.canvas.width / box.w; c.setTransform(s, 0, 0, s, 0, 0); return s; };
  const geo = (box) => { const full = box.h > 1400; return { full, cx: box.w / 2, top: full ? 150 : 70, bottom: full ? 1480 : 1040 }; };
  const POP = [0.0, 1.22, 0.94, 1.04, 1.0];
  const pop = (dk) => (dk < 0 ? 0 : POP[Math.min(POP.length - 1, dk)]);
  const dkOf = (ex, key) => Math.floor((ex.tq - key) * 12 + 1e-6);
  // left-aligned lettering (C.letter centres on its run width)
  const letterL = (c, str, x, y, o) => C.letter(c, str, x + C.textWidth(str, o.size ?? 120) / 2, y, o);
  const rectPts = (x, y, w, h, rot = 0) => {
    const cx = x + w / 2, cy = y + h / 2, cs = Math.cos(rot), sn = Math.sin(rot);
    return [[x, y, 1], [x + w, y, 1], [x + w, y + h, 1], [x, y + h, 1]].map(([px, py, k]) => [cx + (px - cx) * cs - (py - cy) * sn, cy + (px - cx) * sn + (py - cy) * cs, k]);
  };
  const dense = (pts) => C.resample(C.spline(pts, true, 4), 4, true);
  // hand-inked card: off-register fill + boiling ink loop
  function card(c, x, y, w, h, seed, o = {}) {
    const d = dense(rectPts(x, y, w, h, o.rot ?? 0));
    C.fillShape(c, d, o.fill ?? P.hi, { seed, amp: 2, dx: C.REG.dx, dy: C.REG.dy });
    C.inkLoop(c, d, { seed: seed + 3, w: o.w ?? 7, amp: 2.2, splits: 2, heavy: 0.3 });
  }
  // an ink arrow from a to b, drawn on (u 0..1)
  function arrow(c, a, b, seed, u = 1, color = P.ink) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.abs(b[0] - a[0]) * 0.12;
    const pts = C.spline([a, [mx, my], b], false, 4), part = C.prefix(pts, C.clamp(u));
    if (part.length > 1) C.inkStroke(c, part, { seed, w: 6, amp: 1.6, dense: true, t0: 8, t1: 10, color });
    if (u >= 1) { const n = pts.length, p = pts[n - 1], q = pts[Math.max(0, n - 4)], ang = Math.atan2(p[1] - q[1], p[0] - q[0]);
      for (const s of [-1, 1]) C.inkStroke(c, [p, [p[0] - Math.cos(ang + s * 0.5) * 24, p[1] - Math.sin(ang + s * 0.5) * 24]], { seed: seed + s + 5, w: 6, amp: 1.2, t0: 4, t1: 8, color }); }
  }
  function title(c, G, str, v, y) { if (!str) return; C.letter(c, String(str), G.cx, y ?? G.top + 70, { size: G.full ? 100 : 84, ink: P.ink, fill: P.yel, v, rot: -0.02 }); }

  // ---------------------------------------------------------------- logos
  // row: {title?, items[{name, label?, src, at}]}. Real logos on hand-inked cards; each pops in with a cel puff.
  MG.scene('celLogos', {
    preload,
    async prepare(el, row) {
      const box = el._mg.box, G = geo(box), items = row.items || [], n = items.length;
      const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
      const top = G.top + (row.title ? 150 : 40), bottom = G.bottom - 20, gap = 46;
      const cw = n === 1 ? 640 : Math.floor((960 - (cols - 1) * gap) / cols);
      const ch = Math.min(Math.floor((bottom - top - (rows - 1) * gap) / rows), n === 1 ? 460 : 360);
      const y0 = top + Math.floor((bottom - top - (rows * ch + (rows - 1) * gap)) / 2), x00 = (1080 - (cols * cw + (cols - 1) * gap)) / 2;
      const cells = await Promise.all(items.map(async (it, i) => {
        const inLast = n - (rows - 1) * cols, lastRow = Math.floor(i / cols) === rows - 1;
        const shift = lastRow && inLast < cols ? ((cols - inLast) * (cw + gap)) / 2 : 0;
        const img = it.src ? await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = it.src; }) : null;
        return { it, img, x: x00 + (i % cols) * (cw + gap) + shift, y: y0 + Math.floor(i / cols) * (ch + gap), rot: (C.hs(i, 71) - 0.5) * 0.07 };
      }));
      return { cells, cw, ch };
    },
    draw(c, t, row, box, _s, st) {
      const keys = st.cells.map((q) => local(q.it.at, box)), ex = exposureMulti(t, keys), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box);
      if (row.title) title(c, G, row.title, v);
      st.cells.forEach((q, i) => {
        const dk = dkOf(ex, keys[i]); if (dk < 0) return;
        const cx = q.x + st.cw / 2, cy = q.y + st.ch / 2;
        if (dk === 0) { C.puff(c, cx, cy, Math.min(st.cw, st.ch) * 0.4, 40 + i * 9 + v, { w: 6 }); return; }
        const s = pop(dk);
        c.save(); c.translate(cx, cy); c.scale(s, s); c.translate(-cx, -cy);
        card(c, q.x, q.y, st.cw, st.ch, 100 + i * 13 + v * 3, { rot: q.rot });
        const nameH = st.ch > 260 ? 80 : 64, pad = 30, iw = st.cw - pad * 2, ih = st.ch - pad - nameH - 10;
        if (q.img) {
          const k = Math.min(iw / q.img.naturalWidth, ih / q.img.naturalHeight), dw = q.img.naturalWidth * k, dh = q.img.naturalHeight * k;
          c.save(); c.translate(cx, q.y + pad + ih / 2); c.rotate(q.rot); c.globalCompositeOperation = 'multiply';
          c.drawImage(q.img, -dw / 2, -dh / 2, dw, dh); c.restore();
        } else C.letter(c, String(q.it.name).slice(0, 2).toUpperCase(), cx, q.y + pad + ih * 0.7, { size: Math.min(160, ih), fill: P.red, v, rot: q.rot });
        const nm = String(q.it.label || q.it.name), sz = Math.min(nameH * 0.85, (st.cw - 30) / Math.max(4, nm.length) * 1.9);
        C.letter(c, nm, cx, q.y + st.ch - 22, { size: Math.round(sz), ink: P.ink, v, rot: q.rot });
        c.restore();
        if (dk >= 1 && dk < 6) C.twinkle(c, q.x + st.cw - 10, q.y + 6, 22 - dk * 2, 300 + i + ex.id);
      });
    },
  });

  // ---------------------------------------------------------------- map
  // row: {title?, countries[{name, at, label?}]} + <template> with the pipeline's projected SVG map.
  // Coastlines traced in boiling ink (4 cached drawings), pencil sea; named countries hand-coloured as they're said.
  const parseD = (d) => { const rings = []; let cur = null;
    for (const m of d.matchAll(/([MLZ])([^MLZ]*)/g)) {
      if (m[1] === 'Z') { if (cur && cur.length > 2) rings.push(cur); cur = null; continue; }
      const nums = m[2].split(/[ ,]+/).filter(Boolean).map(Number);
      if (m[1] === 'M') { if (cur && cur.length > 2) rings.push(cur); cur = []; }
      for (let i = 0; i + 1 < nums.length; i += 2) cur && cur.push([nums[i], nums[i + 1]]);
    }
    if (cur && cur.length > 2) rings.push(cur);
    return rings; };
  const perim = (r) => { let s = 0; for (let i = 1; i < r.length; i++) s += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); return s; };
  MG.scene('celMap', {
    preload,
    async prepare(el) {
      const box = el._mg.box, holder = document.createElement('div'); holder.innerHTML = el.nextElementSibling.innerHTML;
      const top = +el.dataset.mapTop || 0, sh = (r) => r.map(([x, y]) => [x, y + top]);
      const base = [...holder.querySelectorAll('.map-base path')].flatMap((p) => parseD(p.getAttribute('d'))).map(sh).filter((r) => perim(r) > 18);
      const hits = [...holder.querySelectorAll('.map-hit')].map((p) => ({ rings: parseD(p.getAttribute('d')).map(sh).filter((r) => perim(r) > 10), at: +p.dataset.in }));
      const labels = [...holder.querySelectorAll('.map-label')].map((l) => ({ x: parseFloat(l.style.left), y: parseFloat(l.style.top) + top, text: l.textContent, at: +l.dataset.in }));
      const mh = +holder.querySelector('svg').getAttribute('height');
      return { base, hits, labels, y0: top, y1: top + mh, cache: new Map() };
    },
    draw(c, t, row, box, _s, st) {
      const keys = st.hits.map((h) => local(h.at, box)), ex = exposureMulti(t, keys), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box);
      // the land + coast drawing for boil variant v (4 drawings, cached: the base is a pure function of v)
      if (!st.cache.has(v)) {
        const off = document.createElement('canvas'); off.width = c.canvas.width; off.height = c.canvas.height;
        const o = off.getContext('2d'); scaleTo(o, box);
        for (let y = st.y0 + 20; y < st.y1 - 10; y += 34) C.inkStroke(o, [[40, y + 6 * C.hs(y, v)], [540, y - 4], [1040, y + 6 * C.hs(y, v, 2)]], { seed: 900 + y + v, w: 2, amp: 1.2, color: 'rgba(91,140,200,0.45)', heavy: 0 });
        for (const [i, r] of st.base.entries()) {
          const d = C.resample(r, 4, true); if (d.length < 4) continue;
          C.fillShape(o, d, '#efdcb4', { seed: 10 + i + v, amp: 1.2 });
          C.inkLoop(o, d, { seed: 500 + i * 3 + v * 7, w: 2.6, amp: 1.3, t0: 4, t1: 6, heavy: 0.2, scale: 40 });
        }
        st.cache.set(v, off);
      }
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(st.cache.get(v), 0, 0); c.restore();
      // named countries: yellow on the key drawing, then tomato, hand-coloured off-register + heavier ink + hatch
      st.hits.forEach((h, k) => {
        const dk = dkOf(ex, keys[k]); if (dk < 0) return;
        const col = dk < 2 ? P.yel : k % 2 ? P.yel : P.red;
        for (const [j, r] of h.rings.entries()) {
          const d = C.resample(r, 4, true); if (d.length < 4) continue;
          C.fillShape(c, d, col, { seed: 60 + k * 9 + j + v, amp: 1.5, dx: C.REG.dx, dy: C.REG.dy });
          C.inkLoop(c, d, { seed: 70 + k * 9 + j + v * 5, w: 4.5, amp: 1.5, t0: 4, t1: 6, heavy: 0.3, scale: 40 });
        }
        if (dk < 4) { const r0 = h.rings[0], cx = r0.reduce((a, p) => a + p[0], 0) / r0.length, cy = r0.reduce((a, p) => a + p[1], 0) / r0.length; C.twinkle(c, cx, cy - 20, 30 - dk * 5, 80 + k + ex.id); }
      });
      // labels: hand-lettered on little cream tags, placed in speaking order away from earlier tags
      const placed = [];
      for (const l of [...st.labels].sort((a, b) => a.at - b.at)) {
        const dk = dkOf(ex, local(l.at, box)); if (dk < 0) continue;
        const sz = 58, w = C.textWidth(l.text, sz) + 40, h = 74;
        let best = null, bc = 1e12;
        for (let y = st.y0 + 10; y <= st.y1 - h - 10; y += 12) for (let x = 20; x <= 1060 - w; x += 12) {
          if (placed.some((q) => x < q.x + q.w + 8 && q.x < x + w + 8 && y < q.y + q.h + 8 && q.y < y + h + 8)) continue;
          const dx = x + w / 2 - l.x, dy = y + h - l.y, cost = dx * dx + dy * dy * 1.3 + (dy > 0 ? 3000 : 0);
          if (cost < bc) { bc = cost; best = { x, y }; }
        }
        if (!best) continue;
        placed.push({ ...best, w, h });
        const tx = best.x + w / 2, ty = best.y + (best.y < l.y ? h : 0);
        C.inkStroke(c, [[tx, ty], [l.x, l.y]], { seed: 40 + placed.length, w: 3, amp: 1, t0: 4, t1: 6, color: P.pencil });
        const s = pop(dk);
        c.save(); c.translate(tx, best.y + h / 2); c.scale(s, s); c.translate(-tx, -(best.y + h / 2));
        card(c, best.x, best.y, w, h, 200 + placed.length * 7 + v, { w: 5, rot: (C.hs(placed.length, 3) - 0.5) * 0.08 });
        C.letter(c, l.text, tx, best.y + h - 18, { size: sz, ink: P.ink, v });
        c.restore();
      }
      if (row.title) title(c, G, row.title, v, st.y0 - 30 > 80 ? st.y0 - 30 : G.top + 40);
    },
  });

  // ---------------------------------------------------------------- photo
  // row: {src, label?, at}. The real photo posterised to 4 tones per channel, multiplied onto the paper so the tooth
  // shows through, under a boiling ink frame with two strips of tape; the label is hand-written on a tag.
  MG.scene('celPhoto', {
    preload,
    async prepare(el, row) {
      const box = el._mg.box, G = geo(box), w = 920, h = Math.min(G.full ? 1080 : 760, G.bottom - G.top - 140);
      const img = row.src ? await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = row.src; }) : null;
      if (!img) return { w, h, pic: null };
      const off = document.createElement('canvas'); off.width = w; off.height = h; const o = off.getContext('2d');
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), dw = img.naturalWidth * k, dh = img.naturalHeight * k;
      o.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      const id = o.getImageData(0, 0, w, h), d = id.data, q = (x) => Math.round(Math.round(x / 255 * 3) / 3 * 255);
      for (let i = 0; i < d.length; i += 4) { d[i] = q(d[i]) * 0.85 + 244 * 0.15; d[i + 1] = q(d[i + 1]) * 0.85 + 233 * 0.15; d[i + 2] = q(d[i + 2]) * 0.85 + 208 * 0.15; }
      o.putImageData(id, 0, 0);
      return { w, h, pic: off };
    },
    draw(c, t, row, box, _s, st) {
      const key = local(row.at, box, 0.15), ex = exposure(t, key), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box), dk = dkOf(ex, key); if (dk < 0 || !st.pic) return;
      const x = (1080 - st.w) / 2, y = G.top + 30, rot = -0.015, s = dk === 0 ? 1 : pop(dk);
      c.save(); c.translate(540, y + st.h / 2); c.rotate(rot); if (dk === 0) c.scale(1.25, 0.6); else c.scale(s, s); c.translate(-540, -(y + st.h / 2));
      c.globalCompositeOperation = 'multiply'; c.drawImage(st.pic, x, y); c.globalCompositeOperation = 'source-over';
      const sd = 300 + v * 11;
      C.edge(c, [x, y], [x + st.w, y], sd + 1, { w: 10 }); C.edge(c, [x + st.w, y], [x + st.w, y + st.h], sd + 2, { w: 12 });
      C.edge(c, [x + st.w, y + st.h], [x, y + st.h], sd + 3, { w: 12 }); C.edge(c, [x, y + st.h], [x, y], sd + 4, { w: 10 });
      for (const [tx, ty, a] of [[x + 40, y - 10, -0.5], [x + st.w - 40, y - 10, 0.5]]) {
        const tp = dense(rectPts(tx - 70, ty - 22, 140, 44, a));
        C.fillShape(c, tp, 'rgba(255,214,90,0.75)', { seed: 400 + tx + v, amp: 1.5 });
      }
      c.restore();
      if (row.label && dk >= 3) { const sz = G.full ? 84 : 70, w = C.textWidth(row.label, sz) + 60, lx = 540 - w / 2, ly = y + st.h + 30;
        card(c, lx, ly, w, sz + 30, 500 + v, { fill: P.yel, rot: 0.02, w: 6 }); C.letter(c, row.label, 540, ly + sz + 4, { size: sz, ink: P.ink, v, rot: 0.02 }); }
    },
  });

  // ---------------------------------------------------------------- list
  // row: {title?, items[{text, at}]}. Hand-written lines; each gets an inked box and a red tick drawn on.
  MG.scene('celList', {
    preload,
    draw(c, t, row, box) {
      const items = row.items || [], keys = items.map((it) => local(it.at, box)), ex = exposureMulti(t, keys), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box), sz = items.length > 5 ? 64 : 76, lh = sz * 1.45;
      if (row.title) title(c, G, row.title, v);
      const y0 = (row.title ? G.top + 190 : G.top + 80) + Math.max(0, (G.bottom - G.top - 260 - items.length * lh) / 2);
      items.forEach((it, i) => {
        const dk = dkOf(ex, keys[i]); if (dk < 0) return;
        const y = y0 + i * lh, bx = 110;
        card(c, bx, y - sz * 0.75, sz * 0.8, sz * 0.8, 600 + i * 7 + v, { fill: P.hi, w: 5 });
        const lines = C.wrapText(it.text, 760, sz);
        lines.slice(0, 1).forEach((ln) => letterL(c, ln + (lines.length > 1 ? '…' : ''), bx + sz * 1.2, y, { size: sz, ink: P.ink, v, rot: (C.hs(i, 9) - 0.5) * 0.03 }));
        const u = C.clamp((dk - 2) / 3);
        if (u > 0) C.inkStroke(c, C.prefix(C.spline([[bx + 6, y - sz * 0.35], [bx + sz * 0.3, y - 4], [bx + sz * 0.95, y - sz * 1.05]], false, 4), u), { seed: 700 + i + v, w: 10, amp: 1.4, dense: true, color: P.red, t0: 6, t1: 14 });
      });
    },
  });

  // ---------------------------------------------------------------- chain
  // row: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?}. Inked boxes linked by drawn arrows;
  // breakAt: the box is struck with a burst, goes grey and cracked, and the chain's arrows turn red.
  MG.scene('celChain', {
    preload,
    draw(c, t, row, box) {
      const items = row.items || [], n = items.length, keys = items.map((it) => local(it.at, box));
      const kb = Number.isFinite(row.breakAt) ? local(row.breakAt, box) : null, ex = exposureMulti(t, kb !== null ? [...keys, kb] : keys), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box), bi = row.breakIndex ?? Math.floor(n / 2), broke = kb !== null && ex.tq >= kb;
      if (row.title) title(c, G, row.title, v);
      // full frames have the height: more than 3 items go on two rows so each card is big enough to read
      const perRow = n > 6 || (G.full && n > 3) ? Math.ceil(n / 2) : n, gap = perRow > 4 ? 34 : 60, bw = Math.min(260, (1000 - (perRow - 1) * gap) / perRow), bh = Math.max(110, bw * 0.7);
      const rowsN = Math.ceil(n / perRow), y00 = (G.top + G.bottom) / 2 - (rowsN * (bh + 110)) / 2 + 40;
      const pos = items.map((_, i) => { const r = Math.floor(i / perRow), inRow = Math.min(perRow, n - r * perRow), x0 = (1080 - (inRow * bw + (inRow - 1) * gap)) / 2; return { x: x0 + (i % perRow) * (bw + gap), y: y00 + r * (bh + 110) }; });
      let shake = 0;
      if (broke) { const db = dkOf(ex, kb); shake = db < 4 ? [14, -10, 6, -3][db] : 0; }
      c.translate(shake, 0);
      items.forEach((it, i) => {
        const dk = dkOf(ex, keys[i]); if (dk < 0) return;
        if (i > 0 && dkOf(ex, keys[i - 1]) >= 0) {
          const a = pos[i - 1], b = pos[i], same = a.y === b.y;
          const from = same ? [a.x + bw + 6, a.y + bh / 2] : [a.x + bw / 2, a.y + bh + 6], to = same ? [b.x - 8, b.y + bh / 2] : [b.x + bw / 2, b.y - 8];
          arrow(c, from, to, 800 + i + v, C.clamp(dk / 3), broke ? P.red : P.ink);
        }
        const p = pos[i], dead = broke && i === bi, s = pop(dk);
        c.save(); c.translate(p.x + bw / 2, p.y + bh / 2); c.scale(s, s); c.translate(-(p.x + bw / 2), -(p.y + bh / 2));
        card(c, p.x, p.y, bw, bh, 900 + i * 11 + v, { fill: dead ? '#b9ab95' : i % 2 ? P.yel : P.hi, rot: (C.hs(i, 4) - 0.5) * 0.06 });
        C.letter(c, String(it.text), p.x + bw / 2, p.y + bh * 0.66, { size: Math.min(110, bw * 0.55), ink: dead ? '#6b5d50' : P.ink, v });
        if (dead) { C.inkStroke(c, [[p.x + 14, p.y + 12], [p.x + bw * 0.45, p.y + bh * 0.55, 1], [p.x + bw * 0.3, p.y + bh * 0.62, 1], [p.x + bw - 10, p.y + bh - 10]], { seed: 990 + v, w: 9, amp: 2, color: P.red }); }
        c.restore();
        if (it.sub) C.letter(c, String(it.sub), p.x + bw / 2, p.y + bh + 60, { size: 46, ink: P.ink, v });
      });
      if (broke) {
        const db = dkOf(ex, kb), p = pos[bi];
        if (db < 3) C.starburst(c, p.x + bw / 2, p.y + bh / 2, [120, 220, 180][db], 1200 + db, db * 0.4);
        if (db < 6) C.speedLines(c, p.x + bw / 2, p.y + bh / 2, 140, 420, 16, 1300 + db, 7);
        if (db >= 3 && row.breakText !== false) C.letter(c, String(row.breakText || 'Chain stops!'), 540, pos[0].y - 70, { size: G.full ? 120 : 96, ink: P.ink, fill: P.red, v, scale: pop(db - 2), rot: -0.04 });
      }
    },
  });

  // ---------------------------------------------------------------- quote
  // row: {text (verbatim), label?, marks[{phrase, at}], at}. A hand-drawn speech bubble; words appear as they are said
  // (4.6 words/s from `at`, his speaking pace), each marked phrase gets a red underline drawn on when it is said.
  MG.scene('celQuote', {
    preload,
    draw(c, t, row, box) {
      const key = local(row.at, box, 0.1), marks = (row.marks || []).map((m) => ({ ...m, k: local(m.at, box) }));
      const ex = exposureMulti(t, [key, ...marks.map((m) => m.k)]), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box), dk = dkOf(ex, key); if (dk < 0) return;
      const sz = G.full ? 78 : 66, lh = sz * 1.18, words = String(row.text).split(/\s+/);
      const lines = []; let cur = [];
      words.forEach((w, i) => { const tryW = C.textWidth([...cur.map((k) => words[k]), w].join(' '), sz); if (cur.length && tryW > 820) { lines.push(cur); cur = []; } cur.push(i); });
      if (cur.length) lines.push(cur);
      // the bubble grows a line at a time as the words are said (never a big empty bubble)
      const shownNow = Math.floor(Math.max(0, ex.tq - key) * 4.6) + 1;
      const shownLines = Math.max(1, lines.findIndex((ln) => ln[0] >= shownNow) < 0 ? lines.length : lines.findIndex((ln) => ln[0] >= shownNow));
      const bh = shownLines * lh + 90, bx = 70, by = G.top + (row.label ? 150 : 40), bw = 940;
      const s = pop(dk) || 1;
      c.save(); c.translate(540, by + bh / 2); c.scale(s, s); c.translate(-540, -(by + bh / 2));
      const bub = [[bx + 30, by, 0], [bx + bw - 30, by], [bx + bw, by + 30], [bx + bw, by + bh - 30], [bx + bw - 30, by + bh], [bx + 260, by + bh], [bx + 170, by + bh + 90, 1], [bx + 180, by + bh, 1], [bx + 30, by + bh], [bx, by + bh - 30], [bx, by + 30]];
      const d = C.resample(C.spline(bub, true, 4), 4, true);
      C.fillShape(c, d, P.hi, { seed: 1500 + v, amp: 2, dx: C.REG.dx, dy: C.REG.dy }); C.inkLoop(c, d, { seed: 1510 + v, w: 8, amp: 2, splits: 2 });
      c.restore();
      if (row.label) C.letter(c, row.label, 320, by - 50, { size: 64, ink: P.ink, fill: P.yel, v, rot: -0.03 });
      const shown = Math.floor(Math.max(0, ex.tq - key) * 4.6) + 1, norm = (x) => x.toLowerCase().replace(/[^a-z0-9%$]/g, '');
      const pos = [];
      lines.forEach((ln, li) => { let x = bx + 50;
        ln.forEach((i) => { const w = C.textWidth(words[i], sz), sp = C.textWidth(' ', sz); pos[i] = { x, y: by + 50 + sz * 0.8 + li * lh, w }; x += w + sp; }); });
      words.forEach((w, i) => { if (i < shown) letterL(c, w, pos[i].x, pos[i].y, { size: sz, ink: P.ink, v }); });
      for (const m of marks) {
        const ph = String(m.phrase).split(/\s+/).map(norm); let start = -1;
        for (let i = 0; i + ph.length <= words.length; i++) if (ph.every((p, j) => norm(words[i + j]) === p)) { start = i; break; }
        if (start < 0 || start + ph.length > shown) continue;
        const u = C.clamp((ex.tq - m.k) * 12 / 4); if (u <= 0) continue;
        // underline each line the phrase covers
        const byLine = new Map(); for (let j = start; j < start + ph.length; j++) { const p = pos[j]; const L = byLine.get(p.y) || { x0: p.x, x1: p.x + p.w, y: p.y }; L.x1 = p.x + p.w; byLine.set(p.y, L); }
        [...byLine.values()].forEach((L, k) => C.inkStroke(c, C.prefix(C.spline([[L.x0 - 4, L.y + 14], [(L.x0 + L.x1) / 2, L.y + 8], [L.x1 + 6, L.y + 16]], false, 4), u), { seed: 1600 + k + v, w: 9, amp: 1.4, dense: true, color: P.red, t0: 6, t1: 20 }));
      }
    },
  });

  // ---------------------------------------------------------------- stamp
  // row: {text, at}. A red rubber stamp slams in (smear drawing, overshoot), ink puffs out, speed lines.
  MG.scene('celStamp', {
    preload,
    draw(c, t, row, box) {
      const key = local(row.at, box, 0.2), ex = exposure(t, key), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box), dk = dkOf(ex, key); if (dk < 0) return;
      const cy = (G.top + G.bottom) / 2, lines = C.wrapText(String(row.text).toUpperCase(), 760, 150), sz = 150;
      const w = Math.max(...lines.map((l) => C.textWidth(l, sz))) + 120, h = lines.length * sz * 0.95 + 90;
      if (dk < 3) C.speedLines(c, 540, cy, w * 0.55, w * 1.1, 20, 1700 + dk, 8);
      const s = dk === 0 ? 1.6 : [1, 0.9, 1.05, 1][Math.min(3, dk - 1)];
      c.save(); c.translate(540, cy); c.rotate(-0.07); c.scale(s, s); c.translate(-540, -cy);
      for (const [k, m] of [[0, 0], [1, 18]]) C.inkLoop(c, dense(rectPts(540 - w / 2 + m, cy - h / 2 + m, w - 2 * m, h - 2 * m)), { seed: 1750 + k + v, w: k ? 6 : 12, amp: 2.4, color: P.red, splits: 2 });
      lines.forEach((ln, i) => C.letter(c, ln, 540, cy - h / 2 + 45 + sz * 0.82 + i * sz * 0.95, { size: sz, ink: P.red, v }));
      c.restore();
      if (dk >= 1 && dk < 7) for (const [px, py, j] of [[540 - w / 2, cy + h / 2, 0], [540 + w / 2, cy - h / 2, 1], [540 + w / 2, cy + h / 2, 2]]) C.puff(c, px, py, 30 + dk * 9, 1800 + j * 7 + dk, { w: 5 });
    },
  });

  // ---------------------------------------------------------------- compare
  // row: {title?, items[{label, sub?, at}], vs?}. Two to four inked cards side by side; "vs" or "&" hand-lettered.
  MG.scene('celCompare', {
    preload,
    draw(c, t, row, box) {
      const items = row.items || [], keys = items.map((it) => local(it.at, box)), ex = exposureMulti(t, keys), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box), n = items.length, gap = n === 2 ? 110 : 40, cw = (980 - (n - 1) * gap) / n, ch = Math.min(520, G.bottom - G.top - 220), y = (G.top + G.bottom) / 2 - ch / 2 + 40;
      if (row.title) title(c, G, row.title, v);
      items.forEach((it, i) => {
        const dk = dkOf(ex, keys[i]); if (dk < 0) return;
        const x = 50 + i * (cw + gap), s = pop(dk);
        if (dk === 0) { C.puff(c, x + cw / 2, y + ch / 2, cw * 0.35, 1900 + i, { w: 6 }); return; }
        c.save(); c.translate(x + cw / 2, y + ch / 2); c.scale(s, s); c.translate(-(x + cw / 2), -(y + ch / 2));
        card(c, x, y, cw, ch, 1950 + i * 9 + v, { fill: i % 2 ? P.yel : P.hi, rot: (i % 2 ? 1 : -1) * 0.03 });
        const lsz = Math.min(110, (cw - 40) / Math.max(4, String(it.label).length) * 1.9);
        C.letter(c, String(it.label), x + cw / 2, y + ch * 0.38, { size: Math.round(lsz), ink: P.ink, v });
        if (it.sub) C.wrapText(String(it.sub), cw - 50, 58).slice(0, 3).forEach((ln, k) => C.letter(c, ln, x + cw / 2, y + ch * 0.62 + k * 62, { size: 58, ink: P.red, v }));
        c.restore();
      });
      if (n === 2 && row.vs !== false && keys.every((k) => ex.tq >= k)) C.letter(c, 'vs', 540, y + ch / 2 + 30, { size: 110, ink: P.ink, fill: P.red, v, rot: -0.1 });
    },
  });

  // ---------------------------------------------------------------- CTA
  // row: {keyword, label?, at}. The comment keyword lands big out of a starburst, "Comment" above with an arrow, twinkles.
  MG.scene('celCta', {
    preload,
    draw(c, t, row, box) {
      const key = local(row.at, box, 0.3), ex = exposure(t, key), v = C.bv(ex.id, ex.hold);
      clear(c); C.paper(c, c.canvas.width, c.canvas.height, v); scaleTo(c, box);
      const G = geo(box), dk = dkOf(ex, key), cy = G.full ? 760 : 560;
      if (dk < 0) return;
      if (dk >= 1) C.starburst(c, 540, cy - 40, (G.full ? 400 : 320) * (dk < 4 ? [0, 0.6, 1.1, 1][dk] : 1), 2100 + v * 5, v * 0.3);
      if (dk >= 2) C.letter(c, String(row.keyword), 540, cy + 40, { size: G.full ? 230 : 190, fill: P.hi, outlineW: 14, v, scale: dk === 2 ? 1.25 : 1, rot: -0.03 });
      if (dk >= 4) { C.letter(c, String(row.label || 'Comment'), 540, cy - (G.full ? 470 : 380), { size: 100, ink: P.ink, fill: P.yel, v, rot: 0.02 });
        arrow(c, [760, cy - (G.full ? 470 : 380)], [880, cy - (G.full ? 400 : 320)], 2200 + v, C.clamp((dk - 4) / 3)); }
      if (dk >= 3) for (let j = 0; j < 5; j++) { const a = j * 1.25 + ex.id * 0.2; C.twinkle(c, 540 + Math.cos(a) * 420, cy + Math.sin(a) * 260, 22 + 8 * ((ex.id + j) % 2), 2300 + ex.id + j, { rot: ex.id * 0.3 }); }
    },
  });
})();
