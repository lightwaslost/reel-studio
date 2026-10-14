// paper-collage engine core → window.PCC. Lifted from mg-styles-15 demos/06-collage/index.html @49052d80
// (MIT, © Vincentwei1021): 12 fps stepping, seeded hand-placement jitter, the slap-on (squash + collapsing shadow),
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
  const boil = (moving) => (moving ? { amp: 2, fps: 12 } : { amp: 1.1, fps: 6 });
  function shadow(c, lift = 0, a = 0.36) {
    c.shadowColor = `rgba(34,20,8,${a + 0.08 * Math.min(lift, 1)})`;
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
  function rimmed(img, r, col = '#F4EFE4') {                // paper-white scissor rim: dilate the alpha by r px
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
      if (i % 3 === 2) { c.fillStyle = 'rgba(30,20,10,.85)'; c.beginPath(); c.arc(x, y, 2 + hash(seed + 2, i) * 2.5, 0, 2 * PI); c.fill(); }
      else {
        const L = 10 + hash(seed + 3, i) * 14, b = a + (hash(seed + 4, i) - 0.5) * 2.2;
        c.strokeStyle = '#F3EDDF'; c.lineWidth = 2.6;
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
      c.lineWidth = pass ? 0 : 11; c.strokeStyle = '#F2ECDF'; c.fillStyle = '#16130F'; c.lineJoin = 'miter';
      if (!pass) { shadow(c, 0.25); c.stroke(); noShadow(c); } else c.fill();
      c.beginPath(); c.ellipse(-50, 18 * -sgn, 22, 15, 0.25 * sgn, 0, 2 * PI);
      c.lineWidth = pass ? 9 : 19; c.strokeStyle = pass ? (sgn > 0 ? '#D2261C' : '#16130F') : '#F2ECDF'; c.stroke();
      c.beginPath(); c.moveTo(-4, 0); c.lineTo(-32, 11 * -sgn); c.lineWidth = pass ? 8 : 18; c.stroke();
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, 4, 0, 2 * PI); c.fillStyle = '#F2ECDF'; c.fill();
    c.restore();
  }
  // ransom-note chip: a white cut quad with a coloured cut quad on top and one glyph/word
  function chip(c, S, txt, font, bg, fg, w, h, seed, rot, x, y, t) {
    const [jx, jy, jr] = jit(seed, t, S.lift > 0 ? 2 : 1.1, S.lift > 0 ? 12 : 6);
    c.save(); c.translate(x + jx, y + jy); c.rotate(rot + jr); c.scale(S.s, S.s);
    cutQuad(c, w + 12, h + 12, seed, 5); c.fillStyle = '#F2ECDF'; shadow(c, S.lift); c.fill(); noShadow(c);
    cutQuad(c, w, h, seed + 9, 4); c.fillStyle = bg; c.fill();
    if (bg === PAT.news) { c.fillStyle = 'rgba(236,229,214,.55)'; c.fill(); }
    c.fillStyle = fg; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(txt, 0, h * 0.04);
    c.restore();
  }
  function monoText(c, s, x, y, size = 19, color = 'rgba(22,19,15,.82)', ls = 3, align = 'left') {
    c.save(); c.font = `500 ${size}px "IBM Plex Mono"`; c.letterSpacing = ls + 'px'; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
    c.fillText(s, x, y); c.restore();
  }

  // ------------------------------------------------------------------ halftone (port of work/prep.py)
  const PAPER_W = [244, 239, 228], INK = [28, 24, 20];
  const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
  const spot = (x, y, period, cs, sn) => { const u = (x * cs + y * sn) / period, v = (-x * sn + y * cs) / period; return (Math.cos(2 * PI * u) + Math.cos(2 * PI * v)) * 0.25 + 0.5; };
  const screen = (cov, x, y, period, cs, sn) => clamp((cov - spot(x, y, period, cs, sn)) / (1.6 / period) + 0.5, 0, 1);
  // Halftone an image (any CanvasImageSource) drawn at w × h. mode 'cmyk' (period 6, mix .6, sat 1.1) or 'mono'.
  function halftone(img, w, h, mode = 'cmyk', o = {}) {
    const c = off(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
    const id = x.getImageData(0, 0, c.width, c.height), d = id.data, W = c.width;
    if (mode === 'mono') {
      const { period = 6.5, lo = 0.06, hi = 0.93, gamma = 0.95, tone = 0.3 } = o, cs = Math.cos(45 * DEG), sn = Math.sin(45 * DEG);
      const tint = [0.93, 0.88, 0.78], tm = 0.93;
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
      [I.kraft, I.news_a, I.news_b, I.manicule] = await Promise.all(['page_kraft.jpg', 'news_a.png', 'news_b.png', 'manicule.png'].map((f) => load(MG.url(f))));
      PAT.news = ctx.createPattern(I.news_a, 'repeat'); PAT.kraft = ctx.createPattern(I.kraft, 'repeat');
      I.maniR = rimmed(I.manicule, 3.5);
      I.maniTip = [(654 + I.maniR.pad) / I.maniR.width, (71 + I.maniR.pad) / I.maniR.height];
      // red riso stock, procedural (the film's red page uses an unlicensed riso texture)
      const red = off(512, 512), rx = red.getContext('2d'), rd = rx.createImageData(512, 512);
      for (let i = 0; i < 512 * 512; i++) { const n = hash(i, 4) * 0.16 + (hash(i >> 3, 9) - 0.5) * 0.06; rd.data[i * 4] = 210 * (0.92 + n); rd.data[i * 4 + 1] = 38 * (0.9 + n); rd.data[i * 4 + 2] = 28 * (0.9 + n); rd.data[i * 4 + 3] = 255; }
      rx.putImageData(rd, 0, 0); PAT.red = ctx.createPattern(red, 'repeat');
      // film grain: seeded luminance noise, 512²
      const g = off(512, 512), gx = g.getContext('2d'), gd = gx.createImageData(512, 512);
      // light/dark specks in the alpha channel: the overlay canvas sits on its own layer, so blend modes there
      // would have nothing below to blend with — everything in finish() is plain source-over
      for (let i = 0; i < 512 * 512; i++) { const v = (hash(i, 1) + hash(i, 2) + hash(i, 3) - 1.5) / 1.5; gd.data[i * 4] = gd.data[i * 4 + 1] = gd.data[i * 4 + 2] = v > 0 ? 255 : 20; gd.data[i * 4 + 3] = Math.abs(v) * 255; }
      gx.putImageData(gd, 0, 0); I.grain = g;
      // two dust plates: specks + curled fibres (dark, for multiply)
      I.dust = [0, 1].map((n) => { const c = off(1080, 1920), x = c.getContext('2d');
        for (let i = 0; i < 260; i++) { const px = hash(i, 11 + n) * 1080, py = hash(i, 21 + n) * 1920, r = 0.6 + hash(i, 31 + n) * 1.8; x.fillStyle = `rgba(40,30,20,${0.25 + hash(i, 41 + n) * 0.5})`; x.beginPath(); x.arc(px, py, r, 0, 2 * PI); x.fill(); }
        x.lineCap = 'round';
        for (let i = 0; i < 26; i++) { const px = hash(i, 51 + n) * 1080, py = hash(i, 61 + n) * 1920, L = 12 + hash(i, 71 + n) * 34, a = hash(i, 81 + n) * 2 * PI;
          x.strokeStyle = `rgba(40,30,20,${0.25 + hash(i, 91 + n) * 0.35})`; x.lineWidth = 0.8 + hash(i, 101 + n);
          x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + Math.cos(a) * L * 0.5 + 8, py + Math.sin(a) * L * 0.5 - 6, px + Math.cos(a + 1) * L * 0.8, py + Math.sin(a + 1) * L * 0.8, px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); }
        return c; });
      for (const f of ['400 100px "Anton"', '400 100px "Bebas Neue"', '900 100px "Playfair Display"', '500 30px "IBM Plex Mono"', '600 30px "IBM Plex Mono"'])
        await document.fonts.load(f, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?&+-.,');
    })();
    return ready;
  }
  // grain + dust + warm vignette over a W × H frame (source-over on a transparent layer above everything)
  function finish(c, t, W, H) {
    const k = K(t);
    c.save(); c.globalAlpha = 0.10;
    const gp = c.createPattern(I.grain, 'repeat'); c.translate(-Math.floor(hash(k, 1) * 300), -Math.floor(hash(k, 2) * 300)); c.fillStyle = gp; c.fillRect(0, 0, W + 600, H + 600); c.restore();
    c.save(); c.globalAlpha = 0.6; c.drawImage(I.dust[Math.floor(k / 2) % 2], (k % 3) * -3, 0, W + 6, H); c.restore();
    const g = c.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.8);
    g.addColorStop(0, 'rgba(40,20,5,0)'); g.addColorStop(1, 'rgba(40,20,5,.26)');
    c.save(); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
  }
  // the kraft page, portrait: the landscape scan rotated a quarter turn
  function kraftPage(c, W, H) {
    c.save(); c.translate(W, 0); c.rotate(PI / 2); c.drawImage(I.kraft, 0, 0, H, W); c.restore();
  }

  window.PCC = { PI, DEG, clamp, lerp, hash, K, ks, jit, slap, liftOff, boil, shadow, noShadow, piece, off, rimmed, cutQuad, tornStrip, tornSheet,
    flecks, scissors, chip, monoText, halftone, alphaShare, keyWhite, trim, load, base, finish, kraftPage, I, PAT };
})();
