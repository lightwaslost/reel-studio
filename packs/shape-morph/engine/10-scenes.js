// shape-morph scenes (window.MG), built on SMC (engine/00-morph-core.js, lifted from mg-styles-15 08-morph).
// ONE hero shape runs through the whole reel: every chapter's scene enters as the shape the previous scene ended
// on, morphs A → circle → B onto the word that names each noun (land = the item's `at`), squashes on contact,
// and floods a new colour field from the hero's centre. Pure in t: the chain is derived from the page's rows.
(() => {
  const S = window.SMC, { clamp, lerp, EM, EO, EIO, deg } = S;
  const C = { ink: '#16151B', cream: '#F4EEE3', mari: '#FFB627', verm: '#FF4F2B', ultra: '#2438E8' };
  // field / hero pairs, cycled one step per landed beat across the reel (hero never matches the field it
  // flies over, before or after the wipe)
  const PAIRS = [[C.cream, C.ink], [C.mari, C.verm], [C.verm, C.cream], [C.ultra, C.cream], [C.ink, C.mari], [C.cream, C.verm]];
  const pair = (g) => PAIRS[((g % 6) + 6) % 6];
  const inkOn = (field) => (field === C.cream || field === C.mari ? C.ink : C.cream);
  const shapes = new Map();       // 'circle' | 'icon:<name>' → shape
  shapes.set('circle', S.circleShape(0.4));
  let GL = null;

  // ---------------------------------------------------------------- preload: icons + glyphs named by the page
  let PRE = null;
  const preload = () => PRE || (PRE = (async () => {
    if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r));
    await Promise.all([document.fonts.load('600 60px Outfit'), document.fonts.load('700 120px Outfit'), document.fonts.load('500 26px Outfit')]);
    GL = await (await fetch(MG.url('glyphs.json'))).json();
    const names = new Set();
    for (const el of document.querySelectorAll('canvas.mg[data-mg-row]')) {
      const row = JSON.parse(el.dataset.mgRow);
      for (const it of row.items || []) if (it.icon) names.add(it.icon);
      if (row.icon) names.add(row.icon);
    }
    await Promise.all([...names].map(async (n) => {
      const txt = await (await fetch(MG.url('icons/' + n + '.svg'))).text();
      const doc = new DOMParser().parseFromString(txt, 'image/svg+xml');
      const ds = [...doc.querySelectorAll('path')].map((p) => p.getAttribute('d')).filter(Boolean);
      if (!ds.length) throw new Error('icon ' + n + ' has no paths');
      shapes.set('icon:' + n, S.shapeFromPaths(ds, 256));
    }));
    return {};
  })());

  // ---------------------------------------------------------------- the reel-wide chain
  // Each row's beats: [{key, label, sub?, at}] (absolute s). The chain gives every row its entry shape and the
  // global beat index g0 its first beat takes (palette cycling).
  const beatsOf = (row) => {
    if (row.type === 'wipe') return [{ key: 'icon:' + row.icon, at: row.at, title: row.text, sub: row.sub, subAt: row.subAt }];
    if (row.type === 'stat') return [{ key: 'glyphs', at: row.at, label: row.label }];
    return (row.items || []).map((it) => ({ key: 'icon:' + it.icon, at: it.at, label: it.label }));
  };
  let CHAIN = null;
  function chain() {
    if (CHAIN) return CHAIN;
    CHAIN = new Map();
    const rows = [...document.querySelectorAll('canvas.mg[data-mg-row]')].map((el) => {
      const ch = el.closest('[data-start][data-duration]'); return { row: JSON.parse(el.dataset.mgRow), start: ch ? +ch.dataset.start : 0 };
    }).sort((a, b) => a.start - b.start);
    let key = null, g = 0;
    for (const { row } of rows) {
      const beats = beatsOf(row);
      CHAIN.set(row.id, { entry: key, g0: g });
      g += beats.length;
      key = row.type === 'stat' ? 'circle' : beats.length ? beats[beats.length - 1].key : key;
    }
    return CHAIN;
  }

  // ---------------------------------------------------------------- hero timeline (local time)
  // Returns {shape parts, M, fill, sweep} for the hero at local t, given beats with local land times.
  function heroAt(t, beats, entry, g0, C0, Spx) {
    const n = beats.length;
    const keyAt = (i) => (i < 0 ? entry || 'circle' : beats[i].key);
    // morph windows: land on L_i, length ≤ 0.62 s, never before the previous land + 0.12 s
    const win = beats.map((b, i) => { const prev = i ? beats[i - 1].L : -1; const d = Math.max(0.3, Math.min(0.62, b.L - Math.max(0.05, prev + 0.12))); return { t0: b.L - d, t1: b.L, d }; });
    let i = -1; for (let k = 0; k < n; k++) if (t >= win[k].t0) i = k;          // the beat being morphed to / held
    const fillOf = (k) => pair(g0 + k)[1];
    // pop-in for the very first scene (no entry shape): a dot grows into the circle before the first morph
    let pop = 1; if (!entry) pop = EO(clamp((t - 0.05) / 0.32));
    let parts, fill = fillOf(i < 0 ? -1 : i), sweep = null, pos = C0, rot = 0, k = 1, phi = Math.PI / 2, q = 0, uni = 0, piv = [0, 0];
    const sh = (key) => S_(key);
    if (i >= 0 && t < win[i].t1 && keyAt(i - 1) !== keyAt(i)) {
      const w = win[i], u = S.cushion(clamp((t - w.t0) / w.d), w.d), g = EM(u);
      const A = sh(keyAt(i - 1)), B = sh(keyAt(i));
      parts = S.blend(A, B, u);
      const side = i % 2 ? 1 : -1, ctrl = [C0[0] + side * 0.2 * Spx, C0[1] - 0.26 * Spx];
      pos = S.qbez(C0, ctrl, C0, g);
      const p2 = S.qbez(C0, ctrl, C0, Math.min(1, g + 0.02)), p1 = S.qbez(C0, ctrl, C0, Math.max(0, g - 0.02));
      if (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) > 0.5) phi = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      rot = side * 16 * deg * Math.sin(Math.PI * g);
      k = 1 + 0.13 * Math.sin(Math.PI * g);                                       // 10–15 % stretch along the path
      fill = fillOf(i - 1);
      if (fillOf(i - 1) !== fillOf(i)) sweep = { to: fillOf(i), p: clamp((u - 0.08) / 0.37), dir: phi };
      piv = [0, B.bottom];
    } else {
      const key = keyAt(i), A = sh(key); parts = A; piv = [0, A.bottom];
      if (i >= 0) { const tau = t - win[i].t1 + 2 / 30; q = S.impactQ(tau, keyAt(i - 1) === key ? 0 : 0.12); if (keyAt(i - 1) === key) uni = S.impactQ(tau, 0.06); }
      rot = 1.2 * deg * Math.sin(2 * Math.PI * t / 3.4);                          // the hold breathes
    }
    const M = S.makeM(pos, rot, Spx * pop * (1 + uni), phi, k, q, piv);
    return { parts, M, fill, sweep, i, win };
  }
  const S_ = (key) => { const s = shapes.get(key); if (!s) throw new Error('missing shape ' + key); return s; };

  // ---------------------------------------------------------------- fields + labels
  function fields(ctx, t, beats, g0, W, H, C0, Spx) {
    let base = pair(g0 - 1)[0];
    ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < beats.length; k++) {
      const b = beats[k], t0 = b.L - 0.1, r = S.bloomR(t, t0, t0 + 0.6, C0, 0.3 * Spx, W, H);
      if (!r) continue; const c = pair(g0 + k)[0];
      if (r === Infinity) { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); base = c; continue; }
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(C0[0], C0[1], r, 0, 2 * Math.PI); ctx.fill();
    }
  }
  // The field colour under point p at time t (for text colour).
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
  // The film's caption UI: index + label; the new one rises 46 px into place while the old one leaves upward.
  function labels(ctx, t, beats, W, H, colAt) {
    const x = Math.round(W * 0.08), y = Math.round(H * 0.86), n = beats.length;
    let i = -1; for (let k = 0; k < n; k++) if (t >= beats[k].L - 0.05) i = k;
    if (i < 0) return;
    const p = clamp((t - (beats[i].L - 0.05)) / 0.36), e = EM(p);
    ctx.save(); ctx.beginPath(); ctx.rect(0, y - 220, W, 300); ctx.clip();
    const draw = (k, dy, al) => {
      if (al <= 0.001 || !beats[k].label) return; const col = colAt([x, y - 30]);
      ctx.globalAlpha = al; ctx.fillStyle = col; ctx.textBaseline = 'alphabetic';
      ctx.font = '600 60px Outfit'; ctx.letterSpacing = '0px';
      const lines = wrapText(ctx, beats[k].label, W - 2 * x - 120).slice(0, 2), top = y - 30 - (lines.length - 1) * 66;
      lines.forEach((ln, j) => ctx.fillText(ln, x, top + j * 66 + dy));
      ctx.font = '500 26px Outfit'; ctx.letterSpacing = '2px';
      ctx.fillText(String(k + 1).padStart(2, '0'), x, top - 62 + dy);
      ctx.globalAlpha = al * 0.45; ctx.fillText('/' + String(n).padStart(2, '0'), x + 40, top - 62 + dy); ctx.globalAlpha = al;
    };
    if (i > 0 && p < 1) { draw(i - 1, -46 * e, 1 - e); draw(i, 46 * (1 - e), e); } else draw(i, 46 * (1 - e), i === 0 ? e : 1);
    // progress: n dots, the active one stretches into a capsule
    if (n > 1) { const act = i - 1 + (i === 0 ? 1 : e); let xr = W - x; const yd = y - 100; ctx.globalAlpha = 1; ctx.fillStyle = colAt([xr, yd]);
      for (let k = n - 1; k >= 0; k--) { const wgt = Math.max(0, 1 - Math.abs(k - act)), len = 22 * EM(wgt), r = 5;
        ctx.globalAlpha = 0.3 + 0.7 * wgt; ctx.beginPath(); ctx.arc(xr - len, yd, r, Math.PI / 2, 3 * Math.PI / 2); ctx.arc(xr, yd, r, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fill(); xr -= len + 20; } }
    ctx.restore();
  }
  const setup = (ctx, box) => { const W = box.w, H = box.h, dpr = ctx.canvas.width / W; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; return { W, H }; };
  const localBeats = (row, box) => beatsOf(row).map((b) => ({ ...b, L: (Number.isFinite(b.at) ? b.at : box.start + 0.8) - box.start }));

  // ---------------------------------------------------------------- morph: the icon chain (chain layout panel)
  // row: {items[{icon, label, at}]}
  MG.scene('smMorph', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const C0 = [W / 2, H * 0.40], Spx = Math.min(W, H) * 0.44;
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const h = heroAt(t, beats, info.entry, info.g0, C0, Spx);
      S.fillShape(ctx, h.parts, h.M, h.fill, h.sweep);
      labels(ctx, t, beats, W, H, (p) => inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, p)));
    },
  });

  // ---------------------------------------------------------------- wipe: full-frame chapter card
  // row: {icon, text, sub?, at, subAt?}. The hero lands on `at` as the icon, the field floods, the title rises.
  MG.scene('smWipe', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const C0 = [W / 2, H * 0.27], Spx = W * 0.46;
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const h = heroAt(t, beats, info.entry, info.g0, C0, Spx);
      S.fillShape(ctx, h.parts, h.M, h.fill, h.sweep);
      const b = beats[0], ink = inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, [W / 2, H * 0.6]));
      // title: rises out of a baseline mask on the land, the sub-line follows
      const rise = (t0, y, size, weight, text, maxLines) => {
        const p = clamp((t - t0) / 0.42); if (p <= 0) return 0; const e = EM(p);
        ctx.save(); ctx.font = `${weight} ${size}px Outfit`; ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.letterSpacing = weight >= 700 ? '-2px' : '0px';
        const lines = wrapText(ctx, text, W * 0.86).slice(0, maxLines), lh = size * 1.02;
        lines.forEach((ln, j) => { const yy = y + j * lh; ctx.save(); ctx.beginPath(); ctx.rect(0, yy - size * 1.05, W, size * 1.32); ctx.clip(); ctx.fillText(ln, W / 2, yy + size * 1.1 * (1 - e)); ctx.restore(); });
        ctx.restore(); return lines.length * lh;
      };
      ctx.font = '700 132px Outfit';
      const big = wrapText(ctx, String(b.title || '').toUpperCase(), W * 0.86).length > 1 ? 112 : 132;
      const th = rise(b.L + 0.08, H * 0.50, big, 700, String(b.title || '').toUpperCase(), 2);
      if (b.sub) rise((Number.isFinite(b.subAt) ? b.subAt - box.start : b.L + 0.5), H * 0.50 + th + 16, 46, 500, b.sub, 2);
    },
  });

  // ---------------------------------------------------------------- stat: a number / word the speaker said
  // row: {value, label?, at}. The hero folds into the circle, the circle buds one disc per character, and each
  // disc morphs into its Outfit glyph on its slot (2-frame stagger); the label rises below.
  const glyphCache = new Map();
  function glyphShapes(value, W, H) {
    const k = value + '|' + W + 'x' + H; if (glyphCache.has(k)) return glyphCache.get(k);
    const chars = [...String(value).toUpperCase()].filter((ch) => GL.glyphs[ch] || ch === ' ');
    const adv = (ch) => (ch === ' ' ? GL.upm * 0.28 : GL.glyphs[ch].adv);
    const total = chars.reduce((a, ch) => a + adv(ch), 0) - 10 * (chars.length - 1);
    const s = Math.min((W * 0.84) / total, (H * 0.30) / (GL.upm * 0.7)), base = H * 0.40 + GL.upm * 0.7 * s / 2;
    let x = W / 2 - (total * s) / 2; const out = [];
    for (const ch of chars) {
      if (ch !== ' ') {
        const g = GL.glyphs[ch], cs = g.contours.map((c) => c.map(([gx, gy]) => [x + gx * s, base - gy * s]));
        let oi = 0; g.areas.forEach((a, i) => { if (Math.abs(a) > Math.abs(g.areas[oi])) oi = i; });
        const ordered = [cs[oi], ...cs.filter((_, i) => i !== oi)];
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [px, py] of cs[oi]) { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
        const sh = S.fromContours(ordered, 1, 4);
        out.push({ shape: sh, pos: [(x0 + x1) / 2, (y0 + y1) / 2] });
      }
      x += (adv(ch) - 10) * s;
    }
    glyphCache.set(k, out); return out;
  }
  MG.scene('smStat', {
    preload,
    draw(ctx, t, row, box) {
      const { W, H } = setup(ctx, box), info = chain().get(row.id), beats = localBeats(row, box);
      const C0 = [W / 2, H * 0.40], Spx = Math.min(W, H) * 0.44, L = beats[0].L;
      fields(ctx, t, beats, info.g0, W, H, C0, Spx);
      const fillA = pair(info.g0 - 1)[1], fillB = pair(info.g0)[1];
      const tFold = L - 0.75, tSplit = L - 0.28;
      if (t < tSplit) {                                                               // hero → circle
        const A = S_(info.entry || 'circle'), u = S.cushion(clamp((t - tFold) / 0.45), 0.45), g = EM(u);
        const parts = info.entry && info.entry !== 'circle' ? S.blend(A, S_('circle'), u) : S_('circle');
        const pop = info.entry ? 1 : EO(clamp((t - 0.05) / 0.32));
        S.fillShape(ctx, parts, S.makeM(C0, 0, Spx * pop * (1 - 0.35 * g), Math.PI / 2, 1, 0, [0, 0]), fillA, null);
      } else {
        const gs = glyphShapes(row.value, W, H), r0 = 0.4 * Spx * 0.65;
        gs.forEach((gl, j) => {
          const t0 = tSplit + j * (2 / 30), d = 0.5, u = S.cushion(clamp((t - t0) / d), d), g = EM(u);
          const circle = { body: S.circ(0, 0, r0 / Math.max(1, gs.length * 0.6), S.NB), inners: [] };
          const parts = u < 1 ? S.blend(circle, gl.shape, u) : gl.shape;
          const ctrl = [lerp(C0[0], gl.pos[0], 0.5), Math.min(C0[1], gl.pos[1]) - 0.18 * H];
          const pos = S.qbez(C0, ctrl, gl.pos, g);
          const p2 = S.qbez(C0, ctrl, gl.pos, Math.min(1, g + 0.02)), p1 = S.qbez(C0, ctrl, gl.pos, Math.max(0, g - 0.02));
          const phi = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
          const q = S.impactQ(t - (t0 + d) + 2 / 30, 0.1);
          const M = S.makeM(pos, 12 * deg * Math.sin(Math.PI * g) * (j % 2 ? 1 : -1), 1, phi, 1 + 0.13 * Math.sin(Math.PI * g), q, [0, gl.shape.bottom]);
          S.fillShape(ctx, parts, M, u < 0.5 ? fillA : fillB, u >= 0.08 && u < 0.5 ? { to: fillB, p: clamp((u - 0.08) / 0.37), dir: phi } : null);
        });
      }
      labels(ctx, t, beats.map((b) => ({ ...b, L: b.L + 0.2 })), W, H, (p) => inkOn(fieldAt(t, beats, info.g0, C0, Spx, W, H, p)));
    },
  });
})();
