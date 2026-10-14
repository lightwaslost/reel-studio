// pixel-quest scenes — the canonical content blocks (pipeline/lib/blocks.mjs) drawn as 8-bit pixel art.
// The words decide WHAT is shown (the real logo, the real map, the real photo, the number said); this file only
// decides how it looks: 180-px-wide grid, the film's 32-colour palette, Bayer dither, stepped motion, RPG windows
// and ribbons, CRT pass. Built on PXQ (engine/00-pxcore.js, lifted from mg-styles-15 demos/20-pixel/film.js
// @49052d80, MIT). Each canvas spans its chapter: t = seconds since the chapter started; row times are absolute.
(() => {
  const P = window.PXQ, { M } = P;
  const FPS = 30, IW = 180;
  const fbs = new Map();
  const dims = (box) => ({ w: IW, h: Math.round(box.h * IW / box.w) });
  function fbFor(box) {
    const { w, h } = dims(box), k = w + 'x' + h;
    if (!fbs.has(k)) fbs.set(k, P.fbNew(w, h));
    const fb = fbs.get(k); P.use(fb); return fb;
  }
  const stageOf = (row) => P.STAGES[row.time] ?? P.STAGES.golden;
  const lf = (at, box, d = 0.3) => Math.round((Number.isFinite(at) ? at - box.start : d) * FPS);   // local frame
  const groundOf = (H) => H - 20;                          // grass top: a 20-row strip at the bottom
  // Content area bottom: the ground in a split panel; in a full frame, row 142 (852 px) — the caption band sits
  // at 880 px and the lower frame is scenery only, so nothing ever lands under the caption.
  const bottomOf = (H) => (H > 200 ? 142 : groundOf(H));
  const fontsReady = async () => { await document.fonts.load('8px "Press Start 2P"', 'ABC abc 0123456789 %$.,!?'); return {}; };
  const pop = (f, f0) => (f < f0 ? null : [-8, -3, 1, 0][f - f0] ?? 0);     // stepped landing bounce
  const powerAt = (row, t, box) => {
    const f = Math.floor(t * FPS), left = Math.floor((box.end - box.start - t) * FPS);
    if (row.powerOff && left < 6) return Math.max(0, left);
    return row.powerOn && f < 6 ? f : null;
  };
  const spark = (f, f0, x, y) => { const a = f - f0; if (a < 0 || a > 8) return; const s = P.SPARK[a < 3 ? 2 : a < 6 ? 1 : 0]; P.blit(s, x - (s.w >> 1), y - (s.h >> 1)); };
  const heading = (row, f) => { if (row.title && f >= 2) P.tag(String(row.title).toUpperCase(), 6, 6); };
  const typed = (f, f0) => Math.max(0, f - f0);            // 30 chars/s
  const fit = (str, maxW) => P.fitFont(str, maxW);                    // {str, spacing}
  const label = (str, cx, base, col, maxW, o = {}) => { const { str: s, spacing } = fit(str, maxW), w = P.textW(s, { spacing }); P.text(s, cx - (w >> 1), base, col, { ...o, spacing }); };
  const drop = (f, f0) => (f < f0 ? Math.round(-128 * (1 - ((f - (f0 - 12)) / 12) ** 2)) : ({ 0: 0, 1: -5, 2: -2, 3: 0 }[Math.floor((f - f0) / 2)] ?? 0));
  const SHAKE = [3, -3, 2, -1, 1, 0];

  // ---------------------------------------------------------------- logos: the named companies' real logos
  // row: {title?, items[{name, label?, src (build-resolved), at}], time?}. 1 → one big card; 2 → side by side;
  // 3–4 → 2×2; 5–6 → 3×2. Each logo snapped to the palette (flat, no dither) on a white card with its name.
  MG.scene('pxLogos', {
    ctx: '2d', preload: fontsReady,
    async prepare(el, row) {
      const { h: H } = dims(el._mg.box), items = row.items || [], n = items.length;
      const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
      const top = row.title ? 24 : 14, bottom = bottomOf(H) - 8, gap = 6;
      const cw = n === 1 ? 120 : Math.floor((IW - 12 - (cols - 1) * gap) / cols);
      const ch = Math.min(Math.floor((bottom - top - (rows - 1) * gap) / rows), n === 1 ? 90 : 66);
      const y0 = top + Math.floor((bottom - top - (rows * ch + (rows - 1) * gap)) / 2);
      const x00 = Math.floor((IW - (cols * cw + (cols - 1) * gap)) / 2);
      const cells = await Promise.all(items.map(async (it, i) => {
        const lastRow = Math.floor(i / cols) === rows - 1, inLast = n - (rows - 1) * cols;
        const shift = lastRow && inLast < cols ? Math.floor((cols - inLast) * (cw + gap) / 2) : 0;
        const x = x00 + (i % cols) * (cw + gap) + shift, y = y0 + Math.floor(i / cols) * (ch + gap);
        const img = it.src ? await P.loadImage(it.src) : null;
        const lw = cw - 10, lh = ch - 22;
        return { x, y, it, lw, lh, logo: img ? P.quantize(img, lw, lh, { bg: '#ffffff' }) : null };
      }));
      return { cells, cw, ch };
    },
    draw(gl, t, row, box, _s, st) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row);
      P.backdrop(f, stage, groundOf(H));
      heading(row, f);
      for (const c of st.cells) {
        const f0 = lf(c.it.at, box), dy = pop(f, f0); if (dy === null) continue;
        const y = c.y + dy;
        P.card(c.x, y, st.cw, st.ch);
        if (c.logo) P.blit(c.logo, c.x + 5, y + 4);
        else { const mono = String(c.it.name).slice(0, 2).toUpperCase(), w = P.textW(mono, { scale: 2 }); P.text(mono, c.x + ((st.cw - w) >> 1), y + 4 + (c.lh >> 1) + 8, M(1), { scale: 2 }); }
        P.rect(c.x + 1, y + st.ch - 15, st.cw - 2, 14, M(1));
        label(String(c.it.label || c.it.name).toUpperCase(), c.x + (st.cw >> 1), y + st.ch - 4, M(8), st.cw - 6);
        spark(f, f0, c.x + st.cw - 4, y + 2);
      }
      P.present(gl, fb, P.makeLUT(f, stage), { powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- map: the named countries light up
  // row: {title?, countries[{name, at, label?}], time?} + a <template> with the pipeline's projected SVG map
  // (pipeline/lib/map.mjs). Rasterised once to pixel masks; ocean waves drift; countries flash then turn gold.
  MG.scene('pxMap', {
    ctx: '2d', preload: fontsReady,
    async prepare(el) {
      const { w: W, h: H } = dims(el._mg.box), k = IW / el._mg.box.w;
      const holder = document.createElement('div'); holder.innerHTML = el.nextElementSibling.innerHTML;
      const top = +el.dataset.mapTop || 0;
      const base = [...holder.querySelectorAll('.map-base path')].map((p) => p.getAttribute('d'));
      const hits = [...holder.querySelectorAll('.map-hit')].map((p) => ({ d: p.getAttribute('d'), at: +p.dataset.in }));
      const land = P.pathMask(base, W, H, k, top);
      const masks = hits.map((h) => P.pathMask([h.d], W, H, k, top));
      const labels = [...holder.querySelectorAll('.map-label')].map((l) => ({ x: Math.round(parseFloat(l.style.left) * k), y: Math.round((parseFloat(l.style.top) + top) * k), text: l.textContent, at: +l.dataset.in }));
      const mapH = Math.round(+holder.querySelector('svg').getAttribute('height') * k);
      // owner per pixel: -1 ocean, 0 land, k+1 highlighted country k (precomputed so draw stays cheap)
      const own = new Int8Array(W * H).fill(-1);
      for (let i = 0; i < own.length; i++) { if (land[i]) own[i] = 0; masks.forEach((m, j) => { if (m[i]) own[i] = j + 1; }); }
      return { own, hits, labels, y0: Math.round(top * k), y1: Math.round(top * k) + mapH };
    },
    draw(gl, t, row, box, _s, st) {
      const fb = fbFor(box), W = fb.w, H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), d = fb.d;
      P.backdrop(f, stage, groundOf(H), { hills: false });
      const y0 = Math.max(st.y0 - 2, row.title ? 20 : 10), y1 = Math.min(st.y1 + 2, bottomOf(H) - 4);
      P.box(2, y0, W - 4, y1 - y0);
      const wave = Math.floor(f / 6), lit = st.hits.map((h) => f - Math.round((h.at - box.start) * FPS));
      for (let y = y0 + 3; y < y1 - 3; y++) for (let x = 5; x < W - 5; x++) {
        const i = y * W + x, o = st.own[i];
        if (o < 0) { d[i] = P.bay(x + wave, y) < 0.18 ? M(3) : M(2); continue; }
        const a = o > 0 ? lit[o - 1] : -1;
        let c = o === 0 || a < 0 ? M(30) : a < 2 ? M(8) : P.bay(x, y) < 0.3 ? M(13) : M(14);
        if ((o === 0 || a < 0) && (st.own[i - W] < 0 || st.own[i - 1] < 0)) c = M(29);   // coastline
        d[i] = c;
      }
      heading(row, f);
      // tags: placed in speaking order; each takes the first spot around its country that doesn't hit a placed tag
      const placed = [];
      for (const l of [...st.labels].sort((a, b) => a.at - b.at)) {
        const f0 = Math.round((l.at - box.start) * FPS), dy = pop(f, f0); if (dy === null) continue;
        const s = String(l.text).toUpperCase(), w = P.textW(s) + 8, h = 13;
        const clampX = (x) => Math.max(4, Math.min(W - w - 4, x)), clampY = (y) => Math.max(y0 + 4, Math.min(y1 - h - 4, y));
        // nearest free spot to the country (scan on a 3-px grid), preferring above it
        const free = (x, y) => !placed.some((q) => x < q.x + q.w + 2 && q.x < x + w + 2 && y < q.y + q.h + 2 && q.y < y + h + 2);
        let at = null, best = 1e9;
        for (let y = y0 + 4; y <= y1 - h - 4; y += 3) for (let x = 4; x <= W - w - 4; x += 3) {
          if (!free(x, y)) continue;
          const dx = x + (w >> 1) - l.x, dy2 = y + h - 4 - l.y, cost = dx * dx + dy2 * dy2 * 1.3 + (dy2 > 0 ? 60 : 0);
          if (cost < best) { best = cost; at = { x, y }; }
        }
        at = at || { x: clampX(l.x - (w >> 1)), y: clampY(l.y - 18) };
        placed.push({ ...at, w, h });
        const ax = at.x + (w >> 1), ay = at.y + (at.y < l.y ? h : 0);       // dotted leader from tag edge to the country
        P.line(l.x, l.y, ax, ay, (x, y) => { if ((x + y) & 1) P.px(x, y, M(0)); });
        P.px(l.x, l.y, M(8)); P.tag(s, at.x, at.y + dy); spark(f, f0, l.x, l.y);
      }
      P.present(gl, fb, P.makeLUT(f, stage), { powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- photo: a dithered still of the thing
  // row: {src (build-resolved), label?, at?, time?}. Cover-fit, snapped to the palette with Bayer dither (a Game
  // Boy-camera look), a slow stepped pan, framed in a window with an optional red caption tag.
  MG.scene('pxPhoto', {
    ctx: '2d', preload: fontsReady,
    async prepare(el, row) {
      const { h: H } = dims(el._mg.box), ph = bottomOf(H) - 10 - 14;
      const img = row.src ? await P.loadImage(row.src) : null;
      return { ph, pic: img ? P.quantize(img, IW - 12 + 20, ph + 8, { dither: 44, cover: true, bg: '#000' }) : null };
    },
    draw(gl, t, row, box, _s, st) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row);
      P.backdrop(f, stage, groundOf(H));
      const f0 = lf(row.at, box, 0.1), dy = pop(f, f0);
      if (dy !== null && st.pic) {
        const x0 = 6, y0 = 12 + dy, w = IW - 12, h = st.ph;
        P.box(x0 - 3, y0 - 3, w + 6, h + 6);
        const pan = Math.min(20, Math.floor((f - f0) / 6));     // 1 px every 6 frames, max 20
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = st.pic.d[(y + 4) * st.pic.w + x + pan]; if (c) P.px(x0 + x, y0 + y, c); }
        if (row.label && f >= f0 + 4) P.tag(String(row.label).toUpperCase(), x0 + 2, y0 + h - 16);
      }
      P.present(gl, fb, P.makeLUT(f, stage), { powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- number: the figure the speaker said
  // row: {value, label?, sub?, at, time?, powerOff?}. Value falls 12 frames and lands on `at`; flash, ribbon,
  // coin fountain from the ground.
  MG.scene('pxNumber', {
    ctx: '2d', preload: fontsReady,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), g = bottomOf(H);
      P.backdrop(f, stage, groundOf(H));
      const fV = Math.max(12, lf(row.at, box, 0.4)), tau = f - fV;
      if (tau >= 0) P.fountain(tau, IW >> 1, g - 2, g - 4, f);
      let shake = 0;
      if (f >= fV - 12) {
        const v = String(row.value), scale = P.textW(v, { scale: 4 }) <= IW - 16 ? 4 : P.textW(v, { scale: 3 }) <= IW - 16 ? 3 : 2;
        const w = P.textW(v, { scale }), y0 = Math.round((g - 8 * scale - 40) / 2) + drop(f, fV), fl = tau === 0 ? M(8) : tau === 1 ? M(15) : 0;
        P.text(v, (IW - w) >> 1, y0 + 8 * scale, fl || M(14), { sh: M(0), scale });
        shake = tau >= 0 ? SHAKE[tau] ?? 0 : 0;
        if (row.label && tau >= 4) P.ribbon(String(row.label).toUpperCase(), IW >> 1, y0 + 8 * scale + 10, tau - 4);
        if (row.sub && tau >= 10) P.wrap(String(row.sub), IW - 24).forEach((ln, i) => { const lw = P.textW(ln); P.text(ln, (IW - lw) >> 1, y0 + 8 * scale + 42 + i * 11, M(8), { sh: M(0) }); });
      }
      P.present(gl, fb, P.makeLUT(f, stage), { shake, powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- chart: figures side by side
  // row: {title?, items[{label, value (number), display?, at}], time?}. Horizontal bars growing over 8 stepped frames.
  MG.scene('pxBars', {
    ctx: '2d', preload: fontsReady,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), g = bottomOf(H);
      P.backdrop(f, stage, groundOf(H));
      const items = row.items || [], max = Math.max(...items.map((i) => +i.value || 0), 1);
      const top = 28, rowH = Math.min(30, Math.floor((g - 14 - top) / Math.max(1, items.length)));
      P.box(4, top - 8, IW - 8, rowH * items.length + 10);
      heading(row, f);
      items.forEach((it, k) => {
        const a = f - lf(it.at, box); if (a < 0) return;
        const y = top + k * rowH, full = Math.round((IW - 34) * (+it.value || 0) / max), w = Math.round(full * Math.min(1, a / 8));
        { const { str, spacing } = fit(String(it.label).toUpperCase(), IW - 24); P.text(str, 12, y + 8, M(8), { sh: M(1), spacing }); }
        P.rect(12, y + 11, w, 8, M(14)); P.rect(12, y + 17, w, 2, M(13)); P.rect(12, y + 11, w, 1, M(15));
        const val = String(it.display ?? it.value);
        if (a >= 8) P.text(val, Math.min(IW - 10 - P.textW(val), 14 + w + 2), y + 19, M(8), { sh: M(0) });
      });
      P.present(gl, fb, P.makeLUT(f, stage), { powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- list: items the speaker walks through
  // row: {title?, items[{text, at}], time?}. A quest-log window that grows one ticked row at a time.
  MG.scene('pxList', {
    ctx: '2d', preload: fontsReady,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), g = bottomOf(H);
      P.backdrop(f, stage, groundOf(H));
      const items = row.items || [], x0 = 6, w = IW - 12, y0 = 20, tw = w - 30;
      const laid = items.map((it) => P.wrap(String(it.text), tw).slice(0, 2));
      const arrived = items.filter((it) => f >= lf(it.at, box)).length;
      const hOf = (m) => 16 + laid.slice(0, m).reduce((a, l) => a + 4 + 11 * l.length, 0);
      P.box(x0, y0, w, Math.min(g - 4 - y0, f < 2 ? 8 : hOf(arrived)));
      if (!arrived && ((f >> 3) & 1)) P.text('_', x0 + 10, y0 + 13, M(8));
      heading({ title: row.title || 'LIST' }, f);
      let y = y0 + 20;
      items.forEach((it, k) => {
        const f0 = lf(it.at, box), lines = laid[k], adv = 4 + 11 * lines.length;
        if (f < f0 || y > g - 10) { y += adv; return; }
        P.rect(x0 + 7, y - 8, 10, 10, M(0)); P.rect(x0 + 8, y - 7, 8, 8, M(1));
        if (f - f0 >= 6) P.blit(P.TICK, x0 + 7, y - 9);
        let left = typed(f, f0);
        lines.forEach((ln, i) => { P.text(ln, x0 + 22, y + i * 11, M(8), { sh: M(1), n: left }); left -= ln.length + 1; });
        spark(f, f0 + 6, x0 + 12, y - 3);
        y += adv;
      });
      P.present(gl, fb, P.makeLUT(f, stage), { powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- chain: linked steps / parts
  // row: {title?, items[{text (short), sub?, at}], breakAt?, breakIndex?, breakText?, time?}. Tiles pop in, a
  // dithered cable links them; breakAt knocks one out (flash, cable dies outward, GAME OVER ribbon).
  MG.scene('pxChain', {
    ctx: '2d', preload: fontsReady,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), g = bottomOf(H);
      P.backdrop(f, stage, groundOf(H));
      heading(row, f);
      const items = row.items || [], n = items.length, perRow = n > 6 ? Math.ceil(n / 2) : n;
      const tw = Math.min(44, Math.floor((IW - 8 - (perRow - 1) * 5) / perRow));
      const gap = perRow > 1 ? Math.floor((IW - 8 - perRow * tw) / (perRow - 1)) : 0, rowsN = Math.ceil(n / perRow);
      const ty0 = Math.round((g - rowsN * 40) / 2) + 6;
      const fB = Number.isFinite(row.breakAt) ? lf(row.breakAt, box) : 1e9, bi = row.breakIndex ?? Math.floor(n / 2);
      const pos = items.map((_, i) => ({ x: 4 + (i % perRow) * (tw + gap), y: ty0 + Math.floor(i / perRow) * 40 }));
      const on = items.map((it) => f >= lf(it.at, box));
      for (let i = 0; i < n - 1; i++) if (on[i + 1] && pos[i].y === pos[i + 1].y) {
        const dead = f >= fB + 2 * Math.abs(i + 0.5 - bi), ty = pos[i].y;
        for (let x = pos[i].x + tw; x < pos[i + 1].x; x++) for (let dd = 0; dd < 2; dd++) if (P.bay(x, ty + 9 + dd) < (dead ? 0.25 : 0.75)) P.px(x, ty + 9 + dd, dead ? M(29) : ((x + f) >> 2) & 1 ? M(14) : M(13));
      }
      items.forEach((it, i) => {
        if (!on[i]) return;
        const age = f - lf(it.at, box), dy = age < 2 ? 2 : age < 4 ? -1 : 0, broken = i === bi && f >= fB, { x } = pos[i], y = pos[i].y + dy;
        if (broken && f < fB + 3) { P.rect(x - 2, y - 2, tw + 4, 24, M(8)); return; }
        P.rect(x, y, tw, 20, M(0)); P.rect(x + 1, y + 1, tw - 2, 18, broken ? M(21) : M(8)); P.rect(x + 2, y + 2, tw - 4, 16, broken ? M(1) : M(26));
        label(String(it.text).toUpperCase(), x + (tw >> 1), y + 14, broken ? M(29) : M(8), tw - 4, { sh: M(0) });
        if (broken) P.line(x + 3, y + 3, x + tw - 4, y + 16, (a, b) => { P.px(a, b, M(27)); P.px(a + 1, b, M(27)); });
        if (it.sub) label(String(it.sub).toUpperCase(), x + (tw >> 1), y + 32, M(8), tw + gap - 2, { sh: M(0) });
        spark(f, lf(it.at, box), x + (tw >> 1), y - 4);
      });
      let shake = 0, flash = 0;
      if (f >= fB) { if (f < fB + 3) flash = 2; shake = SHAKE[f - fB] ?? 0;
        if (f >= fB + 4) P.ribbon(String(row.breakText || 'GAME OVER').toUpperCase(), IW >> 1, ty0 - 30, f - fB - 4); }
      P.present(gl, fb, P.makeLUT(f, stage, flash), { shake, powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- headline: the chapter's claim
  // row: {text, sub?, at?, time?, powerOn?}. Chunky 2× title falls 12 frames and lands on `at`; ribbon sub-line.
  MG.scene('pxTitle', {
    ctx: '2d', preload: fontsReady,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), g = bottomOf(H);
      P.backdrop(f, stage, groundOf(H), { cx: f });
      const fT = Math.max(12, lf(row.at, box, 0.4)), lines = P.wrap(String(row.text || '').toUpperCase(), IW - 16, { scale: 2 });
      let shake = 0;
      if (f >= fT - 12) {
        const tau = f - fT, blockH = lines.length * 20 + (row.sub ? 26 : 0), y0 = Math.round((g - blockH) / 2.4) + drop(f, fT), fl = tau === 0 ? M(8) : tau === 1 ? M(15) : 0;
        lines.forEach((ln, i) => { const w = P.textW(ln, { scale: 2 }); P.text(ln, (IW - w) >> 1, y0 + 16 + i * 20, fl || M(14), { sh: M(0), scale: 2 }); });
        shake = tau >= 0 ? SHAKE[tau] ?? 0 : 0;
        for (const [ex, vx] of [[14, -2], [IW - 14, 2]]) spark(f, fT, ex + vx * Math.max(0, tau), y0 + 6);
        if (row.sub && tau >= 4) P.ribbon(String(row.sub).toUpperCase(), IW >> 1, y0 + 24 + lines.length * 20, tau - 4);
      }
      P.present(gl, fb, P.makeLUT(f, stage), { shake, powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- quote: the speaker's own sentence
  // row: {text (verbatim), label?, marks[{phrase, at}], at?, time?}. Typed into an RPG window; each marked phrase
  // turns gold (with a 2-frame blink) when it is said.
  MG.scene('pxQuote', {
    ctx: '2d', preload: fontsReady,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), g = bottomOf(H);
      P.backdrop(f, stage, groundOf(H));
      const words = String(row.text).split(/\s+/), norm = (s) => s.toLowerCase().replace(/[^a-z0-9%$]/g, '');
      const gold = new Map();
      for (const m of row.marks || []) { const ph = String(m.phrase).split(/\s+/).map(norm);
        for (let i = 0; i + ph.length <= words.length; i++) if (ph.every((p, j) => norm(words[i + j]) === p)) { for (let j = 0; j < ph.length; j++) gold.set(i + j, lf(m.at, box)); break; } }
      const lines = []; let cur = [];
      words.forEach((w, i) => { if (cur.length && P.textW([...cur.map((k) => words[k]), w].join(' ')) > IW - 32) { lines.push(cur); cur = []; } cur.push(i); });
      if (cur.length) lines.push(cur);
      const f0 = lf(row.at, box, 0.1), bh = 22 + lines.length * 12, y0 = Math.round((g - bh) / 2);
      if (f >= f0) {
        P.box(6, y0, IW - 12, f < f0 + 2 ? 10 : bh);
        if (row.label) P.tag(String(row.label).toUpperCase(), 12, y0 - 8);
        let n = typed(f, f0 + 3);
        lines.forEach((ln, li) => { let x = 16;
          for (const i of ln) { if (n <= 0) break; const w = words[i], gf = gold.get(i), isGold = gf !== undefined && f >= gf;
            const c = isGold ? (f - gf < 4 && ((f - gf) & 1) ? M(8) : M(14)) : M(8);
            x += P.text(w, x, y0 + 20 + li * 12, c, { sh: M(1), n }) + P.textW(' '); n -= w.length + 1; } });
      }
      P.present(gl, fb, P.makeLUT(f, stage), { powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- stamp: a short verdict
  // row: {text, at, time?}. Slams in at 3× for 2 frames, settles at 2× in a red double frame, dust puffs + shake.
  MG.scene('pxStamp', {
    ctx: '2d', preload: fontsReady,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), g = bottomOf(H);
      P.backdrop(f, stage, groundOf(H));
      const a = f - lf(row.at, box, 0.2); let shake = 0;
      if (a >= 0) {
        const sc = a < 2 ? 3 : 2, lines = P.wrap(String(row.text).toUpperCase(), IW - 30, { scale: sc });
        const bw = Math.max(...lines.map((l) => P.textW(l, { scale: sc }))) + 16, bh = lines.length * 9 * sc + 14, x0 = (IW - bw) >> 1, y0 = ((g - bh) >> 1) - 6;
        P.rect(x0, y0, bw, bh, M(27)); P.rect(x0 + 3, y0 + 3, bw - 6, bh - 6, M(8)); P.rect(x0 + 5, y0 + 5, bw - 10, bh - 10, M(27)); P.rect(x0 + 7, y0 + 7, bw - 14, bh - 14, M(8));
        lines.forEach((ln, i) => { const w = P.textW(ln, { scale: sc }); P.text(ln, (IW - w) >> 1, y0 + 7 + 8 * sc + i * 9 * sc, M(27), { scale: sc }); });
        shake = SHAKE[a] ?? 0;
        if (a >= 2 && a < 11) for (const [px, sd] of [[x0, -1], [x0 + bw, 1]]) { const s = P.PUFF[Math.min(2, Math.floor((a - 2) / 3))]; P.blit(s, px + sd * (2 + a) - (s.w >> 1), y0 + bh - 4); }
      }
      P.present(gl, fb, P.makeLUT(f, stage), { shake, powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- compare: 2–4 peers side by side
  // row: {title?, items[{label, sub?, at}], vs? (default on for 2), time?}.
  MG.scene('pxVs', {
    ctx: '2d', preload: fontsReady,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row), g = bottomOf(H);
      P.backdrop(f, stage, groundOf(H));
      heading(row, f);
      const items = row.items || [], n = items.length, gap = n === 2 ? 24 : 6, cw = Math.floor((IW - 12 - (n - 1) * gap) / n), ch = 70, y0 = ((g - ch) >> 1) + 4;
      items.forEach((it, i) => {
        const f0 = lf(it.at, box), dy = pop(f, f0); if (dy === null) return;
        const x = 6 + i * (cw + gap); P.card(x, y0 + dy, cw, ch, i === 0 ? M(15) : M(31));
        label(String(it.label).toUpperCase(), x + (cw >> 1), y0 + dy + 20, M(1), cw - 6);
        if (it.sub) P.wrap(String(it.sub), cw - 4, { spacing: -1 }).slice(0, 3).forEach((ln, k) => label(ln, x + (cw >> 1), y0 + dy + 40 + k * 10, M(3), cw - 4));
        spark(f, f0, x + cw - 3, y0 + dy + 2);
      });
      if (n === 2 && row.vs !== false && items.every((it) => f >= lf(it.at, box))) { const w = P.textW('VS', { scale: 2 }); P.text('VS', (IW - w) >> 1, y0 + 44, M(27), { sh: M(0), scale: 2 }); }
      P.present(gl, fb, P.makeLUT(f, stage), { powerF: powerAt(row, t, box) });
    },
  });
})();
