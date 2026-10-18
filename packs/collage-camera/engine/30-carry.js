// grid-collage: carries across chapter boundaries (window.MG scene 'gcCarry', one whole-reel canvas above the
// chapters). A chapter's `carry` (storyboard) names the row of the chapter before it that survives the boundary;
// compose.mjs passes them as window.REEL.carries [{at, from, move, until?, slot?}]. The source object holds still
// at its chapter's end (20-object.js → carriedOut); this layer takes it from exactly that rest rect (GCO.restGeom,
// the same pure function the object scene uses) so the hand-off is pixel-continuous, on the 12 fps step:
//
//   hop   the object hops into a corner slot as a small sticker (with its label) and stays until `until` —
//         later carries fill the next slots, so a beat's examples collect along the top (MOV.hop + impact)
//   iris  a yellow disc opens from the object until it covers the page on the boundary, then drains as a ring
//         from the page centre, revealing the next beat (MOV.iris)
//
// The idea ("carry, don't replace": something on screen survives every boundary) is from onetake's docs; the code
// is this pack's own, on the shared move library (pipeline/lib/motion.js → window.MOV).
(() => {
  const P = window.GCC, O = () => window.GCO, M = () => window.MOV, { DEG } = P;
  const W = 1080, H = 1920, STEP = 1 / 12;
  const R = () => window.REEL;
  const q = (t) => Math.floor(t * 12 + 1e-4) / 12;          // the 12 fps drawing this frame belongs to
  const clear = (c) => window.GCAM.clear(c);   // through the camera (01-cam.js)
  // rows are canvases (a chapter div may share the id, so look for the canvas)
  const canvasOf = (id) => document.querySelector(`canvas[id="${CSS.escape(id)}"]`);
  const rowOf = (id) => { const el = canvasOf(id); try { return el ? JSON.parse(el.dataset.mgRow) : null; } catch { return null; } };
  const chapterOf = (id) => canvasOf(id)?.closest('[data-ch-start]') || canvasOf(id)?.closest('[data-start][data-duration]');

  MG.scene('gcCarry', {
    async preload() { await P.base(); return {}; },
    async prepare() {
      const st = { items: [] };
      // window.REEL can land after prepare() starts (flaky 'reading carries' in hyperframes check): wait up to 2 s
      for (let i = 0; !R() && i < 100; i++) await new Promise((r) => setTimeout(r, 20));
      for (const cy of R()?.carries || []) {
        if (cy.move === 'board') continue;                       // the evidence board carries itself (40-setpieces.js)
        const row = rowOf(cy.from);
        if (!row?.src) { console.warn('gcCarry: no source row', cy.from); continue; }
        try {
          const obj = P.rimmed(P.trim(await P.load(row.src)), row.rim ?? 7);
          const ch = chapterOf(cy.from), start = ch ? Number(ch.dataset.chStart ?? ch.dataset.start) : cy.at - 1, cell = canvasOf(cy.from)?.dataset.cell;
          st.items.push({ ...cy, row, obj, srcStart: start, cell: cell != null ? +cell : null });
        } catch (e) { console.warn('gcCarry:', e.message); }
      }
      // slots fill in order among hop carries that overlap in time
      const hops = st.items.filter((x) => x.move === 'hop').sort((a, b) => a.at - b.at);
      hops.forEach((x, i) => { x.slot ??= hops.filter((y, j) => j < i && (y.until ?? y.at + 2) > x.at).length; });
      return st;
    },
    draw(c, t, _row, _box, _s, est) {
      clear(c);
      const st = est || { items: [] }, Mv = M(), G = O();
      if (!Mv || !G) return;
      const tq = q(t);
      for (const it of st.items) {
        const z = G.zoneAt(it.srcStart), full = G.layoutAt(it.srcStart + 0.01) === 'full', id = G.seedOf(it.row.id || it.row.src);
        const g0 = G.restGeom(it.row, it.obj, z, full, id);
        // collage-camera: the rest rect is on the table — take it from where the camera shows it when the carry starts
        let g = g0;
        if (window.GCAM?.on() && it.cell != null) { const cl = window.GCAM.cell(it.cell), Mx = window.GCAM.matrix(Math.min(tq, it.at), cl.x, cl.y), [px, py] = window.GCAM.project(Mx, g0.cx, g0.cy), zz = Math.hypot(Mx[0], Mx[1]); g = { ...g0, cx: px, cy: py, sc: g0.sc * zz, ow: g0.ow * zz, oh: g0.oh * zz }; }
        if (it.move === 'hop') drawHop(c, t, tq, it, g, id, Mv);
        else if (it.move === 'iris') drawIris(c, tq, it, g, Mv);
      }
    },
  });

  // ---- hop: rest rect → corner slot sticker, held until `until`, then flips away
  function drawHop(c, t, tq, it, g, id, Mv) {
    const dur = it.dur ?? 0.5, until = it.until ?? it.at + 2.5;
    if (tq < it.at || tq >= until + 4 * STEP) return;
    // slots: the zone's two top corners, then inwards (clear of a hand coming down the middle)
    const z = window.GCO.zoneAt(it.at), size = 172, col = [0, 3, 1, 2][it.slot % 4], sx = z.x + 40 + size / 2 + col * ((z.w - 80 - size) / 3), sy = z.y + 14 + size / 2;
    const s1 = size / Math.max(g.ow, g.oh);
    const h = Mv.hop(tq, it.at, it.at + dur, { x: g.cx, y: g.cy }, { x: sx, y: sy }, { height: 220, curve: Mv.ease.cubicInOut });
    const k = Mv.ease.cubicInOut(Mv.seg(tq, it.at, it.at + dur));
    const s = g.sc * Mv.lerp(1, s1, k);                      // from the rest size (g.sc) to the slot size
    const imp = Mv.impact(tq, it.at + dur, { decay: 10, omega: 28, sq: 0.16 });
    const fl = P.cardFlip(P.ks(t, until), true);
    if (!fl) return;
    const moving = !h.landed || (fl && fl.moving);
    const [jx, jy, jr] = P.jit(id + 31, t, moving ? 2 : 1.3, 12);
    c.save(); c.translate(h.x + jx, h.y + jy); c.rotate(Mv.lerp(0, (it.slot % 2 ? 4 : -4) * DEG, k) + jr + (fl.rot || 0));
    c.scale(s * imp.sx * (fl.sx ?? 1), s * imp.sy);
    P.shadow(c, moving ? 0.5 : 0.12, 0.3);
    c.drawImage(it.obj, -it.obj.width / 2, -it.obj.height / 2);
    c.restore(); P.noShadow(c);
    // its label rides along once landed, as a small strip under the sticker
    if (it.row.label && h.landed) {
      const txt = String(it.row.label).toUpperCase();
      c.save(); c.translate(sx + jx * 0.5, sy + size / 2 + 26); c.rotate((it.slot % 2 ? 2 : -2.5) * DEG); c.scale(fl.sx ?? 1, 1);
      c.font = '400 38px "Bebas Neue"'; c.letterSpacing = '2px'; const tw = c.measureText(txt).width;
      P.tornStrip(c, tw + 34, 52, id + 41, 5); c.fillStyle = P.YEL; c.fill();
      c.fillStyle = '#141414'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 2); c.restore();
    }
  }

  // ---- iris: open from the object to cover the page on the boundary, then drain from the centre
  function drawIris(c, tq, it, g, Mv) {
    const dIn = it.dur ?? 0.42, dOut = it.durOut ?? 0.42;
    if (tq < it.at - dIn || tq >= it.at + dOut) return;
    c.save(); c.fillStyle = P.YEL;
    if (tq < it.at) {
      const r = Mv.iris(tq, it.at - dIn, it.at - STEP, g.cx, g.cy, W, H, { curve: Mv.ease.expoIn }).r;
      c.beginPath(); c.arc(g.cx, g.cy, Math.max(1, r), 0, Math.PI * 2); c.fill();
    } else {
      // a hole opens from the page centre: the next beat shows through, the yellow drains to the edges
      const r = Mv.iris(tq, it.at, it.at + dOut, W / 2, H * 0.42, W, H, { curve: Mv.ease.expoOut }).r;
      c.beginPath(); c.rect(0, 0, W, H); c.arc(W / 2, H * 0.42, Math.max(1, r), 0, Math.PI * 2, true); c.fill('evenodd');
    }
    c.restore();
  }
})();
