// grid-collage scenes (window.MG). Built on GCC (engine/00-gccore.js, lifted from mg-styles-15 demos/06-collage
// @49052d80, MIT). Pieces move on a 12 fps step, rest with a 12 fps boil (±1.3 px), slap onto the page on their
// `at` (squash + collapsing shadow + paper flecks) and are lifted off by the hand at the chapter's end.
// Canvases are full frame (1080 × 1920, transparent); each row draws in its layout's `zone` (pack.json).
(() => {
  const P = window.GCC, M = window.GCM, { DEG } = P;
  const W = 1080, H = 1920;
  const R = () => window.REEL;
  const layoutAt = (t) => { if (window.GCAM?.cur?.layout) return window.GCAM.cur.layout; let cur = R().layouts[0].layout; for (const l of R().layouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };
  const zoneAt = (t) => window.GCAM?.cur?.zone || R().geometry[layoutAt(t + 0.01)].zone || { x: 60, y: 220, w: 880, h: 590 };
  // a layout's zone before the chapter's time is known (prepare): sizes pieces for the box they will land in
  const zoneOf = (full) => R()?.geometry?.[full ? 'full' : 'split']?.zone || { x: 60, y: 220, w: 880, h: 590 };
  const seedOf = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 9973; };
  const fit = (c, s, font, maxW, size) => { for (let z = size; z > 24; z -= 4) { c.font = font.replace('$', z); if (c.measureText(s).width <= maxW) return z; } return 24; };
  const domReady = () => new Promise((r) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r) : r()));
  const clear = (c) => window.GCAM.clear(c);   // through the camera (01-cam.js)
  // entrance + lift-off envelope for a piece that lands on t0 (reel s) and leaves at the window end.
  // mv = {kind: 'slap'|'drop'|'slide'|'crumple'|'build', energy, seed, from, len} (05-moves.js); default slap.
  function env(t, box, t0, pre = 3, mv = {}) {
    const o = P.liftOff(t, box.end - box.start - 1 / 12, 2); if (!o) return null;
    if (mv.kind && mv.kind !== 'slap') {
      const e = M.enter(mv.kind, t, t0 - box.start, mv); if (!e) return null;
      return { ...e, s: e.s * o.s, lift: Math.max(e.lift, o.lift), dx: e.dx + o.dx, dy: e.dy + o.dy, moving: e.moving || o.lift > 0 };
    }
    const s = P.slap(t, t0 - box.start, pre); if (!s) return null;
    return { s: s.s * o.s, lift: Math.max(s.lift, o.lift), k: s.k, dx: o.dx, dy: o.dy, rot: 0, crumple: 0, moving: s.lift > 0 || o.lift > 0 };
  }
  // the move an item/row asks for, else a default that rotates through `cycle` so consecutive beats differ
  const moveOf = (it, row, i, cycle, seed) => ({ kind: it?.enter || row.enter || cycle[(i + seed) % cycle.length], energy: it?.energy || row.energy, seed: seed + i * 7, from: it?.from });
  // emphasis timing: drawings since row.emphasisAt (default: 0.4 s after the last thing lands)
  const emK = (t, box, row, lastAt) => (row.emphasis ? P.ks(t, (row.emphasisAt ?? lastAt + 0.4) - box.start) : -99);

  // ---------------------------------------------------------------- page (whole reel, under the face)
  // graph paper, re-shot every drawing; black grid inside `bg: "black"` chapters (R().inverts) — a hard cut
  const darkAt = (t) => (R().inverts || []).some(([a, b]) => t >= a - 1e-4 && t < b - 1e-4);
  const TEX = [];
  // collage-camera: the page is ONE big table seen through the camera (01-cam.js). The graph paper tiles the visible
  // world; each cell with a `surface` gets a big torn sheet (black grid, kraft, newsprint, yellow riso) that bleeds
  // past the frame at rest and shows its torn edge when the camera travels. The face print is placed here too (DOM,
  // every drawing): on screen for split / face / close, lying on the table (world-anchored) for `desk`.
  const TILE = {}, SURF = {};
  function pageTile(dark, n) {                               // 24 × 44 squares: a tile that repeats seamlessly
    const SQ = P.SQ, w = SQ * 24, h = SQ * 44, p = P.off(w, h), x = p.getContext('2d'), hash = P.hash;
    x.fillStyle = dark ? '#111' : '#F5F5F2'; x.fillRect(0, 0, w, h);
    x.strokeStyle = dark ? 'rgba(150,150,150,.40)' : 'rgba(118,122,126,.55)'; x.lineWidth = 1.7;
    for (let i = 0; i <= 24; i++) { const wob = i % 24 ? (hash(n * 97 + i, 3) - 0.5) * 1.2 : 0; x.beginPath(); x.moveTo(i * SQ + wob, 0); x.lineTo(i * SQ - wob, h); x.stroke(); }
    for (let j = 0; j <= 44; j++) { const wob = j % 44 ? (hash(n * 89 + j, 4) - 0.5) * 1.2 : 0; x.beginPath(); x.moveTo(0, j * SQ + wob); x.lineTo(w, j * SQ - wob); x.stroke(); }
    for (let i = 0; i < 900; i++) { const px = hash(i, 200 + n) * w, py = hash(i, 300 + n) * h, r = 0.5 + hash(i, 400 + n) * 1.6;
      x.fillStyle = dark ? `rgba(220,220,220,${0.05 + hash(i, 500 + n) * 0.12})` : `rgba(90,90,90,${0.05 + hash(i, 500 + n) * 0.16})`; x.beginPath(); x.arc(px, py, r, 0, 2 * Math.PI); x.fill(); }
    return p;
  }
  const tiles = (dark) => (TILE[dark ? 'd' : 'l'] ||= [0, 1, 2].map((n) => pageTile(dark, n)));
  function surfaceFill(c, kind, k) {
    if (kind === 'black') { const pt = c.createPattern(tiles(true)[k % 3], 'repeat'); return pt; }
    if (kind === 'news') return P.PAT.news;
    if (kind === 'yellow') return P.PAT.red;
    return '#B98A5A';
  }
  function drawSurface(c, cl, i, t) {
    const k = P.K(t), seed = 700 + i * 13, w = 1190, h = 2070, rot = (P.hash(seed, 1) - 0.5) * 2.2 * DEG;
    const [jx, jy, jr] = P.jit(seed, t, 1.2, 12);
    c.save(); c.translate(cl.x + W / 2 + jx, cl.y + H / 2 + jy); c.rotate(rot + jr);
    P.shadow(c, 0.35, 0.34); P.tornSheet(c, w, h, seed, 22); c.fillStyle = cl.surface === 'kraft' && SURF.kraft ? '#B98A5A' : surfaceFill(c, cl.surface, k); c.fill(); P.noShadow(c);
    if (cl.surface === 'kraft' && SURF.kraft) { c.save(); c.clip(); const im = SURF.kraft, sc = Math.max(w / im.width, h / im.height); c.drawImage(im, -im.width * sc / 2, -im.height * sc / 2, im.width * sc, im.height * sc); c.restore(); }
    if (cl.surface === 'news') { c.save(); c.clip(); c.fillStyle = 'rgba(246,246,242,.5)'; c.fillRect(-w / 2, -h / 2, w, h); c.restore(); }
    c.restore();
  }
  function placeFace(t) {
    const face = document.getElementById('face'), video = document.getElementById('aroll'); if (!face) return;
    const lay = layoutAt(t), g = R().geometry[lay] || {}, f = g.face; if (!f) return;
    const [jx, jy, jr] = P.jit(7, t + 1e-4, 1.4, 12);
    let x = f.x, y = f.y, w = f.w, h = f.h, s = 1, rot = (f.rot || 0) + jr / DEG;
    // a layout switch slides / scales the print from its last place over 4 drawings (stop-motion), instead of a jump
    const ls = R().layouts; let li = 0; for (let i = 0; i < ls.length; i++) if (ls[i].at <= t + 1e-6) li = i;
    const kSw = P.K(t) - P.K(ls[li].at), pg = li > 0 ? (R().geometry[ls[li - 1].layout] || {}).face : null;
    if (kSw >= 0 && kSw < 4 && pg && !pg.hide && !f.hide && !pg.world && !f.world) {
      const u = 1 - Math.pow(1 - (kSw + 1) / 4, 3), L2 = (a, b) => a + (b - a) * u;
      x = L2(pg.x, f.x); y = L2(pg.y, f.y); w = L2(pg.w, f.w); h = L2(pg.h, f.h); rot = L2(pg.rot || 0, f.rot || 0) + jr / DEG;
    }
    if (f.world && window.GCAM.on()) {
      const G = window.GCAM, cl = G.cell(G.cellAt(t)), M = G.matrix(t, cl.x, cl.y), [sx, sy] = G.project(M, f.x + f.w / 2, f.y + f.h / 2);
      x = sx - f.w / 2; y = sy - f.h / 2; s = Math.hypot(M[0], M[1]); rot += Math.atan2(M[1], M[0]) / DEG;
    }
    const st = face.style;
    st.left = `${x}px`; st.top = `${y}px`; st.width = `${w}px`; st.height = `${h}px`;
    if (face.dataset.frame !== (g.frame || '')) face.dataset.frame = g.frame || '';
    st.transform = `translate(${jx.toFixed(2)}px, ${jy.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${s.toFixed(4)})`;
    st.opacity = f.hide ? '0' : '1';
    if (video) {
      // footage framing: the layout's punch-in, unless the storyboard's face zones override it (wide shots); a
      // layout's faceScaleMin (close-ups) wins over a zone's scale 1
      const fz = (R().faceZones || []).find((z) => t >= (z.from ?? 0) - 1e-6 && t < z.until - 1e-6);
      let sc = Math.max(fz?.scale ?? (g.faceScale || 1), g.faceScaleMin || 0);
      // punch-ins: in the big face framings, every other caption phrase hard-cuts tighter (a cut on the words)
      if (g.punch) { const cs = R().capStarts || [], t0 = ls[li].at; const n = cs.filter((c) => c >= t0 - 1e-3 && c <= t + 1e-6).length; if (n % 2 === 0 && n > 0) sc *= g.punch; }
      video.style.transformOrigin = g.faceOrigin || '50% 40%'; video.style.transform = `scale(${sc})`;
      video.style.objectPosition = (g.faceScaleMin ? g.facePosition : null) || fz?.position || R().facePosition;
    }
  }
  MG.scene('gcPage', {
    async preload() { await P.base(); return {}; },
    async prepare(el, row) {
      for (const src of row.textures || []) { try { TEX.push(await P.load(src)); } catch {} }
      try { if (row.kraft) SURF.kraft = await P.load(row.kraft); } catch {}
    },
    draw(c, t) {
      clear(c);
      if (!window.GCAM.on()) { P.gridPage(c, t, W, H, darkAt(t), TEX); placeFace(t); return; }
      const k = P.K(t), V = window.GCAM.viewRect(t), pt = c.createPattern(tiles(false)[k % 3], 'repeat');
      pt.setTransform(new DOMMatrix().translate(Math.round((P.hash(k, 11) - 0.5) * 2), Math.round((P.hash(k, 12) - 0.5) * 2)));
      c.fillStyle = pt; c.fillRect(V.x0 - 60, V.y0 - 60, V.x1 - V.x0 + 120, V.y1 - V.y0 + 120);
      const cells = R().cam.cells || [];
      for (const [i, cl] of cells.entries()) {
        if (!cl.surface || cl.surface === 'grid') continue;
        if (cl.x + W + 200 < V.x0 || cl.x - 200 > V.x1 || cl.y + H + 200 < V.y0 || cl.y - 200 > V.y1) continue;
        drawSurface(c, cl, i, t);
      }
      if (TEX.length) {                                       // scanned paper texture, in screen space (the scan)
        const tx = TEX[k % TEX.length]; c.setTransform(c.canvas.width / W, 0, 0, c.canvas.height / H, 0, 0);
        c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.08; c.filter = 'grayscale(1) contrast(0.7) brightness(1.25)';
        const s = Math.max(W / tx.width, H / tx.height) * 1.04;
        c.drawImage(tx, (W - tx.width * s) / 2 + (P.hash(k, 13) - 0.5) * 20, (H - tx.height * s) / 2 + (P.hash(k, 14) - 0.5) * 20, tx.width * s, tx.height * s);
        c.restore();
      }
      placeFace(t);
    },
  });

  // ---------------------------------------------------------------- sheets (whole reel, over the grid, under the face)
  // Paper-collage material on chosen beats: a chapter with `sheet: "kraft" | "news"` gets a torn sheet of kraft
  // paper / newsprint (library scans) slapped onto the graph paper under its beat, taped at the top corners; it
  // boils with everything else and is torn away over the chapter's last 2 drawings. Stays inside the beat's zone.
  const SH = {};
  MG.scene('gcSheets', {
    async preload() { await P.base(); return {}; },
    async prepare(el, row) {
      for (const k of ['kraft', 'news']) { try { if (row[k]) SH[k] = await P.load(row[k]); } catch {} }
      return {};
    },
    draw(c, t, row) {
      clear(c);
      for (const [i, sh] of (row.sheets || []).entries()) {
        const world = window.GCAM.on();
        if (t < sh.start - 1e-4 || (!world && t >= sh.end)) continue;
        const z = zoneAt(sh.start), full = layoutAt(sh.start + 0.01) === 'full', seed = seedOf(sh.id || i) + 40;
        const k = P.ks(t, sh.start), kEnd = P.ks(t, sh.end);
        // in: slapped down over the chapter's first 3 drawings (scale + lift), out: torn away up-left over 2
        let s = 1, lift = 0, dx = 0, dy = 0;
        if (k < 3) { const u = (2 - k) / 3; s = 1 + 0.18 * u; lift = u; }
        if (!world && kEnd >= -2) { const u = (kEnd + 3) / 3; dx = -260 * u * u; dy = -420 * u * u; lift = Math.max(lift, u); }
        const w = z.w + 60, h = full ? z.h + 40 : z.h + 30, cx = z.x + z.w / 2, cy = z.y + z.h / 2 + (full ? 0 : 6), rot = (P.hash(seed, 1) - 0.5) * 3 * DEG;
        const [jx, jy, jr] = P.jit(seed, t, lift > 0 ? 2 : 1.3, 12);
        const cc = world ? (R().cam.chapterCells || []).find((x) => x.id === sh.id) : null, cl = cc ? window.GCAM.cell(cc.cell) : { x: 0, y: 0 };
        c.save(); c.translate(cl.x + cx + dx + jx, cl.y + cy + dy + jy); c.rotate(rot + jr); c.scale(s, s);
        P.shadow(c, lift + 0.15, 0.32); P.tornStrip(c, w, h, seed, 14);
        const img = SH[sh.kind];
        if (sh.kind === 'news' || !img) { c.fillStyle = P.PAT.news; c.fill(); P.noShadow(c); c.fillStyle = 'rgba(246,246,242,.55)'; c.fill(); }
        else { c.fillStyle = '#B98A5A'; c.fill(); P.noShadow(c); c.save(); c.clip(); const sc = Math.max(w / img.width, h / img.height); c.drawImage(img, -img.width * sc / 2, -img.height * sc / 2, img.width * sc, img.height * sc); c.restore(); }
        P.noShadow(c);
        // masking tape across the two top corners
        for (const sx of [-1, 1]) {
          c.save(); c.translate(sx * (w / 2 - 50), -h / 2 + 22); c.rotate(sx * 38 * DEG);
          P.shadow(c, 0, 0.14); P.tornStrip(c, 170, 46, seed + sx + 5, 4); c.fillStyle = 'rgba(236,230,212,.86)'; c.fill(); P.noShadow(c);
          c.globalAlpha = 0.16; c.fillStyle = '#fff'; for (let j = 0; j < 4; j++) c.fillRect(-79, -16 + j * 9, 158, 2); c.restore();
        }
        c.restore();
      }
    },
  });

  // ---------------------------------------------------------------- overlay (whole reel, over face + pieces)
  // chapter transitions (tear | flip | slam, 05-moves.js), the torn-sheet sweep in and out of `full`, and the finish.
  // torn-sheet sweep: up over 2 steps, 1 held, off the top over 2 (k = steps since the switch) — a graph-paper sheet
  function tearSweep(c, k, seed) {
    const y = [H * 0.55, H * 0.02, -60, -H * 0.55, -H * 1.1][k + 2];
    c.save(); c.translate(W / 2, y + H / 2 + 40); c.rotate(-2.5 * DEG);
    P.shadow(c, 0.8, 0.4); P.tornSheet(c, W + 200, H + 80, seed, 18); c.fillStyle = P.PAT.kraft; c.fill(); P.noShadow(c); c.restore();
    if (k === 0) P.flecks(c, [[W * 0.3, 60, -1, 1], [W * 0.7, 50, 1, 1]], 0, 300 + seed, 8);
  }
  MG.scene('gcOverlay', {
    async preload() { await P.base(); return {}; },
    draw(c, t) {
      clear(c);
      // transitions: a chapter's own `transition` (tear | flip | slam, 05-moves.js); switches into / out of `full`
      // get the torn-sheet sweep unless their chapter asked for something else
      const TR = R().transitions || [], ls = R().layouts;
      for (const [i, tr] of TR.entries()) {
        const k = P.ks(t, tr.at); if (k < -2 || k > 2) continue;
        if (tr.kind === 'tear') tearSweep(c, k, 500 + i); else M.transition(c, tr.kind, k, 600 + i);
      }
      for (let i = 1; i < ls.length && !window.GCAM.on(); i++) {   // collage-camera: the camera travels instead of the sheet sweep
        if (ls[i].layout !== 'full' && ls[i - 1].layout !== 'full') continue;
        if (TR.some((tr) => Math.abs(tr.at - ls[i].at) < 0.25)) continue;
        const k = P.ks(t, ls[i].at); if (k < -2 || k > 2) continue;
        tearSweep(c, k, 40 + i);
      }
      P.finish(c, t, W, H);
    },
  });

  // ---------------------------------------------------------------- cutout: halftone sticker with scissor rim
  // row: {src, label?, w? (fraction of zone width), x?, y? (zone fractions), rot? (deg), at, shape? 'cut'|'rect'}
  const cut = new Map();                                    // element id → baked piece
  MG.scene('gcCutout', {
    async preload() {
      await P.base(); await domReady();
      for (const el of document.querySelectorAll('.mg[data-mg-scene="gcCutout"]')) {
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
        const zz = zoneOf(row.full), maxW = zz.w * (row.w || (silhouette ? 0.7 : 0.82)), maxH = Math.min(620, zz.h * 0.75) * (row.h || 1);
        const s = Math.min(maxW / src.width, maxH / src.height), w = src.width * s, h = src.height * s;
        const ht = row.mode ? P.halftone(src, w, h, row.mode) : (() => { const q = P.off(w, h); q.getContext('2d').drawImage(src, 0, 0, w, h); return q; })();   // colour photo kept (hero objects stay in colour)
        let piece;
        if (silhouette) {                                      // keep the cut-out's alpha, then the paper-white rim
          const m = P.off(w, h), mx = m.getContext('2d'); mx.drawImage(src, 0, 0, w, h); mx.globalCompositeOperation = 'source-in'; mx.drawImage(ht, 0, 0);
          piece = P.rimmed(m, 7);
        } else {                                               // a clipped photo: cut quad, white border
          const pad = 16, seed = seedOf(row.id || row.src);
          piece = P.off(w + pad * 2 + 12, h + pad * 2 + 12); const x = piece.getContext('2d'); x.translate(piece.width / 2, piece.height / 2);
          P.cutQuad(x, w + pad * 2, h + pad * 2, seed, 6); x.fillStyle = '#FAFAF7'; x.fill();
          x.save(); P.cutQuad(x, w, h, seed + 3, 3); x.clip(); x.drawImage(ht, -w / 2, -h / 2); x.restore();
        }
        cut.set(el.id, piece);
      }
      return {};
    },
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), id = seedOf(row.id || row.src), at = row.at ?? box.start + 0.3;
      const e = env(t, box, at, 3, { kind: row.enter, energy: row.energy, seed: id, from: row.from }); if (!e) return;
      const piece = cut.get(row.id); if (!piece) return;
      const cx = z.x + z.w * (row.x ?? 0.5), cy = z.y + z.h * (row.y ?? 0.52), rot = (row.rot ?? (P.hash(id, 3) * 2 - 1) * 6) * DEG;
      // emphasis may be one move or several (e.g. ["isolate", "arrow"]) on the same cue
      const em = [].concat(row.emphasis || []), bb = { x: cx - piece.width / 2, y: cy - piece.height / 2, w: piece.width, h: piece.height }, ek = emK(t, box, row, at);
      if (em.includes('isolate')) M.isolate(c, bb, ek, row.full ? undefined : 1000);
      if (em.includes('burst')) M.burst(c, bb, ek, id);
      const push = em.includes('push') ? M.pushScale(ek) : 1;
      slapPiece(c, piece, cx, cy, rot, e, id, t, push, em.includes('push') ? M.pushGhosts(ek) : []);
      if (e.k >= 0 && e.k < 2 && !e.crumple) P.flecks(c, [[cx, cy - piece.height * 0.45, 0, -1]], e.k, id + 1, 3);
      for (const m of em) M.emphasis(c, m, bb, ek, id, row.emphasisText);
      if (row.label) {                                         // typed label strip under the piece, 2 steps later
        const el = env(t, box, (row.at ?? box.start + 0.3) + 2 / 12, 2); if (!el) return;
        const [jx, jy, jr] = P.jit(id + 5, t, el.moving ? 2 : 1, el.moving ? 12 : 12);
        c.save(); c.translate(cx + 40 + jx + el.dx, cy + piece.height / 2 + 6 + jy + el.dy); c.rotate(-3 * DEG + jr); c.scale(el.s, el.s);
        c.font = '400 56px "Bebas Neue"'; c.letterSpacing = '3px'; const tw = c.measureText(row.label.toUpperCase()).width;
        P.shadow(c, el.lift); P.tornStrip(c, tw + 56, 74, id + 6, 8); c.fillStyle = '#141414'; c.fill(); P.noShadow(c);
        c.fillStyle = '#FAFAF7'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(row.label.toUpperCase(), 0, 3); c.restore();
      }
    },
  });

  // ---------------------------------------------------------------- headline: constructivist ransom words on a red bar
  // row: {text, at, y? (zone fraction), page? 'red'} — words slap on 2 steps apart, stepping down a −8° diagonal.
  MG.scene('gcHeadline', {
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
      if (eb) { const [jx, jy, jr] = P.jit(id + 1, t, 1, 12); c.save(); c.translate(W / 2 + jx + eb.dx, y0 + (n - 1) * lh / 2 + jy + eb.dy); c.rotate(-8 * DEG + jr); c.scale(eb.s, eb.s);
        P.shadow(c, eb.lift); P.tornStrip(c, W * 1.3, 96 + n * 40, id + 2, 10); c.fillStyle = row.page === 'red' ? '#141414' : P.PAT.red; c.fill(); c.restore(); P.noShadow(c); }
      const STY = [['#141414', '#FAFAF7'], [P.PAT.news, '#141414'], ['#FAFAF7', '#141414'], [P.PAT.red, '#141414']];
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
  MG.scene('gcClipping', {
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
      const cx = z.x + z.w / 2, cy = z.y + z.h * (row.y ?? 0.5), [jx, jy, jr] = P.jit(id, t, e.moving ? 2 : 1.1, e.moving ? 12 : 12);
      c.save(); c.translate(cx + 30 * e.lift + jx + e.dx, cy - 40 * e.lift + jy + e.dy); c.rotate((row.rot ?? -2.5) * DEG + jr); c.scale(e.s, e.s);
      P.shadow(c, e.lift); P.tornStrip(c, w, h, id, 12); c.fillStyle = P.PAT.news; c.fill(); P.noShadow(c);
      c.fillStyle = 'rgba(238,231,216,.86)'; c.fill();
      let y = -h / 2 + 46;
      if (row.label) { c.font = '400 54px "Anton"'; c.fillStyle = '#141414'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.letterSpacing = '4px'; c.fillText(row.label.toUpperCase(), 0, y + 18);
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
        c.fillStyle = '#141414'; c.fillText(ln, lx, ly);
      });
      c.restore();
    },
  });

  // ---------------------------------------------------------------- hand: the engraved ☞ slides in and taps a point
  // row: {x, y (zone fractions of the fingertip), from? 'left'|'right', at}
  MG.scene('gcHand', {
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

  // ================================================================ content blocks (2026-10-14 redesign)
  // Every block shows what the speaker names — the real logo, the real map, the number said — cut from paper.
  const sel = (row) => (row.id ? row.id : 'x');
  // a typed label strip: black torn tape, cream Bebas caps (also used under logos / cards / list items)
  function strip(c, text, x, y, rot, e, id, t, size = 52) {
    const [jx, jy, jr] = P.jit(id, t, e.moving ? 2 : 1, e.moving ? 12 : 12);
    c.save(); c.translate(x + jx + e.dx, y + jy + e.dy - 40 * e.lift); c.rotate(rot + jr + (e.rot || 0)); c.scale(e.s, e.s);
    c.font = `400 ${size}px "Bebas Neue"`; c.letterSpacing = '3px'; const tw = c.measureText(String(text).toUpperCase()).width;
    P.shadow(c, e.lift); P.tornStrip(c, tw + size, size * 1.36, id + 6, 8); c.fillStyle = '#141414'; c.fill(); P.noShadow(c);
    // build: the tape is down first, the letters are typed on one per drawing (left-aligned so they don't shuffle)
    const full = String(text).toUpperCase(), shown = e.chars != null ? full.slice(0, e.chars) : full;
    c.fillStyle = '#FAFAF7'; c.textBaseline = 'middle';
    if (e.chars != null) { c.textAlign = 'left'; c.fillText(shown, -tw / 2, size * 0.06); } else { c.textAlign = 'center'; c.fillText(shown, 0, size * 0.06); }
    c.restore(); c.letterSpacing = '0px';
    return tw + size;
  }
  // a strip of translucent tape across a point
  function tapeAt(c, x, y, w, rot, seed, t) {
    const [jx, jy, jr] = P.jit(seed, t, 1, 12);
    c.save(); c.translate(x + jx, y + jy); c.rotate(rot + jr);
    P.shadow(c, 0, 0.14); P.tornStrip(c, w, 40, seed, 4); c.fillStyle = 'rgba(240,240,236,.82)'; c.fill(); P.noShadow(c);
    c.globalAlpha = 0.18; c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) c.fillRect(-w / 2 + 6, -15 + i * 9, w - 12, 2);
    c.restore();
  }
  // a slapped piece (any canvas) centred on (x, y) with the shared envelope + flecks on impact
  // push = emphasis scale (1 = none); ghosts are faint copies for the crash push-in's blur
  function slapPiece(c, img, x, y, rot, e, id, t, push = 1, ghosts = []) {
    const px = x + 30 * e.lift + e.dx, py = y - 40 * e.lift + e.dy, r = rot + (e.rot || 0);
    for (const g of ghosts) P.piece(c, img, px, py, { s: e.s * push * g, rot: r, lift: 0, id, t, alpha: 0.28, sh: false, ...P.boil(true) });
    if (e.crumple > 0.01) { const [jx, jy, jr] = P.jit(id, t, 2, 12); M.crumpled(c, img, px + jx, py + jy, { amt: e.crumple, s: e.s * push, rot: r + jr, seed: id, lift: e.lift }); }
    else P.piece(c, img, px, py, { s: e.s * push, rot: r, lift: e.lift, id, t, ...P.boil(e.moving) });
    if (e.k >= 0 && e.k < 2 && !e.crumple) P.flecks(c, [[x - img.width * 0.42, y + img.height * 0.42, -1, 0.4], [x + img.width * 0.42, y + img.height * 0.4, 1, 0.3]], e.k, id, 6);
  }
  // a title strip at the top of the zone (on its chapter's start)
  function zoneTitle(c, row, z, box, t) {
    if (!row.title) return;
    const e = env(t, box, box.start + 1 / 12, 2); if (!e) return;
    c.font = '400 58px "Bebas Neue"'; c.letterSpacing = '3px'; const tw = c.measureText(String(row.title).toUpperCase()).width; c.letterSpacing = '0px';
    strip(c, row.title, z.x + 30 + (tw + 58) / 2, z.y + 40, -2.5 * DEG, e, seedOf(row.title) + 3, t, 58);
  }

  // ---------------------------------------------------------------- logos: real logos on scissor-cut stickers
  // row: {title?, items[{name, label?, src, at}]}. 1 → one big sticker; 2 side by side; 3–4 a 2×2; 5–6 a 3×2. Each
  // logo is printed on a white sticker cut with a wobbly scissor edge, taped down, its name on a label strip below.
  MG.scene('gcLogos', {
    preload: P.base,
    async prepare(el, row) {
      await P.base();
      const items = row.items || [], n = items.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
      const zz = zoneOf(row.full), z = { w: zz.w, h: zz.h - (row.title ? 110 : 0) }, cw = n === 1 ? 640 : (z.w - (cols - 1) * 50) / cols - 16, ch = Math.min(n === 1 ? 420 : 300, (z.h - (rows - 1) * 70) / rows - 60);
      const stickers = await Promise.all(items.map(async (it, i) => {
        const card = P.off(cw, ch), x = card.getContext('2d'), seed = seedOf(it.name) + i;
        x.translate(cw / 2, ch / 2); P.cutQuad(x, cw - 10, ch - 10, seed, 7); x.fillStyle = '#FBF8F1'; x.fill();
        // paper: "news" — a newsprint sticker, the logo on a white label cut into it (paper-collage material)
        if (row.paper === 'news') { x.fillStyle = P.PAT.news; x.fill(); x.fillStyle = 'rgba(246,246,242,.35)'; x.fill(); P.cutQuad(x, cw - 46, ch - 46, seed + 3, 5); x.fillStyle = '#FBF8F1'; x.fill(); }
        let img = null; try { img = it.src ? await P.load(it.src) : null; } catch { img = null; }
        if (img) { const iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1, k = Math.min((cw - 70) / iw, (ch - 60) / ih); x.drawImage(img, -iw * k / 2, -ih * k / 2, iw * k, ih * k); }
        else { x.fillStyle = '#141414'; x.font = `400 ${Math.round(ch * 0.45)}px "Anton"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(it.name).slice(0, 3).toUpperCase(), 0, 4); }
        return P.rimmed(card, 5);
      }));
      return { stickers, cols, rows, cw, ch };
    },
    draw(c, t, row, box, _s, st) {
      clear(c);
      const z = zoneAt(box.start), items = row.items || [], top = row.title ? 110 : 0;
      zoneTitle(c, row, z, box, t);
      const gx = z.x + (z.w - (st.cols * st.cw + (st.cols - 1) * 50)) / 2, gy = z.y + top + (z.h - top - (st.rows * (st.ch + 60) + (st.rows - 1) * 70)) / 2;
      // emphasis on one logo (row.emphasisItem, default the first): its box, timing, and the scene-side parts
      const ei = row.emphasisItem ?? 0, lastAt = Math.max(...items.map((it) => it.at ?? box.start)), ek = emK(t, box, row, items[ei]?.at ?? lastAt);
      const rs = seedOf(sel(row)), boxes = [];
      items.forEach((it, i) => {
        const mv = moveOf(it, row, i, ['drop', 'slap', 'slide'], rs % 3);
        const e = env(t, box, it.at ?? box.start + 0.3, 3, { ...mv, seed: seedOf(it.name) }); if (!e) return;
        const n = items.length, inLast = n - (st.rows - 1) * st.cols, r = Math.floor(i / st.cols), lastRow = r === st.rows - 1 && inLast < st.cols;
        const x = gx + (i % st.cols) * (st.cw + 50) + st.cw / 2 + (lastRow ? (st.cols - inLast) * (st.cw + 50) / 2 : 0), y = gy + r * (st.ch + 130) + st.ch / 2;
        const id = seedOf(it.name) + 17 * i, rot = (P.hash(id, 3) * 2 - 1) * 5 * DEG, img = st.stickers[i];
        const bb = { x: x - st.cw / 2, y: y - st.ch / 2, w: st.cw, h: st.ch + 70 }; boxes[i] = bb;
        const hit = i === ei && ek >= 0;
        if (hit && row.emphasis === 'isolate') M.isolate(c, bb, ek, row.full ? undefined : 1000);
        if (hit && row.emphasis === 'burst') M.burst(c, bb, ek, id);
        const push = hit && row.emphasis === 'push' ? M.pushScale(ek) : 1;
        slapPiece(c, img, x, y, rot, e, id, t, push, hit && row.emphasis === 'push' ? M.pushGhosts(ek) : []);
        if (!e.moving && !e.crumple) tapeAt(c, x - st.cw * 0.32, y - st.ch * 0.5, 110, -30 * DEG, id + 1, t);
        if (!e.crumple || e.crumple < 0.2) strip(c, it.label || it.name, x + 20, y + st.ch / 2 + 34, (i % 2 ? 2 : -2) * DEG, { ...e, crumple: 0 }, id + 2, t, n === 1 ? 64 : 46);
        // a hand pushes a sliding sticker in from its trailing edge (falls back to the engraved ☞)
        if ((it.hand || row.hand) && mv.kind === 'slide' && e.k < 1) M.hand(c, it.hand || row.hand, x + e.dx + (e.dir || 1) * (st.cw / 2 + 10), y + e.dy + 20, { flip: (e.dir || 1) > 0, s: 0.55, t, id: id + 3 });
      });
      if (boxes[ei]) M.emphasis(c, row.emphasis, boxes[ei], ek, rs, row.emphasisText);
    },
  });

  // ---------------------------------------------------------------- map: newspaper atlas, named countries in red paper
  // row: {title?, countries[{name, at, label?}]} + <template> with the pipeline's projected SVG (zone coordinates).
  MG.scene('gcMap', {
    preload: P.base,
    async prepare(el) {
      await P.base();
      const holder = document.createElement('div'); holder.innerHTML = el.nextElementSibling.innerHTML;
      const svg = holder.querySelector('svg'), w = +svg.getAttribute('width'), h = +svg.getAttribute('height');
      const base = [...holder.querySelectorAll('.map-base path')].map((p) => new Path2D(p.getAttribute('d')));
      const hits = [...holder.querySelectorAll('.map-hit')].map((p) => ({ path: new Path2D(p.getAttribute('d')), at: +p.dataset.in }));
      const labels = [...holder.querySelectorAll('.map-label')].map((l) => ({ x: parseFloat(l.style.left), y: parseFloat(l.style.top), text: l.textContent, at: +l.dataset.in }));
      // the printed atlas: land in a mono halftone screen on newsprint, drawn once
      const atlas = P.off(w, h), ax = atlas.getContext('2d');
      const land = P.off(w, h), lx = land.getContext('2d'); lx.fillStyle = '#a3957d'; for (const p of base) lx.fill(p); for (const hh of hits) lx.fill(hh.path);
      const ht = P.halftone(land, w, h, 'mono', { period: 7, tone: 0.2 });
      ax.drawImage(ht, 0, 0); ax.globalCompositeOperation = 'destination-in'; ax.drawImage(land, 0, 0); ax.globalCompositeOperation = 'source-over';
      ax.strokeStyle = 'rgba(20,20,20,.55)'; ax.lineWidth = 1.2; for (const p of base) ax.stroke(p);
      // each country as a red-paper cut-out with a white scissor rim
      const pieces = hits.map((hh) => { const m = P.off(w, h), mx = m.getContext('2d'); mx.fillStyle = P.PAT.red; mx.fill(hh.path); return P.rimmed(m, 4); });
      return { w, h, atlas, pieces, hits, labels, x0: +el.dataset.mapX, y0: +el.dataset.mapY };
    },
    draw(c, t, row, box, _s, st) {
      clear(c);
      const z = zoneAt(box.start), id = seedOf(sel(row));
      zoneTitle(c, row, z, box, t);
      const e = env(t, box, box.start + 1 / 12, 2); if (!e) return;
      // push emphasis: crash push-in toward one country (row.emphasisItem, default the last named)
      const ei = row.emphasisItem ?? st.hits.length - 1, ek = emK(t, box, row, st.hits[ei]?.at ?? box.start);
      const push = row.emphasis === 'push' ? M.pushScale(ek) : 1, fl = st.labels[ei], fx = fl ? st.x0 + fl.x : W / 2, fy = fl ? st.y0 + fl.y : st.y0 + st.h / 2;
      c.save(); c.translate(fx, fy); c.scale(push, push); c.translate(-fx, -fy);
      // the atlas page: torn newsprint sheet with the halftone land
      const cx = st.x0 + st.w / 2, cy = st.y0 + st.h / 2, [jx, jy, jr] = P.jit(id, t, e.moving ? 2 : 1, e.moving ? 12 : 12);
      c.save(); c.translate(cx + jx + e.dx, cy + jy + e.dy - 40 * e.lift); c.rotate(-1.2 * DEG + jr); c.scale(e.s, e.s);
      P.shadow(c, e.lift); P.tornStrip(c, st.w + 40, st.h + 30, id, 10); c.fillStyle = P.PAT.news; c.fill(); P.noShadow(c);
      c.fillStyle = 'rgba(240,233,218,.88)'; c.fill();
      c.drawImage(st.atlas, -st.w / 2, -st.h / 2);
      st.hits.forEach((hh, i) => {
        const k = P.ks(t, hh.at - box.start); if (k < -2) return;
        // pasted on: lifted (offset + long shadow) for 2 steps before `at`, pressed flat on it
        const pc = st.pieces[i], u = k < 0 ? -k / 2 : 0;
        c.save(); c.translate(-st.w / 2 - pc.pad - 14 * u, -st.h / 2 - pc.pad - 22 * u);
        P.shadow(c, u, 0.35); c.drawImage(pc, 0, 0); P.noShadow(c); c.restore();
        if (k >= 0 && k < 2) { const l = st.labels[i]; if (l) P.flecks(c, [[l.x - st.w / 2, l.y - st.h / 2, -1, -0.5], [l.x - st.w / 2, l.y - st.h / 2, 1, 0.5]], k, i + 5, 5); }
      });
      c.restore();
      // labels: typed strips beside each country, placed in speaking order without overlapping
      const placed = [];
      for (const l of [...st.labels].sort((a, b) => a.at - b.at)) {
        const el2 = env(t, box, l.at + 1 / 12, 2); if (!el2) continue;
        c.font = '400 46px "Bebas Neue"'; c.letterSpacing = '3px'; const w = c.measureText(l.text.toUpperCase()).width + 46, h = 62; c.letterSpacing = '0px';
        const px = st.x0 + l.x, py = st.y0 + l.y;
        let best = null, bc = 1e12;
        for (let y = st.y0 + 10; y <= st.y0 + st.h - h; y += 12) for (let x = z.x + 10; x <= z.x + z.w - w; x += 12) {
          if (placed.some((q) => x < q.x + q.w + 8 && q.x < x + w + 8 && y < q.y + q.h + 6 && q.y < y + h + 6)) continue;
          const dx = x + w / 2 - px, dy = y + h - py + 20, cost = dx * dx + dy * dy * 1.3 + (dy > 0 ? 3000 : 0);
          if (cost < bc) { bc = cost; best = { x, y }; }
        }
        if (!best) continue; placed.push({ ...best, w, h });
        c.save(); c.strokeStyle = '#141414'; c.lineWidth = 3; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(px, py); c.lineTo(best.x + w / 2, best.y + h / 2); c.stroke(); c.restore();
        strip(c, l.text, best.x + w / 2, best.y + h / 2, (P.hash(seedOf(l.text), 2) * 2 - 1) * 3 * DEG, el2, seedOf(l.text) + 9, t, 46);
      }
      c.restore();
      if (row.emphasis && row.emphasis !== 'push') M.emphasis(c, row.emphasis, { x: fx - 90, y: fy - 70, w: 180, h: 140 }, ek, id, row.emphasisText);
      if (row.emphasis === 'push') M.speedLines(c, { x: fx - 120, y: fy - 120, w: 240, h: 240 }, ek, id);
    },
  });

  // ---------------------------------------------------------------- number: constructivist numerals cut from paper
  // row: {value, label?, at}. One ransom chip per character, slapped 1 step apart, stepping down a −6° line.
  MG.scene('gcNumber', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), t0 = row.at ?? box.start + 0.3, id = seedOf(sel(row)), chars = [...String(row.value)];
      const size = Math.min(380, (z.w * 0.9) / Math.max(1.6, chars.length * 0.62)), cy = z.y + z.h * 0.42;
      c.font = `400 ${Math.round(size)}px "Anton"`;
      const ws = chars.map((ch) => c.measureText(ch).width + size * 0.18), total = ws.reduce((a, b) => a + b, 0);
      let x = z.x + z.w / 2 - total / 2;
      const STY = [['#141414', '#FAFAF7'], [P.PAT.red, '#141414'], ['#FAFAF7', '#141414'], [P.PAT.news, '#141414']];
      if (row.emphasis === 'burst') M.burst(c, { x: z.x + z.w / 2 - total / 2, y: cy - size * 0.55, w: total, h: size * 1.1 }, emK(t, box, row, t0), id);
      chars.forEach((ch, i) => {
        const e = env(t, box, t0 + i / 12, 2), cw = ws[i]; x += cw;
        if (!e || ch === ' ') return;
        const [bg, fg] = STY[(i + (id & 3)) % STY.length], xx = x - cw / 2, yy = cy + (i - chars.length / 2) * size * 0.06;
        P.chip(c, e, ch, `400 ${Math.round(size)}px "Anton"`, bg, fg, cw - 10, size * 1.05, id + 30 + i, (i % 2 ? 4 : -5) * DEG, xx + 30 * e.lift + e.dx, yy - 40 * e.lift + e.dy, t);
        if (e.k >= 0 && e.k < 2) P.flecks(c, [[xx, yy + size * 0.5, 0, 1]], e.k, id + i, 4);
      });
      if (row.label) { const e = env(t, box, t0 + (chars.length + 2) / 12, 2); if (e) strip(c, row.label, z.x + z.w / 2, cy + size * 0.78, -2 * DEG, e, id + 50, t, 64); }
    },
  });

  // ---------------------------------------------------------------- list: typed label strips stuck down one by one
  // row: {title?, items[{text, at}]}. Each strip lands on its `at`; 3 steps later a red pen tick is scribbled beside it.
  MG.scene('gcList', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), items = row.items || [], top = row.title ? 120 : 20, id = seedOf(sel(row));
      zoneTitle(c, row, z, box, t);
      const gap = Math.min(150, (z.h - top - 40) / Math.max(1, items.length));
      items.forEach((it, i) => {
        // default 'build': the tape slaps down, then the words are typed onto it one letter per drawing
        const kind = it.enter || row.enter || 'build', at = it.at ?? box.start + 0.3;
        let e = env(t, box, at, 2, kind === 'build' ? {} : { kind, energy: row.energy, seed: id + i, from: i % 2 ? 'right' : 'left' }); if (!e) return;
        if (kind === 'build') { const b = M.enter('build', t, at - box.start, { len: String(it.text).length }); e = { ...e, chars: b ? b.chars : 0 }; }
        const y = z.y + top + 50 + i * gap, x = z.x + z.w / 2 + 40 + (i % 2 ? 24 : -24);
        const w = strip(c, it.text, x, y, (i % 2 ? 1.6 : -1.8) * DEG, e, id + i * 7, t, Math.min(64, gap * 0.5));
        // the red tick waits until the words are typed (build) or the strip has landed
        const typedSteps = kind === 'build' ? Math.ceil(String(it.text).length / (String(it.text).length > 14 ? 2 : 1)) : 0;
        const k = P.ks(t, (it.at ?? box.start) - box.start) - 3 - typedSteps; if (k < 0) return;
        const tx = x - w / 2 - 70, ty = y;
        c.save(); c.strokeStyle = '#141414'; c.lineWidth = 11; c.lineCap = 'round'; c.lineJoin = 'round';
        const u = Math.min(1, (k + 1) / 2);
        c.beginPath(); c.moveTo(tx - 26, ty - 4); c.lineTo(tx - 8, ty + 18); if (u > 0.5) c.lineTo(tx - 8 + 48 * (u - 0.5) * 2, ty + 18 - 56 * (u - 0.5) * 2); c.stroke(); c.restore();
      });
    },
  });

  // ---------------------------------------------------------------- chain: cut-out cards on a string
  // row: {title?, items[{text, sub?, at}], breakAt?, breakIndex?, breakText?}. Cards slap on along a slight zig-zag,
  // a drawn string links them; on breakAt scissors cut the string beside the broken card, which falls away, and a
  // red stamp lands.
  MG.scene('gcChain', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), items = row.items || [], n = items.length, id = seedOf(sel(row)), top = row.title ? 120 : 0;
      zoneTitle(c, row, z, box, t);
      const perRow = n > 4 ? 3 : n, rowsN = Math.ceil(n / perRow), cw = Math.min(260, (z.w - 40) / perRow - 40), chh = cw * 0.66;
      const pos = items.map((_, i) => { const r = Math.floor(i / perRow), col = r % 2 ? perRow - 1 - (i % perRow) : i % perRow;
        return { x: z.x + (z.w - perRow * (cw + 40)) / 2 + col * (cw + 40) + cw / 2 + 20, y: z.y + top + Math.max(120, (z.h - top - (rowsN * chh + (rowsN - 1) * 150)) / 2 + chh / 2) + r * (chh + 150) + (col % 2 ? 26 : -18) }; });
      const kB = Number.isFinite(row.breakAt) ? P.ks(t, row.breakAt - box.start) : -99, bi = row.breakIndex ?? Math.floor(n / 2);
      const on = items.map((it) => P.ks(t, (it.at ?? box.start) - box.start) >= 0);
      // string
      c.save(); c.strokeStyle = '#141414'; c.lineWidth = 5; c.lineCap = 'round';
      for (let i = 0; i < n - 1; i++) { if (!on[i + 1]) continue;
        const cutHere = kB >= 0 && (i === bi - 1 || i === bi); if (cutHere && kB >= 1) continue;
        const a = pos[i], b = pos[i + 1], [j1, j2] = P.jit(id + i, t, 2, 12);
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2 + j1 * 3, (a.y + b.y) / 2 + 30 + j2 * 3, b.x, b.y); c.stroke(); }
      c.restore();
      items.forEach((it, i) => {
        const e = env(t, box, it.at ?? box.start + 0.3, 2); if (!e) return;
        let { x, y } = pos[i], rot = (P.hash(id + i, 4) * 2 - 1) * 4 * DEG;
        if (i === bi && kB >= 2) { const u = kB - 1; y += 40 * u * u; x += 10 * u; rot += 0.25 * u; if (y > 2000) return; }
        const [jx, jy, jr] = P.jit(id + i, t, e.moving ? 2 : 1, e.moving ? 12 : 12);
        c.save(); c.translate(x + jx + e.dx, y + jy + e.dy - 40 * e.lift); c.rotate(rot + jr); c.scale(e.s, e.s);
        P.shadow(c, e.lift + (i === bi && kB >= 2 ? 0.6 : 0)); P.cutQuad(c, cw, chh, id + 40 + i, 6); c.fillStyle = i % 2 ? '#FAFAF7' : P.PAT.news; c.fill(); P.noShadow(c);
        if (i % 2 === 0) { c.fillStyle = 'rgba(240,233,218,.7)'; c.fill(); }
        let size = Math.min(110, chh * 0.62); c.font = `400 ${size}px "Anton"`; while (c.measureText(String(it.text).toUpperCase()).width > cw - 30 && size > 30) { size -= 6; c.font = `400 ${size}px "Anton"`; }
        c.fillStyle = '#141414'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(it.text).toUpperCase(), 0, it.sub ? -chh * 0.1 : 4);
        if (it.sub) { c.font = '600 26px "IBM Plex Mono"'; c.fillStyle = '#141414'; c.fillText(String(it.sub).toUpperCase(), 0, chh * 0.3); }
        c.beginPath(); c.arc(0, -chh / 2 + 14, 7, 0, 2 * PI); c.fillStyle = '#141414'; c.fill();
        c.restore();
      });
      if (kB >= -2 && kB < 3) { const p = pos[Math.max(0, bi - 1)], q = pos[bi]; P.scissors(c, (p.x + q.x) / 2, (p.y + q.y) / 2 + 20, -0.6, kB <= 0 ? 0.32 : 0.04, 0.9); }
      if (kB >= 3 && row.breakText) { const e = env(t, box, row.breakAt + 3 / 12, 1); if (e) stamp(c, row.breakText, z.x + z.w / 2, z.y + z.h - 120, -7 * DEG, P.ks(t, row.breakAt + 3 / 12 - box.start), id + 77); }
    },
  });

  // ---------------------------------------------------------------- stamp: red rubber-stamp ink
  // k = steps since impact. Lands at 1.25× and settles; ink has speckled voids (seeded) like a real stamp.
  const PI = Math.PI;
  function stamp(c, text, x, y, rot, k, seed, ink0 = '#141414') {
    if (k < 0) return;
    const s = k === 0 ? 1.25 : k === 1 ? 0.98 : 1;
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    c.font = '400 120px "Anton"'; c.letterSpacing = '6px'; const tw = c.measureText(String(text).toUpperCase()).width; c.letterSpacing = '0px';
    const sc = Math.min(1, 780 / (tw + 120)); c.scale(sc, sc);   // ≤ 780 px wide: inside the 880 px safe zone, rotation included
    const w = tw + 110, h = 190, ink = P.off(w + 20, h + 20), ix = ink.getContext('2d');
    ix.translate((w + 20) / 2, (h + 20) / 2); ix.strokeStyle = ix.fillStyle = ink0;
    ix.lineWidth = 12; ix.strokeRect(-w / 2, -h / 2, w, h); ix.lineWidth = 4; ix.strokeRect(-w / 2 + 18, -h / 2 + 18, w - 36, h - 36);
    ix.font = '400 120px "Anton"'; ix.letterSpacing = '6px'; ix.textAlign = 'center'; ix.textBaseline = 'middle'; ix.fillText(String(text).toUpperCase(), 0, 8);
    ix.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++) { ix.globalAlpha = 0.5 + P.hash(seed, i) * 0.5; ix.beginPath(); ix.arc((P.hash(seed + 1, i) - 0.5) * w, (P.hash(seed + 2, i) - 0.5) * h, 1 + P.hash(seed + 3, i) * 4, 0, 2 * PI); ix.fill(); }
    c.globalAlpha = k === 0 ? 0.75 : 0.92; c.drawImage(ink, -(w + 20) / 2, -(h + 20) / 2); c.restore();
  }
  MG.scene('gcStamp', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), k = P.ks(t, (row.at ?? box.start + 0.2) - box.start);
      stamp(c, row.text, z.x + z.w / 2, z.y + z.h * 0.45, -8 * DEG, k, seedOf(sel(row)), row.ink);   // ink: e.g. '#E5322D' on black pages / dark footage, where black ink vanishes
      if (k >= 0 && k < 2) P.flecks(c, [[z.x + z.w * 0.2, z.y + z.h * 0.55, -1, 0.5], [z.x + z.w * 0.8, z.y + z.h * 0.35, 1, -0.5]], k, seedOf(sel(row)) + 1, 6);
    },
  });

  // ---------------------------------------------------------------- compare: pasted cards with a ransom VS
  // row: {title?, items[{label, sub?, at}], vs? (default on for 2)}
  MG.scene('gcCompare', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), items = row.items || [], n = items.length, id = seedOf(sel(row)), top = row.title ? 110 : 0;
      zoneTitle(c, row, z, box, t);
      const gap = n === 2 ? 130 : 40, cw = (z.w - (n - 1) * gap) / n, chh = Math.min(520, z.h - top - 100), cy = z.y + top + (z.h - top) / 2;
      const ei = row.emphasisItem ?? 0, ek = emK(t, box, row, items[ei]?.at ?? box.start), bbs = [];
      items.forEach((it, i) => {
        // default: the two sides are pushed in from opposite edges
        const mv = { kind: it.enter || row.enter || (n === 2 ? 'slide' : 'drop'), from: it.from || (i === 0 ? 'left' : 'right'), energy: it.energy || row.energy, seed: id + i };
        const e = env(t, box, it.at ?? box.start + 0.3, 3, mv); if (!e) return;
        const x = z.x + cw / 2 + i * (cw + gap), rot = (i % 2 ? 3 : -3.5) * DEG, [jx, jy, jr] = P.jit(id + i, t, e.moving ? 2 : 1, e.moving ? 12 : 12);
        bbs[i] = { x: x - cw / 2, y: cy - chh / 2, w: cw, h: chh };
        c.save(); c.translate(x + jx + e.dx + 30 * e.lift, cy + jy + e.dy - 40 * e.lift); c.rotate(rot + jr + (e.rot || 0)); c.scale(e.s, e.s);
        P.shadow(c, e.lift); P.cutQuad(c, cw, chh, id + 10 + i, 8); c.fillStyle = i % 2 ? P.PAT.news : '#FAFAF7'; c.fill(); P.noShadow(c);
        if (i % 2) { c.fillStyle = 'rgba(240,233,218,.72)'; c.fill(); }
        let size = 110; c.font = `400 ${size}px "Anton"`; while (c.measureText(String(it.label).toUpperCase()).width > cw - 50 && size > 40) { size -= 6; c.font = `400 ${size}px "Anton"`; }
        c.fillStyle = '#141414'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(it.label).toUpperCase(), 0, -chh * 0.16);
        c.fillStyle = '#141414'; c.fillRect(-cw * 0.3, -chh * 0.16 + size * 0.62, cw * 0.6, 8);
        if (it.sub) { c.font = '900 50px "Playfair Display"'; c.fillStyle = '#141414'; const words = String(it.sub).split(' '), lines = []; let cur = '';
          for (const w of words) { const tt = cur ? cur + ' ' + w : w; if (cur && c.measureText(tt).width > cw - 60) { lines.push(cur); cur = w; } else cur = tt; } if (cur) lines.push(cur);
          lines.slice(0, 3).forEach((ln, k) => c.fillText(ln, 0, chh * 0.12 + k * 60)); }
        c.restore();
      });
      if (bbs[ei]) M.emphasis(c, row.emphasis, bbs[ei], ek, id, row.emphasisText);
      if (n === 2 && row.vs !== false && items.every((it) => P.ks(t, (it.at ?? box.start) - box.start) >= 0)) {
        const e = env(t, box, Math.max(...items.map((it) => it.at ?? box.start)) + 2 / 12, 2);
        if (e) P.chip(c, e, 'VS', '400 120px "Anton"', P.PAT.red, '#141414', 140, 140, id + 90, -6 * DEG, z.x + z.w / 2, cy, t);
      }
    },
  });

  // ---------------------------------------------------------------- cta: the keyword in ransom chips, the hand pointing
  // row: {keyword, label? (default COMMENT), at}
  MG.scene('gcCta', {
    preload: P.base,
    draw(c, t, row, box) {
      clear(c);
      const z = zoneAt(box.start), t0 = row.at ?? box.start + 0.3, id = seedOf(sel(row)), chars = [...String(row.keyword).toUpperCase()];
      const size = Math.min(260, z.w * 0.85 / Math.max(2, chars.length * 0.66)), cy = z.y + z.h * 0.46;
      const lab = env(t, box, t0 - 2 / 12, 2); if (lab) strip(c, row.label || 'Comment', z.x + z.w / 2, cy - size * 0.95, -3 * DEG, lab, id + 3, t, 70);
      c.font = `400 ${Math.round(size)}px "Anton"`;
      const ws = chars.map((ch) => c.measureText(ch).width + size * 0.2), total = ws.reduce((a, b) => a + b, 0);
      let x = z.x + z.w / 2 - total / 2;
      const STY = [[P.PAT.red, '#141414'], ['#141414', '#FAFAF7'], ['#FAFAF7', '#141414'], [P.PAT.news, '#141414']];
      chars.forEach((ch, i) => { const e = env(t, box, t0 + i / 12, 2), cw = ws[i]; x += cw; if (!e) return;
        const [bg, fg] = STY[i % STY.length]; P.chip(c, e, ch, `400 ${Math.round(size)}px "Anton"`, bg, fg, cw - 12, size * 1.05, id + 20 + i, (i % 2 ? 5 : -4) * DEG, x - cw / 2 + 30 * e.lift + e.dx, cy - 40 * e.lift + e.dy, t); });
      // the engraved hand slides in from the left and taps under the word
      const km = P.ks(t, t0 + (chars.length + 3) / 12 - box.start); if (km < -2) return;
      const PATH = [[-560, 40], [-180, 12], [-30, 0], [0, 0]], p = PATH[P.clamp(km + 2, 0, 3)], poke = (km === 2 || km === 6) ? 22 : 0;
      // tip under the first letter, so the hand itself lies inside the zone (the left 60 px are platform-unsafe)
      const tx = z.x + z.w / 2 - total / 2 + ws[0] * 0.7, ty = cy + size * 0.62;
      P.piece(c, P.I.maniR, tx + p[0] + poke, ty + p[1], { ax: P.I.maniTip[0], ay: P.I.maniTip[1], rot: -0.15, s: 0.62, lift: km < 1 ? 0.5 : 0, id: id + 5, t, ...P.boil(km < 1) });
    },
  });
})();
