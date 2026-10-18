// grid-collage engine core → window.GCC. Forked from paper-collage's core (itself lifted from mg-styles-15
// demos/06-collage/index.html @49052d80, MIT, © Vincentwei1021) and re-skinned for the "Motion Study" collage look
// (Rafizal Fasha, see REFERENCE.md): boiling graph paper instead of kraft, one yellow accent, greyscale hands.
// 12 fps stepping, seeded hand-placement jitter, the slap-on (squash + collapsing shadow),
// scissor-rimmed pieces, cut quads, torn strips, paper flecks, cut-paper scissors, ransom chips and the finishing
// pass. The halftone (mono + CMYK) and the paper-white scissor rim are ported from demos/06-collage/work/prep.py
// (numpy/cv2 → canvas) so cutouts are processed in the browser at their draw size; no Python on the reel path.
// Grain and dust are generated procedurally (the film's grain/dust/washi textures are not copied).
(() => {
  const PI = Math.PI, DEG = PI / 180;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  function hash(a, b = 0) { let h = (a * 374761393 + b * 668265263 + 1013904223) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  const K = (t) => Math.floor(t * 12 + 1e-4);              // 12 fps step index
  const ks = (t, t0) => K(t) - Math.round(t0 * 12);         // steps since cue
  function jit(id, t, amp = 2, fps = 12) {                  // seeded hand-placement jitter (px, px, rad)
    const k = Math.floor(t * fps + 1e-4);
    return [(hash(id, k) * 2 - 1) * amp, (hash(id + 71, k) * 2 - 1) * amp, (hash(id + 913, k) * 2 - 1) * amp * 0.2 * DEG];
  }
  // slap: a piece drops from "camera" onto the page, hitting exactly on t0 (squash on impact, shadow collapses)
  function slap(t, t0, pre = 3) {
    const k = ks(t, t0);
    if (k < -pre) return null;
    if (k < 0) { const u = -k / pre; return { s: 1 + 0.38 * u * u + 0.05 * u, lift: u, k }; }
    if (k === 0) return { s: 0.972, lift: 0, k, sq: 1 };
    if (k === 1) return { s: 1.01, lift: 0.03, k };
    return { s: 1, lift: 0, k };
  }
  // lift-off: the reverse of a slap over the last `n` steps before t1 (null once gone)
  function liftOff(t, t1, n = 2) {
    const k = ks(t, t1);
    if (k >= 0) return null;
    if (k < -n) return { s: 1, lift: 0, dx: 0, dy: 0 };
    const u = (n + k + 1) / (n + 1);
    return { s: 1 + 0.25 * u, lift: u, dx: 160 * u * u, dy: -220 * u * u };
  }
  const boil = (moving) => (moving ? { amp: 2, fps: 12 } : { amp: 1.3, fps: 12 });
  function shadow(c, lift = 0, a = 0.36) {
    c.shadowColor = `rgba(10,10,10,${a + 0.08 * Math.min(lift, 1)})`;
    c.shadowBlur = 5 + lift * 34; c.shadowOffsetX = 3 + lift * 24; c.shadowOffsetY = 5 + lift * 34;
  }
  function noShadow(c) { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetX = 0; c.shadowOffsetY = 0; }
  function piece(c, img, x, y, o = {}) {
    const { rot = 0, s = 1, ax = 0.5, ay = 0.5, lift = 0, id = 1, t = 0, amp = 2, fps = 12, alpha = 1, sh = true } = o;
    const [jx, jy, jr] = amp ? jit(id, t, amp, fps) : [0, 0, 0];
    c.save(); c.translate(x + jx, y + jy); c.rotate(rot + jr); c.scale(s, s);
    if (sh) shadow(c, lift); c.globalAlpha = alpha;
    c.drawImage(img, -img.width * ax, -img.height * ay);
    c.restore();
  }
  const off = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function rimmed(img, r, col = '#FAFAF7') {                // paper-white scissor rim: dilate the alpha by r px
    const p = Math.ceil(r) + 2, c = off(img.width + 2 * p, img.height + 2 * p), x = c.getContext('2d');
    for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * PI; x.drawImage(img, p + Math.cos(a) * r, p + Math.sin(a) * r); }
    x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-over'; x.drawImage(img, p, p); c.pad = p; return c;
  }
  function cutQuad(c, w, h, seed, j = 5) {
    const p = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    c.beginPath();
    p.forEach(([x, y], i) => { const dx = (hash(seed, i) * 2 - 1) * j, dy = (hash(seed + 5, i) * 2 - 1) * j; i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy); });
    c.closePath();
  }
  function tornStrip(c, w, h, seed, rough = 10) {
    c.beginPath(); c.moveTo(-w / 2, -h / 2);
    for (let i = 1; i <= 24; i++) c.lineTo(-w / 2 + w * i / 24, -h / 2 + (hash(seed, i) - 0.5) * 3);
    for (let i = 1; i <= 10; i++) c.lineTo(w / 2 + (hash(seed + 1, i) - 0.5) * rough * 2, -h / 2 + h * i / 10);
    for (let i = 1; i <= 24; i++) c.lineTo(w / 2 - w * i / 24, h / 2 + (hash(seed + 2, i) - 0.5) * 3);
    for (let i = 1; i < 10; i++) c.lineTo(-w / 2 + (hash(seed + 3, i) - 0.5) * rough * 2, h / 2 - h * i / 10);
    c.closePath();
  }
  // a torn edge along a long side only (for full-width paper sheets): top edge torn, others straight
  function tornSheet(c, w, h, seed, rough = 14) {
    c.beginPath(); c.moveTo(-w / 2, h / 2); c.lineTo(-w / 2, -h / 2);
    for (let i = 1; i <= 60; i++) c.lineTo(-w / 2 + w * i / 60, -h / 2 + (hash(seed, i) - 0.5) * rough * 2 + Math.sin(i * 0.7 + seed) * rough * 0.5);
    c.lineTo(w / 2, h / 2); c.closePath();
  }
  // paper fibre / dust flecks puffing out of an impact for 2 steps (k = 0, 1). pts: [x, y, dirx, diry]
  function flecks(c, pts, k, seed, n = 6) {
    if (k < 0 || k > 1) return;
    c.save(); noShadow(c); c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const [px, py, dx, dy] = pts[i % pts.length];
      const a = Math.atan2(dy, dx) + (hash(seed, i) - 0.5) * 1.1, d = (12 + hash(seed + 1, i) * 22) * (k + 1);
      const x = px + Math.cos(a) * d, y = py + Math.sin(a) * d;
      c.globalAlpha = k ? 0.45 : 0.92;
      if (i % 3 === 2) { c.fillStyle = 'rgba(20,20,20,.85)'; c.beginPath(); c.arc(x, y, 2 + hash(seed + 2, i) * 2.5, 0, 2 * PI); c.fill(); }
      else {
        const L = 10 + hash(seed + 3, i) * 14, b = a + (hash(seed + 4, i) - 0.5) * 2.2;
        c.strokeStyle = '#FAFAF7'; c.lineWidth = 2.6;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(b) * L * 0.6, y + Math.sin(b) * L * 0.6, x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke();
      }
    }
    c.restore();
  }
  // cut-paper scissors (two blades on a pivot)
  function scissors(c, x, y, rot, open, s = 1) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    for (const pass of [0, 1]) for (const sgn of [-1, 1]) {
      c.save(); c.rotate(sgn * open);
      c.beginPath(); c.moveTo(-8, 0); c.lineTo(110, 0); c.lineTo(86, 5 * sgn); c.lineTo(30, 10 * sgn); c.lineTo(-8, 9 * sgn); c.closePath();
      c.lineWidth = pass ? 0 : 11; c.strokeStyle = '#FAFAF7'; c.fillStyle = '#141414'; c.lineJoin = 'miter';
      if (!pass) { shadow(c, 0.25); c.stroke(); noShadow(c); } else c.fill();
      c.beginPath(); c.ellipse(-50, 18 * -sgn, 22, 15, 0.25 * sgn, 0, 2 * PI);
      c.lineWidth = pass ? 9 : 19; c.strokeStyle = pass ? (sgn > 0 ? '#141414' : '#141414') : '#FAFAF7'; c.stroke();
      c.beginPath(); c.moveTo(-4, 0); c.lineTo(-32, 11 * -sgn); c.lineWidth = pass ? 8 : 18; c.stroke();
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, 4, 0, 2 * PI); c.fillStyle = '#FAFAF7'; c.fill();
    c.restore();
  }
  // ransom-note chip: a white cut quad with a coloured cut quad on top and one glyph/word
  function chip(c, S, txt, font, bg, fg, w, h, seed, rot, x, y, t) {
    const [jx, jy, jr] = jit(seed, t, S.lift > 0 ? 2 : 1.1, S.lift > 0 ? 12 : 12);
    c.save(); c.translate(x + jx, y + jy); c.rotate(rot + jr); c.scale(S.s, S.s);
    cutQuad(c, w + 12, h + 12, seed, 5); c.fillStyle = '#FAFAF7'; shadow(c, S.lift); c.fill(); noShadow(c);
    cutQuad(c, w, h, seed + 9, 4); c.fillStyle = bg; c.fill();
    if (bg === PAT.news) { c.fillStyle = 'rgba(246,246,242,.55)'; c.fill(); }
    c.fillStyle = fg; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(txt, 0, h * 0.04);
    c.restore();
  }
  function monoText(c, s, x, y, size = 19, color = 'rgba(20,20,20,.82)', ls = 3, align = 'left') {
    c.save(); c.font = `500 ${size}px "IBM Plex Mono"`; c.letterSpacing = ls + 'px'; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
    c.fillText(s, x, y); c.restore();
  }

  // ------------------------------------------------------------------ halftone (port of work/prep.py)
  const PAPER_W = [246, 246, 242], INK = [28, 24, 20];
  const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
  const spot = (x, y, period, cs, sn) => { const u = (x * cs + y * sn) / period, v = (-x * sn + y * cs) / period; return (Math.cos(2 * PI * u) + Math.cos(2 * PI * v)) * 0.25 + 0.5; };
  const screen = (cov, x, y, period, cs, sn) => clamp((cov - spot(x, y, period, cs, sn)) / (1.6 / period) + 0.5, 0, 1);
  // Halftone an image (any CanvasImageSource) drawn at w × h. mode 'cmyk' (period 6, mix .6, sat 1.1) or 'mono'.
  function halftone(img, w, h, mode = 'cmyk', o = {}) {
    const c = off(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
    const id = x.getImageData(0, 0, c.width, c.height), d = id.data, W = c.width;
    if (mode === 'mono') {
      const { period = 6.5, lo = 0.06, hi = 0.93, gamma = 0.95, tone = 0.3 } = o, cs = Math.cos(45 * DEG), sn = Math.sin(45 * DEG);
      const tint = [0.96, 0.96, 0.95], tm = 0.96;
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        const L = clamp((lum(d[i], d[i + 1], d[i + 2]) / 255 - lo) / (hi - lo)) ** gamma;
        const ink = screen(1 - L, p % W, Math.floor(p / W), period, cs, sn);
        for (let ch = 0; ch < 3; ch++) { const base = PAPER_W[ch] * tint[ch] / tm * (1 - tone + tone * L); d[i + ch] = base * (1 - ink) + INK[ch] * ink; }
      }
    } else {
      const { period = 6, mix = 0.6, sat = 1.1 } = o;
      const SC = [[15, [0, 0.62, 0.88]], [75, [0.9, 0.12, 0.48]], [0, [1, 0.9, 0.05]], [45, [0.11, 0.1, 0.09]]].map(([a, col]) => [Math.cos(a * DEG), Math.sin(a * DEG), col]);
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        const px = p % W, py = Math.floor(p / W);
        let r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255; const gl = lum(r, g, b);
        r = clamp(gl + (r - gl) * sat); g = clamp(gl + (g - gl) * sat); b = clamp(gl + (b - gl) * sat);
        let C = 1 - r, M = 1 - g, Y = 1 - b; const Kk = Math.min(C, M, Y), den = 1 - Kk + 1e-5;
        C = (C - Kk) / den; M = (M - Kk) / den; Y = (Y - Kk) / den;
        const cov = [C, M, Y, Kk * 0.95];
        let o0 = PAPER_W[0] / 255, o1 = PAPER_W[1] / 255, o2 = PAPER_W[2] / 255;
        for (let k = 0; k < 4; k++) { const [cs, sn, col] = SC[k], ink = screen(cov[k], px, py, period, cs, sn);
          o0 *= 1 - ink + ink * col[0]; o1 *= 1 - ink + ink * col[1]; o2 *= 1 - ink + ink * col[2]; }
        d[i] = 255 * (r * (1 - mix) + o0 * mix); d[i + 1] = 255 * (g * (1 - mix) + o1 * mix); d[i + 2] = 255 * (b * (1 - mix) + o2 * mix);
      }
    }
    x.putImageData(id, 0, 0);
    return c;
  }
  // share of pixels with real transparency (a cut-out silhouette vs a plain photo)
  function alphaShare(img) {
    const c = off(64, 64), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 128) n++; return n / (64 * 64);
  }
  // Key out a near-white background connected to the image border (product shots on white). Returns a canvas
  // with alpha, or null when the border isn't mostly white.
  function keyWhite(img) {
    const w = Math.min(900, img.width), h = Math.round(img.height * w / img.width), c = off(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, w, h); const id = x.getImageData(0, 0, w, h), d = id.data;
    const white = (i) => { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], lo = Math.min(r, g, b); return lo > 226 && Math.max(r, g, b) - lo < 20; };
    let edge = 0, n = 0; for (let i = 0; i < w; i++) { n += 2; edge += white(i) + white((h - 1) * w + i); } for (let j = 0; j < h; j++) { n += 2; edge += white(j * w) + white(j * w + w - 1); }
    if (edge / n < 0.7) return null;
    const seen = new Uint8Array(w * h), st = [];
    const push = (i) => { if (!seen[i] && white(i)) { seen[i] = 1; st.push(i); } };
    for (let i = 0; i < w; i++) { push(i); push((h - 1) * w + i); } for (let j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
    while (st.length) { const i = st.pop(), px = i % w, py = (i / w) | 0; if (px > 0) push(i - 1); if (px < w - 1) push(i + 1); if (py > 0) push(i - w); if (py < h - 1) push(i + w); }
    let gone = 0; for (let i = 0; i < w * h; i++) if (seen[i]) { d[i * 4 + 3] = 0; gone++; }
    if (gone / (w * h) < 0.12 || gone / (w * h) > 0.88) return null;
    x.putImageData(id, 0, 0); return c;
  }
  // trim fully transparent margins
  function trim(img) {
    const c = off(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y += 2) for (let xx = 0; xx < c.width; xx += 2) if (d[(y * c.width + xx) * 4 + 3] > 25) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return c;
    const t = off(x1 - x0 + 2, y1 - y0 + 2); t.getContext('2d').drawImage(c, -x0, -y0); return t;
  }

  // ------------------------------------------------------------------ assets, patterns, finishing
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('load ' + src)); i.src = src; });
  const I = {}, PAT = {};
  let ready = null;
  // Shared preload: page textures, fonts, procedural grain + dust. Every scene awaits it.
  function base() {
    if (ready) return ready;
    ready = (async () => {
      const ctx = document.createElement('canvas').getContext('2d');
      [I.news_a, I.news_b, I.manicule] = await Promise.all(['news_a.png', 'news_b.png', 'manicule.png'].map((f) => load(MG.url(f))));
      PAT.news = ctx.createPattern(I.news_a, 'repeat');
      // a sheet of graph paper as a pattern (slam transitions, cards): 45 px squares
      I.gridTile = gridTile(false); PAT.kraft = ctx.createPattern(I.gridTile, 'repeat');
      I.maniR = rimmed(I.manicule, 3.5);
      I.maniTip = [(654 + I.maniR.pad) / I.maniR.width, (71 + I.maniR.pad) / I.maniR.height];
      // the one accent: yellow riso stock, procedural (PAT.red keeps its name so every block uses the accent)
      const red = off(512, 512), rx = red.getContext('2d'), rd = rx.createImageData(512, 512);
      for (let i = 0; i < 512 * 512; i++) { const n = hash(i, 4) * 0.1 + (hash(i >> 3, 9) - 0.5) * 0.05; rd.data[i * 4] = 242 * (0.95 + n * 0.5); rd.data[i * 4 + 1] = 183 * (0.93 + n); rd.data[i * 4 + 2] = 5 + 30 * n; rd.data[i * 4 + 3] = 255; }
      rx.putImageData(rd, 0, 0); PAT.red = ctx.createPattern(red, 'repeat');
      // film grain: seeded luminance noise, 512²
      const g = off(512, 512), gx = g.getContext('2d'), gd = gx.createImageData(512, 512);
      // light/dark specks in the alpha channel: the overlay canvas sits on its own layer, so blend modes there
      // would have nothing below to blend with — everything in finish() is plain source-over
      for (let i = 0; i < 512 * 512; i++) { const v = (hash(i, 1) + hash(i, 2) + hash(i, 3) - 1.5) / 1.5; gd.data[i * 4] = gd.data[i * 4 + 1] = gd.data[i * 4 + 2] = v > 0 ? 255 : 20; gd.data[i * 4 + 3] = Math.abs(v) * 255; }
      gx.putImageData(gd, 0, 0); I.grain = g;
      // two dust plates: specks + curled fibres (dark, for multiply)
      I.dust = [0, 1, 2, 3].map((n) => { const c = off(1080, 1920), x = c.getContext('2d');
        for (let i = 0; i < 260; i++) { const px = hash(i, 11 + n) * 1080, py = hash(i, 21 + n) * 1920, r = 0.6 + hash(i, 31 + n) * 1.8; x.fillStyle = `rgba(60,60,60,${0.2 + hash(i, 41 + n) * 0.45})`; x.beginPath(); x.arc(px, py, r, 0, 2 * PI); x.fill(); }
        x.lineCap = 'round';
        for (let i = 0; i < 26; i++) { const px = hash(i, 51 + n) * 1080, py = hash(i, 61 + n) * 1920, L = 12 + hash(i, 71 + n) * 34, a = hash(i, 81 + n) * 2 * PI;
          x.strokeStyle = `rgba(60,60,60,${0.2 + hash(i, 91 + n) * 0.3})`; x.lineWidth = 0.8 + hash(i, 101 + n);
          x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + Math.cos(a) * L * 0.5 + 8, py + Math.sin(a) * L * 0.5 - 6, px + Math.cos(a + 1) * L * 0.8, py + Math.sin(a + 1) * L * 0.8, px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); }
        return c; });
      for (const f of ['400 100px "Anton"', '400 100px "Bebas Neue"', '900 100px "Playfair Display"', '500 30px "IBM Plex Mono"', '600 30px "IBM Plex Mono"'])
        await document.fonts.load(f, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?&+-.,');
    })();
    return ready;
  }
  // grain + dust over a W × H frame (source-over on a transparent layer above everything): a fresh dust plate
  // and grain offset every 12 fps drawing — the scanned page is re-shot each frame, so nothing is ever dead still
  function finish(c, t, W, H) {
    const k = K(t);
    c.save(); c.globalAlpha = 0.07;
    const gp = c.createPattern(I.grain, 'repeat'); c.translate(-Math.floor(hash(k, 1) * 300), -Math.floor(hash(k, 2) * 300)); c.fillStyle = gp; c.fillRect(0, 0, W + 600, H + 600); c.restore();
    c.save(); c.globalAlpha = 0.38; c.drawImage(I.dust[k % 4], (hash(k, 5) - 0.5) * 6, (hash(k, 6) - 0.5) * 6, W, H); c.restore();
  }

  // ------------------------------------------------------------------ graph paper (the page)
  const SQ = 45;                                            // square size (px), 24 columns across 1080
  function gridTile(dark) {
    const c = off(SQ * 8, SQ * 8), x = c.getContext('2d');
    x.fillStyle = dark ? '#121212' : '#F5F5F2'; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = dark ? 'rgba(150,150,150,.42)' : 'rgba(120,124,128,.55)'; x.lineWidth = 1.6;
    for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * SQ + 0.5, 0); x.lineTo(i * SQ + 0.5, c.height); x.stroke(); x.beginPath(); x.moveTo(0, i * SQ + 0.5); x.lineTo(c.width, i * SQ + 0.5); x.stroke(); }
    return c;
  }
  // The page, re-shot every drawing: the grid shifts ±1 px and its lines wobble a hair (scan jitter), paper fibre
  // flecks are re-scattered, and an optional scanned texture (library) is multiplied in, cycling per drawing.
  // dark = the black-grid variant (hard-cut invert on beats).
  const PAGE = {};
  function gridPage(c, t, W, H, dark = false, textures = []) {
    const k = K(t), key = dark ? 'd' : 'l';
    if (!PAGE[key]) {                                       // 3 slightly different scans of the same sheet
      PAGE[key] = [0, 1, 2].map((n) => {
        const p = off(W + SQ * 2, H + SQ * 2), x = p.getContext('2d');
        x.fillStyle = dark ? '#111' : '#F5F5F2'; x.fillRect(0, 0, p.width, p.height);
        x.strokeStyle = dark ? 'rgba(150,150,150,.40)' : 'rgba(118,122,126,.55)'; x.lineWidth = 1.7;
        for (let i = 0; i * SQ <= p.width; i++) { const wob = (hash(n * 97 + i, 3) - 0.5) * 1.2; x.beginPath(); x.moveTo(i * SQ + wob, 0); x.lineTo(i * SQ - wob, p.height); x.stroke(); }
        for (let j = 0; j * SQ <= p.height; j++) { const wob = (hash(n * 89 + j, 4) - 0.5) * 1.2; x.beginPath(); x.moveTo(0, j * SQ + wob); x.lineTo(p.width, j * SQ - wob); x.stroke(); }
        // paper fibre: faint grey blotches + specks
        for (let i = 0; i < 900; i++) { const px = hash(i, 200 + n) * p.width, py = hash(i, 300 + n) * p.height, r = 0.5 + hash(i, 400 + n) * 1.6;
          x.fillStyle = dark ? `rgba(220,220,220,${0.05 + hash(i, 500 + n) * 0.12})` : `rgba(90,90,90,${0.05 + hash(i, 500 + n) * 0.16})`; x.beginPath(); x.arc(px, py, r, 0, 2 * PI); x.fill(); }
        for (let i = 0; i < 40; i++) { const px = hash(i, 600 + n) * p.width, py = hash(i, 700 + n) * p.height, R = 40 + hash(i, 800 + n) * 160;
          const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, dark ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.03)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - R, py - R, 2 * R, 2 * R); }
        return p;
      });
    }
    const pg = PAGE[key][k % 3];
    c.drawImage(pg, -SQ + Math.round((hash(k, 11) - 0.5) * 2), -SQ + Math.round((hash(k, 12) - 0.5) * 2));
    if (textures.length) {                                  // scanned paper from the library, multiplied, per drawing
      const tx = textures[k % textures.length];
      c.save(); c.globalCompositeOperation = dark ? 'screen' : 'multiply'; c.globalAlpha = dark ? 0.06 : 0.09;
      if (dark) c.filter = 'invert(1) grayscale(1)'; else c.filter = 'grayscale(1) contrast(0.7) brightness(1.25)';
      const s = Math.max(W / tx.width, H / tx.height) * 1.04;
      c.drawImage(tx, (W - tx.width * s) / 2 + (hash(k, 13) - 0.5) * 20, (H - tx.height * s) / 2 + (hash(k, 14) - 0.5) * 20, tx.width * s, tx.height * s);
      c.restore();
    }
  }

  // ------------------------------------------------------------------ the accent kit (one colour: yellow)
  const YEL = '#F2B705', INKC = '#141414';
  // starburst: n spikes, grows over 3 drawings from k = 0 (impact frame) — s = 0.55, 1.1, 1
  function starburst(c, x, y, R, k, seed, o = {}) {
    if (k < 0) return;
    const { n = 14, fill = YEL, rim = true, hold = 99 } = o; if (k > hold) return;
    const s = [0.55, 1.12, 1][Math.min(k, 2)], [jx, jy, jr] = jit(seed, k / 12, 1.4, 12);
    c.save(); c.translate(x + jx, y + jy); c.rotate(hash(seed, 1) * PI + jr); c.scale(s, s);
    c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 2 * PI, r = i % 2 ? R * (0.5 + hash(seed, i) * 0.1) : R * (0.9 + hash(seed, i + 9) * 0.22); i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); if (rim) { c.lineWidth = 10; c.strokeStyle = '#F7F6F2'; c.stroke(); } c.fillStyle = fill; c.fill();
    c.restore();
  }
  // sparks: little 8-point yellow stars that pop in around a point and grow over 3 drawings, then twinkle
  function sparks(c, x, y, R, k, seed, n = 3) {
    if (k < 0) return;
    for (let i = 0; i < n; i++) {
      const kk = k - i; if (kk < 0) continue;
      const a = hash(seed, i) * 2 * PI, d = R * (0.85 + hash(seed, i + 3) * 0.4), r = (14 + hash(seed, i + 6) * 16) * [0.35, 0.7, 1][Math.min(kk, 2)] * (kk > 2 ? 0.85 + 0.15 * ((kk + i) % 2) : 1);
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      c.save(); c.translate(px, py); c.rotate(kk * 0.2); c.beginPath();
      for (let j = 0; j < 16; j++) { const aa = j / 16 * 2 * PI, rr = j % 2 ? r * 0.38 : r; j ? c.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr) : c.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
      c.closePath(); c.fillStyle = YEL; c.fill(); c.restore();
    }
  }
  // ring: thin yellow outline circle with a soft glow (the camera / radio frame in the references)
  function ring(c, x, y, R, k, seed, o = {}) {
    if (k < 0) return;
    const u = [0.7, 1.04, 1][Math.min(k, 2)], [jx, jy] = jit(seed, k / 12, 1, 12);
    c.save(); c.strokeStyle = o.color || YEL; c.lineWidth = o.lw || 7; c.shadowColor = 'rgba(242,183,5,.55)'; c.shadowBlur = 14;
    c.beginPath(); c.arc(x + jx, y + jy, R * u, 0, 2 * PI); c.stroke(); c.restore();
  }
  // scalloped frame lines: yellow arcs along the top and bottom edges (the camera beat)
  function scallops(c, W, H, k, seed, o = {}) {
    if (k < 0) return;
    const { y0 = 80, y1 = H - 80, n = 3 } = o, w = W / n, u = Math.min(1, (k + 1) / 3);
    c.save(); c.strokeStyle = YEL; c.lineWidth = 6; c.shadowColor = 'rgba(242,183,5,.4)'; c.shadowBlur = 10;
    for (const [y, dir] of [[y0, 1], [y1, -1]]) {
      c.beginPath();
      for (let i = 0; i < n; i++) { const cx = w * (i + 0.5); c.moveTo(cx - w / 2, y); c.quadraticCurveTo(cx, y + dir * 120 * u, cx + w / 2, y); }
      c.stroke();
    }
    c.restore(); void seed;
  }
  // card flip: an element turns on its vertical axis from edge-on (≈4 drawings), small tilt overshoot.
  // Returns {sx, rot} for a k (drawings since the landing frame; negative while flipping in). out = flip away.
  function cardFlip(k, out = false) {
    if (!out) {
      const F = [[0.04, -9], [0.32, -7], [0.7, -3], [1.06, 2.5], [0.98, -1], [1, 0]];
      const i = k + 3; if (i < 0) return null; const [sx, r] = F[Math.min(i, F.length - 1)]; return { sx, rot: r * DEG, moving: i < F.length - 1 };
    }
    const F = [[1, 0], [0.7, 4], [0.3, 8], [0.04, 10]];
    if (k < 0) return { sx: 1, rot: 0, moving: false }; if (k >= F.length) return null; const [sx, r] = F[k]; return { sx, rot: r * DEG, moving: true };
  }
  // greyscale hand: desaturate + lift contrast (the references' B&W photo hands), cached per image
  const greyCache = new Map();
  function greyHand(img) {
    if (greyCache.has(img)) return greyCache.get(img);
    const c = off(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) { let L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; L = clamp((L - 0.58) * 1.45 + 0.5); L = L ** 1.1 * 232 + 10; d[i] = d[i + 1] = d[i + 2] = L; }
    x.putImageData(id, 0, 0); greyCache.set(img, c); return c;
  }

  window.GCC = { PI, DEG, clamp, lerp, hash, K, ks, jit, slap, liftOff, boil, shadow, noShadow, piece, off, rimmed, cutQuad, tornStrip, tornSheet,
    flecks, scissors, chip, monoText, halftone, alphaShare, keyWhite, trim, load, base, finish, gridPage, gridTile, starburst, sparks, ring, scallops, cardFlip, greyHand, YEL, INKC, SQ, I, PAT };
})();
