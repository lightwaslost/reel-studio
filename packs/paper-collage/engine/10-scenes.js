// paper-collage scenes (window.MG). Built on PCC (engine/00-pccore.js, lifted from mg-styles-15 demos/06-collage
// @49052d80, MIT). Pieces move on a 12 fps step, rest with a 6 fps boil (±1.1 px), slap onto the page on their
// `at` (squash + collapsing shadow + paper flecks) and are lifted off by the hand at the chapter's end.
// Canvases are full frame (1080 × 1920, transparent); each row draws in its layout's `zone` (pack.json).
(() => {
  const P = window.PCC, { DEG } = P;
  const W = 1080, H = 1920;
  const R = () => window.REEL;
  const layoutAt = (t) => { let cur = R().layouts[0].layout; for (const l of R().layouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };
  const zoneAt = (t) => R().geometry[layoutAt(t + 0.01)].zone || { x: 60, y: 120, w: 960, h: 860 };
  const seedOf = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 9973; };
  const fit = (c, s, font, maxW, size) => { for (let z = size; z > 24; z -= 4) { c.font = font.replace('$', z); if (c.measureText(s).width <= maxW) return z; } return 24; };
  const domReady = () => new Promise((r) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r) : r()));
  const clear = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(c.canvas.width / W, 0, 0, c.canvas.height / H, 0, 0); P.noShadow(c); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
  // slap + lift-off envelope for a piece that lands on t0 (reel s) and leaves at the window end
  function env(t, box, t0, pre = 3) {
    const s = P.slap(t, t0 - box.start, pre); if (!s) return null;
    const o = P.liftOff(t, box.end - box.start - 1 / 12, 2); if (!o) return null;
    return { s: s.s * o.s, lift: Math.max(s.lift, o.lift), k: s.k, dx: o.dx, dy: o.dy, moving: s.lift > 0 || o.lift > 0 };
  }

  // ---------------------------------------------------------------- page (whole reel, under the face)
  MG.scene('pcPage', { preload: P.base, draw(c) { clear(c); P.kraftPage(c, W, H); } });

  // ---------------------------------------------------------------- overlay (whole reel, over face + pieces)
  // tape on the face photo's top corners, the torn-sheet sweep in and out of `full` chapters, and the finish.
  function tape(c, x, y, w, rot, seed, t) {
    const [jx, jy, jr] = P.jit(seed, t, 1, 6);
    c.save(); c.translate(x + jx, y + jy); c.rotate(rot + jr);
    P.shadow(c, 0, 0.16); P.tornStrip(c, w, 46, seed, 4); c.fillStyle = 'rgba(232,222,196,.80)'; c.fill(); P.noShadow(c);
    c.globalAlpha = 0.18; c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) c.fillRect(-w / 2 + 6, -18 + i * 9, w - 12, 2);
    c.restore();
  }
  MG.scene('pcOverlay', {
    preload: P.base,
    draw(c, t) {
      clear(c);
      const L = layoutAt(t), g = R().geometry[L];
      if (g.face && !g.face.hide) {
        const f = g.face, cx = f.x + f.w / 2, cy = f.y + f.h / 2, a = (f.rot || 0) * DEG, [jx, jy, jr] = P.jit(7, t, 1.1, 6);
        const corner = (sx, sy) => { const x = sx * f.w / 2, y = sy * f.h / 2; return [cx + jx + x * Math.cos(a + jr) - y * Math.sin(a + jr), cy + jy + x * Math.sin(a + jr) + y * Math.cos(a + jr)]; };
        const [x1, y1] = corner(-1, -1), [x2, y2] = corner(1, -1);
        tape(c, x1 + 4, y1 + 6, 190, -38 * DEG + a, 31, t);
        tape(c, x2 - 4, y2 + 6, 190, 36 * DEG + a, 32, t);
      }
      // torn-sheet sweep around switches into / out of `full`: up over 2 steps, 1 held, off the top over 2
      const ls = R().layouts;
      for (let i = 1; i < ls.length; i++) {
        if (ls[i].layout !== 'full' && ls[i - 1].layout !== 'full') continue;
        const k = P.ks(t, ls[i].at); if (k < -2 || k > 2) continue;
        const y = [H * 0.55, H * 0.02, -60, -H * 0.55, -H * 1.1][k + 2];
        c.save(); c.translate(W / 2, y + H / 2 + 40); c.rotate(-2.5 * DEG);
        P.shadow(c, 0.8, 0.4); P.tornSheet(c, W + 200, H + 80, 40 + i, 18); c.fillStyle = P.PAT.news; c.fill(); P.noShadow(c);
        c.fillStyle = 'rgba(236,229,214,.55)'; c.fill(); c.restore();
        if (k === 0) P.flecks(c, [[W * 0.3, 60, -1, 1], [W * 0.7, 50, 1, 1]], 0, 300 + i, 8);
      }
      P.finish(c, t, W, H);
    },
  });

  // ---------------------------------------------------------------- cutout: halftone sticker with scissor rim
  // row: {src, label?, w? (fraction of zone width), x?, y? (zone fractions), rot? (deg), at, shape? 'cut'|'rect'}
  const cut = new Map();                                    // element id → baked piece
  MG.scene('pcCutout', {
    async preload() {
      await P.base(); await domReady();
      for (const el of document.querySelectorAll('.mg[data-mg-scene="pcCutout"]')) {
        const row = JSON.parse(el.dataset.mgRow || '{}');
        if (!row.src) continue;
        // silhouette from the background remover if it found a subject; else a white-background key; else the photo
        let img = await P.load(row.src), silhouette = false;
        if (row.shape !== 'rect') {
          const share = P.alphaShare(img);
          if (share > 0.08 && share < 0.9) silhouette = true;
          else {
            if (row.photo && row.photo !== row.src) img = await P.load(row.photo);
            const k = P.keyWhite(img); if (k) { img = k; silhouette = true; }
          }
        } else if (row.photo) img = await P.load(row.photo);
        const src = silhouette ? P.trim(img) : img;
        const zw = 960, maxW = zw * (row.w || (silhouette ? 0.7 : 0.82)), maxH = 620 * (row.h || 1);
        const s = Math.min(maxW / src.width, maxH / src.height), w = src.width * s, h = src.height * s;
        const ht = P.halftone(src, w, h, row.mode || 'cmyk');
        let piece;
        if (silhouette) {                                      // keep the cut-out's alpha, then the paper-white rim
          const m = P.off(w, h), mx = m.getContext('2d'); mx.drawImage(src, 0, 0, w, h); mx.globalCompositeOperation = 'source-in'; mx.drawImage(ht, 0, 0);
          piece = P.rimmed(m, 7);
        } else {                                               // a clipped photo: cut quad, white border
          const pad = 16, seed = seedOf(row.id || row.src);
          piece = P.off(w + pad * 2 + 12, h + pad * 2 + 12); const x = piece.getContext('2d'); x.translate(piece.width / 2, piece.height / 2);
          P.cutQuad(x, w + pad * 2, h + pad * 2, seed, 6); x.fillStyle = '#F4EFE4'; x.fill();
          x.save(); P.cutQuad(x, w, h, seed + 3, 3); x.clip(); x.drawImage(ht, -w / 2, -h / 2); x.restore();
        }
        cut.set(el.id, piece);
      }
      return {};
    },
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), e = env(t, box, row.at ?? box.start + 0.3); if (!e) return;
      const id = seedOf(row.id || row.src), piece = cut.get(row.id); if (!piece) return;
      const cx = z.x + z.w * (row.x ?? 0.5), cy = z.y + z.h * (row.y ?? 0.52), rot = (row.rot ?? (P.hash(id, 3) * 2 - 1) * 6) * DEG;
      P.piece(c, piece, cx + 30 * e.lift + e.dx, cy - 40 * e.lift + e.dy, { s: e.s, rot, lift: e.lift, id, t, ...P.boil(e.moving) });
      if (e.k >= 0 && e.k < 2) P.flecks(c, [[cx - piece.width * 0.4, cy + piece.height * 0.4, -1, 0.4], [cx + piece.width * 0.4, cy + piece.height * 0.35, 1, 0.3], [cx, cy - piece.height * 0.45, 0, -1]], e.k, id, 7);
      if (row.label) {                                         // typed label strip under the piece, 2 steps later
        const el = env(t, box, (row.at ?? box.start + 0.3) + 2 / 12, 2); if (!el) return;
        const [jx, jy, jr] = P.jit(id + 5, t, el.moving ? 2 : 1, el.moving ? 12 : 6);
        c.save(); c.translate(cx + 40 + jx + el.dx, cy + piece.height / 2 + 6 + jy + el.dy); c.rotate(-3 * DEG + jr); c.scale(el.s, el.s);
        c.font = '400 56px "Bebas Neue"'; c.letterSpacing = '3px'; const tw = c.measureText(row.label.toUpperCase()).width;
        P.shadow(c, el.lift); P.tornStrip(c, tw + 56, 74, id + 6, 8); c.fillStyle = '#16130F'; c.fill(); P.noShadow(c);
        c.fillStyle = '#F2ECDF'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(row.label.toUpperCase(), 0, 3); c.restore();
      }
    },
  });

  // ---------------------------------------------------------------- headline: constructivist ransom words on a red bar
  // row: {text, at, y? (zone fraction), page? 'red'} — words slap on 2 steps apart, stepping down a −8° diagonal.
  MG.scene('pcHeadline', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), t0 = row.at ?? box.start + 0.3, id = seedOf(row.id || row.text);
      if (row.page === 'red') { const e = env(t, box, box.start + 1 / 12, 2); if (e) { c.save(); c.translate(W / 2 + e.dx, H / 2 + 120 * e.lift + e.dy); c.rotate(-1.5 * DEG); P.shadow(c, e.lift, 0.4); P.tornSheet(c, W + 160, H + 200, id, 16); c.fillStyle = P.PAT.red; c.fill(); c.restore(); P.noShadow(c); } }
      const words = String(row.text).toUpperCase().split(/\s+/).filter(Boolean);
      const lines = []; let cur = [];
      for (const w of words) { cur.push(w); if (cur.join(' ').length >= 7 || w.length >= 6) { lines.push(cur.join(' ')); cur = []; } }
      if (cur.length) lines.push(cur.join(' '));
      const n = lines.length, lh = Math.min(200, z.h * 0.8 / n), y0 = z.y + z.h * (row.y ?? 0.42) - (n - 1) * lh / 2;
      // the red bar behind, slapped one step before the first word
      const eb = env(t, box, t0 - 1 / 12, 2);
      if (eb) { const [jx, jy, jr] = P.jit(id + 1, t, 1, 6); c.save(); c.translate(W / 2 + jx + eb.dx, y0 + (n - 1) * lh / 2 + jy + eb.dy); c.rotate(-8 * DEG + jr); c.scale(eb.s, eb.s);
        P.shadow(c, eb.lift); P.tornStrip(c, W * 1.3, 96 + n * 40, id + 2, 10); c.fillStyle = row.page === 'red' ? '#16130F' : P.PAT.red; c.fill(); c.restore(); P.noShadow(c); }
      const STY = [['#16130F', '#F2ECDF'], [P.PAT.news, '#16130F'], ['#F2ECDF', '#D2261C'], [P.PAT.red, '#F2ECDF']];
      lines.forEach((ln, i) => {
        const e = env(t, box, t0 + i * 2 / 12, 2); if (!e) return;
        const [bg, fg] = STY[(i + (id & 1)) % STY.length];
        const size = fit(c, ln, '400 $px "Anton"', z.w * 0.8, Math.round(lh * 0.72));
        c.font = `400 ${size}px "Anton"`; const tw = c.measureText(ln).width;
        const x = W / 2 + (i - (n - 1) / 2) * 40, y = y0 + i * lh;
        P.chip(c, e, ln, c.font, bg, fg, tw + 50, size * 1.18, id + 10 + i, (i % 2 ? 3 : -5) * DEG, x + 30 * e.lift + e.dx, y - 40 * e.lift + e.dy, t);
        if (e.k >= 0 && e.k < 2) P.flecks(c, [[x - tw / 2, y + size * 0.5, -1, 0.5], [x + tw / 2, y + size * 0.5, 1, 0.5]], e.k, id + 20 + i, 5);
      });
    },
  });

  // ---------------------------------------------------------------- clipping: newsprint scrap with highlighted phrases
  // row: {text (the speaker's words), label?, marks[{phrase, at}], at, y?}
  MG.scene('pcClipping', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), t0 = row.at ?? box.start + 0.3, id = seedOf(row.id || row.text), e = env(t, box, t0, 3); if (!e) return;
      const w = z.w * 0.9, size = 50, lh = 66;
      c.font = `900 ${size}px "Playfair Display"`;
      const words = String(row.text).split(/\s+/), lines = []; let cur = '';
      for (const wd of words) { const tt = cur ? cur + ' ' + wd : wd; if (cur && c.measureText(tt).width > w - 90) { lines.push(cur); cur = wd; } else cur = tt; }
      if (cur) lines.push(cur);
      const head = row.label ? 74 : 0, h = head + lines.length * lh + 70;
      const cx = z.x + z.w / 2, cy = z.y + z.h * (row.y ?? 0.5), [jx, jy, jr] = P.jit(id, t, e.moving ? 2 : 1.1, e.moving ? 12 : 6);
      c.save(); c.translate(cx + 30 * e.lift + jx + e.dx, cy - 40 * e.lift + jy + e.dy); c.rotate((row.rot ?? -2.5) * DEG + jr); c.scale(e.s, e.s);
      P.shadow(c, e.lift); P.tornStrip(c, w, h, id, 12); c.fillStyle = P.PAT.news; c.fill(); P.noShadow(c);
      c.fillStyle = 'rgba(238,231,216,.86)'; c.fill();
      let y = -h / 2 + 46;
      if (row.label) { c.font = '400 54px "Anton"'; c.fillStyle = '#16130F'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.letterSpacing = '4px'; c.fillText(row.label.toUpperCase(), 0, y + 18);
        c.fillRect(-w / 2 + 50, y + 34, w - 100, 4); c.letterSpacing = '0px'; y += head; }
      c.font = `900 ${size}px "Playfair Display"`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      // highlighter swipes: each mark appears on its `at`, wiping left → right over 3 steps
      lines.forEach((ln, i) => {
        const lx = -w / 2 + 45, ly = y + i * lh + size * 0.8;
        for (const m of row.marks || []) {
          const at = ln.toLowerCase().indexOf(String(m.phrase).toLowerCase()); if (at < 0) continue;
          const k = P.ks(t, (m.at ?? t0) - box.start); if (k < 0) continue;
          const x0 = lx + c.measureText(ln.slice(0, at)).width - 6, ww = c.measureText(ln.slice(at, at + m.phrase.length)).width + 12;
          c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(242,196,48,.95)';
          c.beginPath(); c.moveTo(x0, ly - size * 0.72); c.lineTo(x0 + ww * Math.min(1, (k + 1) / 3), ly - size * 0.78); c.lineTo(x0 + ww * Math.min(1, (k + 1) / 3) + 4, ly + 10); c.lineTo(x0 - 3, ly + 13); c.closePath(); c.fill(); c.restore();
        }
        c.fillStyle = '#16130F'; c.fillText(ln, lx, ly);
      });
      c.restore();
    },
  });

  // ---------------------------------------------------------------- hand: the engraved ☞ slides in and taps a point
  // row: {x, y (zone fractions of the fingertip), from? 'left'|'right', at}
  MG.scene('pcHand', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), t0 = row.at ?? box.start + 0.5, km = P.ks(t, t0 - box.start), id = seedOf(row.id || 'hand');
      if (km < -2) return;
      const end = P.ks(t, box.end - box.start - 3 / 12); if (end > 2) return;
      const right = row.from === 'right', tx = z.x + z.w * (row.x ?? 0.5), ty = z.y + z.h * (row.y ?? 0.5);
      const PATH = [[-560, 40], [-180, 12], [-30, 0], [0, 0]], p = PATH[P.clamp(km + 2, 0, 3)], q = end >= 0 ? [-[0, 180, 560][end], -[0, 20, 60][end]] : [0, 0];
      const poke = (km === 2 || km === 5) ? 22 : 0;
      const m = right ? -1 : 1;
      c.save(); if (right) { c.translate(2 * tx, 0); c.scale(-1, 1); }
      P.piece(c, P.I.maniR, tx + p[0] + q[0] + poke, ty + p[1] + q[1], { ax: P.I.maniTip[0], ay: P.I.maniTip[1], rot: -0.04, s: row.s ?? 0.62, lift: km < 1 || end >= 0 ? 0.5 : 0, id, t, ...P.boil(km < 1) });
      c.restore();
      if (poke) P.flecks(c, [[tx, ty, m, -0.5]], 0, id + 1, 3);
    },
  });
})();
