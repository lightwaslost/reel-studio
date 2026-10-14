// cyber-hud scenes — the canonical content blocks (pipeline/lib/blocks.mjs) as film-UI / HUD graphics.
// What is shown comes from the words (the real logo, the real map of the named countries, the photo of the thing,
// the number said); this file decides how it looks: cyan linework on teal-black, lock brackets snapping 1.4 → 1.0,
// decoding text, rolling digits, radar and rings, orange/red alert state, bloom + scanlines (2D post).
// Built on HUD (engine/00-hudcore.js, lifted from mg-styles-15 demos/22-hud @49052d80, MIT).
// Each canvas spans its chapter: t = seconds since the chapter started; row times are absolute (lt = at − start).
(() => {
  const H = window.HUD, { C, RAJ, MONO, CHK, E, prog, clamp } = H;
  const lt = (at, box, d = 0.3) => (Number.isFinite(at) ? at - box.start : d);
  // Scenes register from <head>, before the pack's @font-face rules are parsed: wait for the DOM first, or
  // document.fonts.load() matches nothing and the first panels draw in a fallback font.
  const fontsReady = async () => {
    if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
    await Promise.all(['500 26px "JetBrains Mono"', '700 26px "JetBrains Mono"', '700 40px Rajdhani', '600 40px Rajdhani', '600 30px "Chakra Petch"'].map((f) => document.fonts.load(f, 'ABC 0123')));
    return {};
  };
  // Draw a scene: f(ctx, w, h) paints into an offscreen buffer, then the post pass composites it onto the panel.
  function render(out, box, fn, postOpts = {}) {
    const w = out.canvas.width, h = out.canvas.height, src = H.buf('src' + w + 'x' + h, w, h), c = src.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.clearRect(0, 0, w, h);
    H.use(c); fn(c, w, h); H.post(out, src, postOpts);
    // power-off: the last 5 frames collapse to a line and a dot
    if (postOpts.left !== undefined && postOpts.left < 5) {
      const k = [0.002, 0.01, 0.05, 0.25, 0.6][Math.max(0, postOpts.left)];
      const tmp = H.buf('off' + w + 'x' + h, w, h), tx = tmp.getContext('2d'); tx.clearRect(0, 0, w, h); tx.drawImage(out.canvas, 0, 0);
      out.fillStyle = '#000'; out.fillRect(0, 0, w, h); out.drawImage(tmp, 0, h * (1 - k) / 2, w, h * k);
    }
  }
  const content = (h) => (h > 1500 ? 840 : h);             // full frames keep content above the caption band (880 px)
  const tag = (s, x, y, c = C.CYA, a = 1) => { const w = H.TW(s, { f: RAJ, w: 700, s: 28, ls: 3 }) + 24; H.fl(C.INK, 0.85 * a); H.ctx.fillRect(x, y - 30, w, 40); H.st(c, 2, a); H.ctx.strokeRect(x, y - 30, w, 40); H.T(s, x + 12, y, { f: RAJ, w: 700, s: 28, ls: 3, c, a }); return w; };

  // ---------------------------------------------------------------- logos: TARGET ACQUIRED on the real logo
  // row: {title?, items[{name, label?, src, at}]}. Each logo sits on a light plate; a scan line reveals it top to
  // bottom, corner brackets snap 1.4 → 1.0 onto it, and a data tag names the company.
  MG.scene('hudLogos', {
    preload: fontsReady,
    async prepare(el, row) { return { imgs: await Promise.all((row.items || []).map((it) => H.loadImage(it.src))) }; },
    draw(out, t, row, box, _s, st) {
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, row.title);
        const items = row.items || [], n = items.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
        const top = 150, bottom = content(h) - 60, gx = 70, gy = 90;
        const cw = n === 1 ? 640 : Math.floor((w - 140 - (cols - 1) * gx) / cols), ch = Math.min(n === 1 ? 380 : 280, Math.floor((bottom - top - (rows - 1) * gy) / rows) - 50);
        const y0 = top + Math.floor((bottom - top - (rows * (ch + 50) + (rows - 1) * gy)) / 2);
        items.forEach((it, i) => {
          const tl = t - lt(it.at, box); if (tl < 0) return;
          const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols;
          const x = Math.floor((w - (inRow * cw + (inRow - 1) * gx)) / 2) + (i % cols) * (cw + gx), y = y0 + r * (ch + 50 + gy);
          const a = H.flick(t, lt(it.at, box)), rev = E.outC(clamp(tl / 0.35));
          // plate + logo revealed by the scan
          c.save(); c.beginPath(); c.rect(x, y, cw, ch * rev); c.clip();
          H.fl('#E8FEFF', 0.94 * a); c.fillRect(x, y, cw, ch);
          const im = st.imgs[i];
          if (im) { const k = Math.min((cw - 60) / im.width, (ch - 50) / im.height); c.globalAlpha = a; c.drawImage(im, x + (cw - im.width * k) / 2, y + (ch - im.height * k) / 2, im.width * k, im.height * k); }
          else H.T(String(it.name).slice(0, 2).toUpperCase(), x + cw / 2, y + ch / 2 + 30, { f: RAJ, w: 700, s: 110, al: 'center', c: C.INK, a });
          c.restore();
          if (rev < 1) { H.st(C.HOT, 3, 1); H.L(x - 10, y + ch * rev, x + cw + 10, y + ch * rev); H.fl(C.CYA, 0.25); c.fillRect(x, y + ch * rev - 18, cw, 18); }
          H.brackets(x + cw / 2, y + ch / 2, cw / 2 + 14, ch / 2 + 14, 34, 4, 1, tl > 0.35 ? C.CYA : C.HOT, clamp((tl - 0.1) / 0.3));
          if (tl > 0.3) {
            const name = String(it.label || it.name).toUpperCase();
            H.T('▸ ' + H.scramble(t, lt(it.at, box) + 0.3, name, i * 13), x, y + ch + 50, { f: RAJ, w: 700, s: n === 1 ? 46 : 34, ls: 3, c: C.HOT });
            if (tl > 0.55) H.T('LOCKED', x + cw, y + ch + 50, { s: 22, al: 'right', c: C.CYA, a: H.blink(t, 2, 0) ? 1 : 0.6 });
          }
        });
      });
    },
  });

  // ---------------------------------------------------------------- map: named countries lock on
  // row: {title?, countries[{name, at, label?, lat, lon}]} + <template> with the pipeline's projected SVG map.
  // Land in dim teal with cyan coastlines over a graticule; each country, when said: outline glows, hatched fill,
  // brackets snap onto its bounds, a ping expands, and a coordinate readout types out beside it.
  MG.scene('hudMap', {
    preload: fontsReady,
    async prepare(el, row) {
      const holder = document.createElement('div'); holder.innerHTML = el.nextElementSibling.innerHTML;
      const top = +el.dataset.mapTop || 0, k = el._mg.box.w / 1080;
      const base = [...holder.querySelectorAll('.map-base path')].map((p) => new Path2D(p.getAttribute('d')));
      const hits = [...holder.querySelectorAll('.map-hit')].map((p, i) => {
        const d = p.getAttribute('d'), nums = d.match(/-?\d+(\.\d+)?/g).map(Number), xs = nums.filter((_, j) => j % 2 === 0), ys = nums.filter((_, j) => j % 2 === 1);
        return { path: new Path2D(d), at: +p.dataset.in, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], c: row.countries[i] };
      });
      return { base, hits, top, k, svgH: +holder.querySelector('svg').getAttribute('height') };
    },
    draw(out, t, row, box, _s, st) {
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, row.title);
        const y0 = st.top, mh = st.svgH, p = E.outC(prog(t, 0.05, 0.5));
        H.st(C.DEEP, 1.5, 0.8 * p); for (let x = 60; x < w - 40; x += 90) H.L(x, y0, x, y0 + mh); for (let y = y0; y < y0 + mh; y += 90) H.L(40, y, w - 40, y);
        c.save(); c.translate(0, y0);
        H.fl(C.DEEP, 0.75 * p); for (const b of st.base) c.fill(b);
        H.st(C.DIM, 1.4, 0.9 * p); for (const b of st.base) c.stroke(b);
        // countries in speaking order
        const pings = [];
        st.hits.forEach((hi, i) => {
          const tl = t - lt(hi.at, box); if (tl < 0) { H.fl(C.DEEP, p); c.fill(hi.path); H.st(C.DIM, 1.4, p); c.stroke(hi.path); return; }
          const a = H.flick(t, lt(hi.at, box));
          c.save(); c.clip(hi.path); H.fl(C.CYA, 0.16 * a); c.fillRect(hi.bb[0] - 2, hi.bb[1] - 2, hi.bb[2] - hi.bb[0] + 4, hi.bb[3] - hi.bb[1] + 4);
          H.st(C.CYA, 2, 0.6 * a); for (let x = hi.bb[0] - (hi.bb[3] - hi.bb[1]); x < hi.bb[2]; x += 10) H.L(x, hi.bb[3], x + (hi.bb[3] - hi.bb[1]), hi.bb[1]); c.restore();
          H.st(tl < 0.15 ? C.HOT : C.CYA, 3, a); c.stroke(hi.path);
          const cx = (hi.bb[0] + hi.bb[2]) / 2, cy = (hi.bb[1] + hi.bb[3]) / 2, hw = Math.max(26, (hi.bb[2] - hi.bb[0]) / 2 + 10), hh = Math.max(26, (hi.bb[3] - hi.bb[1]) / 2 + 10);
          H.brackets(cx, cy, hw, hh, 16, 3, 1, C.HOT, clamp(tl / 0.3));
          pings.push({ cx, cy, tl, hi, i });
        });
        c.restore();
        // pings + readouts (in panel coords); readout positions avoid each other
        const placed = [];
        for (const pg of pings) {
          const cy = pg.cy + y0, cx = pg.cx;
          if (pg.tl < 1.2) { const r = 20 + pg.tl * 160; H.st(C.HOT, 3, 1 - pg.tl / 1.2); H.ARC(cx, cy, r, 0, Math.PI * 2); }
          const lab = String(pg.hi.c?.label || pg.hi.c?.name || '').toUpperCase(), lat = pg.hi.c?.lat, lon = pg.hi.c?.lon;
          const coord = Number.isFinite(lat) ? `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}` : '';
          const tw = Math.max(H.TW(lab, { f: RAJ, w: 700, s: 30, ls: 3 }), H.TW(coord, { s: 20 })) + 30;
          let best = null, bc = 1e9;
          for (let yy = y0 + 20; yy <= y0 + st.svgH - 60; yy += 12) for (let xx = 40; xx <= w - tw - 40; xx += 16) {
            if (placed.some((q) => xx < q.x + q.w + 8 && q.x < xx + tw + 8 && yy < q.y + 64 && q.y < yy + 64)) continue;
            const cost = (xx + tw / 2 - cx) ** 2 + 1.6 * (yy - cy + 80) ** 2; if (cost < bc) { bc = cost; best = { x: xx, y: yy }; } }
          best = best || { x: Math.min(w - tw - 40, Math.max(40, cx - tw / 2)), y: cy - 90 }; placed.push({ ...best, w: tw });
          H.st(C.CYA, 1.5, 0.8); H.L(cx, cy, best.x + (best.x + tw / 2 > cx ? 0 : tw), best.y + 28);
          H.fl(C.INK, 0.85); c.fillRect(best.x, best.y, tw, 58); H.st(C.CYA, 2, 1); c.strokeRect(best.x, best.y, tw, 58);
          H.T(H.scramble(t, lt(pg.hi.at, box), lab, pg.i * 7), best.x + 14, best.y + 30, { f: RAJ, w: 700, s: 30, ls: 3, c: C.HOT });
          H.T(H.typed(t, lt(pg.hi.at, box) + 0.15, coord, 60), best.x + 14, best.y + 50, { s: 20, c: C.CYA });
        }
      });
    },
  });

  // ---------------------------------------------------------------- photo: the real photo in a scanning frame
  // row: {src, label?, at?}. Teal-tinted, revealed by a scan line, brackets on the frame, a label tag.
  MG.scene('hudPhoto', {
    preload: fontsReady,
    async prepare(el, row) { return { im: await H.loadImage(row.src) }; },
    draw(out, t, row, box, _s, st) {
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, row.title || 'VISUAL FEED');
        const tl = t - lt(row.at, box, 0.1); if (tl < 0 || !st.im) return;
        const x = 70, y = 150, fw = w - 140, fh = content(h) - y - 90, rev = E.outC(clamp(tl / 0.45)), im = st.im;
        const k = Math.max(fw / im.width, fh / im.height), zoom = 1 + 0.04 * clamp(tl / 6);
        c.save(); c.beginPath(); c.rect(x, y, fw, fh * rev); c.clip();
        c.filter = 'grayscale(1) contrast(1.2) brightness(0.95)'; c.globalAlpha = 1;
        const dw = im.width * k * zoom, dh = im.height * k * zoom; c.drawImage(im, x + (fw - dw) / 2, y + (fh - dh) / 2, dw, dh); c.filter = 'none';
        c.globalCompositeOperation = 'color'; H.fl(C.CYA, 0.55); c.fillRect(x, y, fw, fh); c.globalCompositeOperation = 'source-over';
        const sy = y + ((tl * 260) % fh); H.fl(C.CYA, 0.18); c.fillRect(x, sy - 30, fw, 30); H.st(C.HOT, 2, 0.7); H.L(x, sy, x + fw, sy);
        c.restore();
        if (rev < 1) { H.st(C.HOT, 3, 1); H.L(x - 10, y + fh * rev, x + fw + 10, y + fh * rev); }
        H.st(C.CYA, 2, 0.9); c.strokeRect(x, y, fw, fh * rev);
        H.brackets(x + fw / 2, y + fh / 2, fw / 2 + 12, fh / 2 + 12, 44, 4, 1, C.CYA, clamp(tl / 0.4));
        if (row.label && tl > 0.4) tag(String(row.label).toUpperCase(), x + 20, y + fh - 24, C.HOT, H.flick(t, lt(row.at, box) + 0.4));
        H.T(`REC ${H.roll(t, lt(row.at, box), '00:00:' + String(Math.floor(tl)).padStart(2, '0'), 3) || ''}`, x + fw - 20, y + 40, { s: 22, al: 'right', c: C.HOT });
      });
    },
  });

  // ---------------------------------------------------------------- number: a readout locking onto the figure said
  // row: {value, label?, sub?, at, powerOff?}. Digits roll for 6 frames then lock; a ring spins up around it.
  MG.scene('hudNumber', {
    preload: fontsReady,
    draw(out, t, row, box) {
      const left = row.powerOff ? Math.floor((box.end - box.start - t) * 30) : undefined;
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, row.title);
        const t0 = lt(row.at, box, 0.4), tl = t - t0, cy = Math.min(content(h), h) * 0.48, cx = w / 2;
        const pr = E.outC(prog(t, 0.05, 0.6));
        H.ring(cx, cy, 330, t * 12 + (tl > 0 ? 40 * E.outQ(clamp(tl / 0.5)) : 0), pr, 0.8);
        H.st(C.DEEP, 2, pr); H.ARC(cx, cy, 300, 0, Math.PI * 2);
        if (tl >= 0) {
          const v = String(row.value), s = H.TW(v, { f: RAJ, w: 700, s: 260 }) > w - 160 ? 170 : 260;
          const shown = H.roll(t, t0, v, 5, 6) || '';
          H.T(shown, cx, cy + s * 0.34, { f: RAJ, w: 700, s, al: 'center', c: tl < 0.2 ? C.HOT : C.CYA });
          H.brackets(cx, cy, Math.min(w / 2 - 70, H.TW(v, { f: RAJ, w: 700, s }) / 2 + 50), s * 0.42, 40, 5, 1, C.HOT, clamp(tl / 0.3));
          if (row.label && tl > 0.25) { const lab = String(row.label).toUpperCase(); H.T(H.scramble(t, t0 + 0.25, lab, 3), cx, cy + 330 + 70, { f: RAJ, w: 700, s: 44, ls: 6, al: 'center', c: C.HOT }); }
          if (row.sub && tl > 0.5) H.T(H.typed(t, t0 + 0.5, String(row.sub)), cx, cy + 330 + 120, { s: 28, al: 'center', c: C.CYA });
        }
      }, { left });
    },
  });

  // ---------------------------------------------------------------- chart: readout bars for figures compared
  // row: {title?, items[{label, value, display?, at}]}.
  MG.scene('hudBars', {
    preload: fontsReady,
    draw(out, t, row, box) {
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, row.title);
        const items = row.items || [], max = Math.max(...items.map((i) => +i.value || 0), 1), top = 170, rh = Math.min(150, Math.floor((content(h) - top - 60) / Math.max(1, items.length)));
        items.forEach((it, i) => {
          const tl = t - lt(it.at, box); if (tl < 0) return;
          const y = top + i * rh, bw = (w - 220) * (+it.value || 0) / max * E.outC(clamp(tl / 0.6));
          H.T(String(it.label).toUpperCase(), 70, y + 34, { f: RAJ, w: 700, s: 34, ls: 3, c: C.CYA, a: H.flick(t, lt(it.at, box)) });
          H.st(C.DEEP, 2, 1); c.strokeRect(70, y + 50, w - 220, 40);
          for (let x = 74; x < 70 + bw; x += 14) { H.fl(C.CYA, 0.9); c.fillRect(x, y + 54, 9, 32); }
          H.T(H.roll(t, lt(it.at, box) + 0.2, String(it.display ?? it.value), i) || '', w - 70, y + 82, { f: RAJ, w: 700, s: 40, al: 'right', c: C.HOT });
        });
      });
    },
  });

  // ---------------------------------------------------------------- list: a system log typing entries
  // row: {title?, items[{text, at}]}. Each item types after a prompt; a status chip lights 0.3 s later.
  MG.scene('hudList', {
    preload: fontsReady,
    draw(out, t, row, box) {
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, null);
        H.panel(t, 0.05, 60, 120, w - 120, content(h) - 180, '01', String(row.title || 'SYSTEM LOG').toUpperCase());
        let y = 220;
        (row.items || []).forEach((it, i) => {
          const t0 = lt(it.at, box), tl = t - t0; const lines = H.wrap(String(it.text), w - 360, { s: 38, w: 500 });
          if (tl >= 0) {
            H.T('>', 90, y, { s: 38, w: 700, c: C.HOT });
            let left = Math.floor(tl * 40);
            lines.forEach((ln, k) => { H.T(ln.slice(0, Math.max(0, left)), 130, y + k * 48, { s: 38, w: 500, c: C.HOT }); left -= ln.length + 1; });
            if (tl > 0.3) { const a = H.flick(t, t0 + 0.3); H.fl(C.CYA, 0.18 * a); c.fillRect(w - 210, y - 36, 130, 46); H.st(C.CYA, 2, a); c.strokeRect(w - 210, y - 36, 130, 46); H.T('OK', w - 145, y - 2, { f: RAJ, w: 700, s: 32, ls: 4, al: 'center', c: C.CYA, a }); }
            else if (H.blink(t, 4)) { H.fl(C.HOT, 1); c.fillRect(130 + H.TW(lines[0].slice(0, Math.floor(tl * 40)), { s: 38 }), y - 32, 20, 38); }
          }
          y += 48 * lines.length + 34;
        });
      });
    },
  });

  // ---------------------------------------------------------------- chain: nodes linked by data lines
  // row: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?}. Packets flow along live links; a
  // break turns the node and its links red, links die outward, and an ALERT banner flashes.
  MG.scene('hudChain', {
    preload: fontsReady,
    draw(out, t, row, box) {
      const tb = Number.isFinite(row.breakAt) ? row.breakAt - box.start : 1e9, broke = t >= tb;
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, row.title, broke);
        const items = row.items || [], n = items.length, per = n > 4 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / per);
        const nw = Math.min(220, Math.floor((w - 120 - (per - 1) * 40) / per)), gap = per > 1 ? Math.floor((w - 120 - per * nw) / (per - 1)) : 0;
        const cy0 = content(h) / 2 - (rows - 1) * 120 + 20, bi = row.breakIndex ?? Math.floor(n / 2);
        const pos = items.map((_, i) => ({ x: 60 + (i % per) * (nw + gap), y: cy0 + Math.floor(i / per) * 240 }));
        const on = items.map((it) => t >= lt(it.at, box));
        for (let i = 0; i < n - 1; i++) if (on[i + 1]) {
          const a = pos[i], b = pos[i + 1], dead = broke && t >= tb + 0.06 * Math.abs(i + 0.5 - bi);
          const x0 = a.y === b.y ? a.x + nw : a.x + nw / 2, y0 = a.y === b.y ? a.y : a.y + 50, x1 = a.y === b.y ? b.x : b.x + nw / 2, y1 = a.y === b.y ? b.y : b.y - 50;
          c.setLineDash(dead ? [10, 10] : []); H.st(dead ? C.RED : C.CYA, 3, dead ? 0.7 : 0.9); H.L(x0, y0, x1, y1); c.setLineDash([]);
          if (!dead) for (let k = 0; k < 2; k++) { const u = ((t * 0.9 + k / 2 + i * 0.13) % 1); H.fl(C.HOT, 1); c.fillRect(x0 + (x1 - x0) * u - 5, y0 + (y1 - y0) * u - 5, 10, 10); }
        }
        items.forEach((it, i) => {
          if (!on[i]) return;
          const { x, y } = pos[i], tl = t - lt(it.at, box), red = broke && i === bi, a = H.flick(t, lt(it.at, box));
          const col = red ? C.RED : C.CYA;
          if (red && t < tb + 0.1) { H.fl(C.HOT, 1); c.fillRect(x - 10, y - 60, nw + 20, 120); return; }
          H.fl(red ? '#2a0605' : C.INK, 0.9 * a); c.fillRect(x, y - 50, nw, 100); H.st(col, 3, a); c.strokeRect(x, y - 50, nw, 100);
          H.brackets(x + nw / 2, y, nw / 2 + 10, 60, 18, 3, a, red ? C.RED : C.HOT, clamp(tl / 0.3));
          const fs = H.TW(String(it.text).toUpperCase(), { f: RAJ, w: 700, s: 48, ls: 3 }) > nw - 20 ? 32 : 48;
          H.T(H.scramble(t, lt(it.at, box), String(it.text).toUpperCase(), i * 5), x + nw / 2, y + fs * 0.35, { f: RAJ, w: 700, s: fs, ls: 3, al: 'center', c: red ? C.RED : C.HOT, a });
          if (it.sub) H.T(String(it.sub).toUpperCase(), x + nw / 2, y + 90, { s: 22, al: 'center', c: col, a });
          if (red) { H.st(C.RED, 4, 1); H.L(x + 10, y - 40, x + nw - 10, y + 40); }
        });
        if (broke && t >= tb + 0.12) {
          const on2 = H.blink(t, 3, tb), txt = '⚠ ALERT · ' + String(row.breakText || 'CHAIN BROKEN').toUpperCase(), bw = H.TW(txt, { f: RAJ, w: 700, s: 46, ls: 5 }) + 60, by = cy0 - 200;
          H.fl(on2 ? C.RED : '#3a0a06', 0.9); c.fillRect((w - bw) / 2, by - 50, bw, 76);
          H.T(txt, w / 2, by + 6, { f: RAJ, w: 700, s: 46, ls: 5, al: 'center', c: on2 ? C.INK : C.RED });
        }
      }, { glitch: broke && t < tb + 0.2 ? 1 : 0 });
    },
  });

  // ---------------------------------------------------------------- headline: glitch-in title with a cursor
  // row: {text, sub?, at?}
  MG.scene('hudTitle', {
    preload: fontsReady,
    draw(out, t, row, box) {
      const t0 = lt(row.at, box, 0.2), tl = t - t0;
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, null);
        H.radar(t, w - 190, 260, 110, E.outC(prog(t, 0.05, 0.6)));
        if (tl < 0) return;
        const lines = H.wrap(String(row.text).toUpperCase(), w - 160, { f: RAJ, w: 700, s: 120, ls: 4 }), cy = content(h) / 2 - (lines.length - 1) * 60;
        lines.forEach((ln, i) => H.T(H.scramble(t, t0 + i * 0.08, ln, 21 + i, 8), 80, cy + 40 + i * 120, { f: RAJ, w: 700, s: 120, ls: 4, c: tl < 0.25 ? C.HOT : C.CYA }));
        const lastW = H.TW(lines[lines.length - 1], { f: RAJ, w: 700, s: 120, ls: 4 });
        if (H.blink(t, 2.5)) { H.fl(C.HOT, 1); c.fillRect(90 + lastW, cy + 40 + (lines.length - 1) * 120 - 90, 28, 96); }
        H.st(C.CYA, 3, 0.9); H.L(80, cy + 80 + (lines.length - 1) * 120, 80 + (w - 160) * E.outC(clamp(tl / 0.5)), cy + 80 + (lines.length - 1) * 120);
        if (row.sub && tl > 0.4) H.T(H.typed(t, t0 + 0.4, String(row.sub).toUpperCase(), 50), 80, cy + 140 + (lines.length - 1) * 120, { s: 34, c: C.DIM });
      }, { glitch: tl >= 0 && tl < 0.13 ? 1 : 0 });
    },
  });

  // ---------------------------------------------------------------- quote: a terminal transcript of the speaker
  // row: {text (verbatim), label?, marks[{phrase, at}], at?}. Marked phrases flip to inverse video when said.
  MG.scene('hudQuote', {
    preload: fontsReady,
    draw(out, t, row, box) {
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, null);
        H.panel(t, 0.05, 60, 120, w - 120, content(h) - 180, '02', 'TRANSCRIPT // ' + String(row.label || 'SPEAKER').toUpperCase());
        const words = String(row.text).split(/\s+/), norm = (s) => s.toLowerCase().replace(/[^a-z0-9%$]/g, ''), mark = new Map();
        for (const m of row.marks || []) { const ph = String(m.phrase).split(/\s+/).map(norm);
          for (let i = 0; i + ph.length <= words.length; i++) if (ph.every((p, j) => norm(words[i + j]) === p)) { for (let j = 0; j < ph.length; j++) mark.set(i + j, lt(m.at, box)); break; } }
        const t0 = lt(row.at, box, 0.1); let n = Math.floor((t - t0) * 40), x = 100, y = 240; const o = { s: 42, w: 500 }, sp = H.TW(' ', o);
        H.T('>', 70, y, { s: 42, w: 700, c: C.HOT });
        for (let i = 0; i < words.length && n > 0; i++) {
          const wd = words[i], ww = H.TW(wd, o); if (x + ww > w - 90) { x = 100; y += 62; }
          const on = mark.has(i) && t >= mark.get(i);
          if (on) { H.fl(C.CYA, 1); c.fillRect(x - 6, y - 40, ww + 12, 54); }
          H.T(wd.slice(0, n), x, y, { ...o, c: on ? C.INK : C.HOT }); n -= wd.length + 1; x += ww + sp;
        }
        if (H.blink(t, 2.5)) { H.fl(C.CYA, 1); c.fillRect(x, y - 36, 22, 44); }
      });
    },
  });

  // ---------------------------------------------------------------- stamp: a red ALERT badge
  // row: {text, at}
  MG.scene('hudStamp', {
    preload: fontsReady,
    draw(out, t, row, box) {
      const t0 = lt(row.at, box, 0.2), tl = t - t0;
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, null, tl >= 0);
        if (tl < 0) return;
        const on = H.blink(t, 2.5, t0), cy = content(h) / 2, txt = String(row.text).toUpperCase();
        const s = H.TW(txt, { f: RAJ, w: 700, s: 120, ls: 6 }) > w - 260 ? 84 : 120, bw = H.TW(txt, { f: RAJ, w: 700, s, ls: 6 }) + 140, bh = s + 150, k = 1 + 0.4 * (1 - E.outQ(clamp(tl / 0.25)));
        c.save(); c.translate(w / 2, cy); c.scale(k, k);
        // hazard stripes
        c.save(); c.beginPath(); c.rect(-bw / 2, -bh / 2, bw, bh); c.clip(); H.fl(C.RED, 0.12); for (let x = -bw; x < bw; x += 40) { c.beginPath(); c.moveTo(x, -bh / 2); c.lineTo(x + 20, -bh / 2); c.lineTo(x + 20 + bh, bh / 2); c.lineTo(x + bh, bh / 2); c.fill(); } c.restore();
        H.st(C.RED, 5, 1); c.beginPath(); c.moveTo(-bw / 2 + 30, -bh / 2); c.lineTo(bw / 2 - 30, -bh / 2); c.lineTo(bw / 2, 0); c.lineTo(bw / 2 - 30, bh / 2); c.lineTo(-bw / 2 + 30, bh / 2); c.lineTo(-bw / 2, 0); c.closePath(); c.stroke();
        if (on) { H.fl(C.RED, 0.85); c.fill(); }
        H.T('⚠ WARNING', 0, -bh / 2 + 54, { f: RAJ, w: 700, s: 34, ls: 8, al: 'center', c: on ? C.INK : C.RED });
        H.T(txt, 0, s * 0.35 + 24, { f: RAJ, w: 700, s, ls: 6, al: 'center', c: on ? C.INK : C.RED });
        c.restore();
      }, { glitch: tl >= 0 && tl < 0.1 ? 1 : 0 });
    },
  });

  // ---------------------------------------------------------------- compare: two side-by-side readout panels
  // row: {title?, items[{label, sub?, at}], vs?}
  MG.scene('hudVs', {
    preload: fontsReady,
    draw(out, t, row, box) {
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, row.title);
        const items = row.items || [], n = items.length, gap = n === 2 ? 110 : 40, pw = Math.floor((w - 120 - (n - 1) * gap) / n), ph = 360, y = content(h) / 2 - ph / 2 + 30;
        items.forEach((it, i) => {
          const t0 = lt(it.at, box), tl = t - t0; if (tl < 0) return;
          const x = 60 + i * (pw + gap), a = H.flick(t, t0);
          H.fl(C.INK, 0.8 * a); c.fillRect(x, y, pw, ph); H.st(i ? C.ORG : C.CYA, 3, a); c.strokeRect(x, y, pw, ph);
          H.brackets(x + pw / 2, y + ph / 2, pw / 2 + 10, ph / 2 + 10, 30, 4, a, C.HOT, clamp(tl / 0.3));
          H.T(String(i + 1).padStart(2, '0'), x + 20, y + 40, { s: 24, c: C.DIM, a });
          const lab = String(it.label).toUpperCase(), s = H.TW(lab, { f: RAJ, w: 700, s: 68, ls: 3 }) > pw - 40 ? 48 : 68;
          H.T(H.scramble(t, t0, lab, i * 9), x + pw / 2, y + 150, { f: RAJ, w: 700, s, ls: 3, al: 'center', c: C.HOT, a });
          if (it.sub) H.wrap(String(it.sub).toUpperCase(), pw - 40, { s: 30 }).forEach((ln, k) => H.T(H.typed(t, t0 + 0.3, ln, 40), x + pw / 2, y + 230 + k * 42, { s: 30, al: 'center', c: i ? C.ORG : C.CYA }));
        });
        if (n === 2 && row.vs !== false && items.every((it) => t >= lt(it.at, box))) H.T('VS', w / 2, y + ph / 2 + 22, { f: RAJ, w: 700, s: 64, al: 'center', c: C.ORG });
      });
    },
  });

  // ---------------------------------------------------------------- cta: COMMENT <KEYWORD> as an access prompt
  // row: {keyword, label?, at, powerOff?}
  MG.scene('hudCta', {
    preload: fontsReady,
    draw(out, t, row, box) {
      const t0 = lt(row.at, box, 0.3), tl = t - t0, left = row.powerOff ? Math.floor((box.end - box.start - t) * 30) : undefined;
      render(out, box, (c, w, h) => {
        H.backdrop(t, w, h, null);
        const cy = content(h) / 2;
        H.ring(w / 2, cy, 380, t * 20, E.outC(prog(t, 0.05, 0.6)), 0.5);
        H.T(H.scramble(t, 0.1, 'ACCESS KEY REQUIRED', 4), w / 2, cy - 150, { f: RAJ, w: 700, s: 40, ls: 8, al: 'center', c: C.DIM });
        if (tl < 0) return;
        const kw = String(row.keyword).toUpperCase(), lab = String(row.label || 'COMMENT').toUpperCase();
        H.T(lab, w / 2, cy - 60, { f: RAJ, w: 700, s: 52, ls: 10, al: 'center', c: C.CYA });
        const kws = H.typed(t, t0 + 0.15, kw, 14), bw = H.TW(kw, { f: RAJ, w: 700, s: 170, ls: 8 }) + 120;
        H.st(C.HOT, 4, 1); c.strokeRect(w / 2 - bw / 2, cy - 20, bw, 210); H.brackets(w / 2, cy + 85, bw / 2 + 16, 121, 40, 5, 1, C.HOT, clamp(tl / 0.3));
        H.T(kws, w / 2, cy + 145, { f: RAJ, w: 700, s: 170, ls: 8, al: 'center', c: C.HOT });
        if (kws.length === kw.length && tl > 0.8) H.T(H.blink(t, 2) ? '▸ ACCESS GRANTED' : '', w / 2, cy + 280, { f: RAJ, w: 700, s: 40, ls: 8, al: 'center', c: C.CYA });
      }, { left });
    },
  });
})();
