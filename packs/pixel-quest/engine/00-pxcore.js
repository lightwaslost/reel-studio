// pixel-quest engine core → window.PXQ. Lifted from mg-styles-15 demos/20-pixel/film.js @49052d80
// (MIT, © Vincentwei1021): 32-colour palette with six time-of-day stages and colour cycling, the indexed
// framebuffer + Bayer dither, the sprite system (hero, coins, slime, chest, sparks, puffs), the parallax world
// layers, 1-bit pixel-font text and the WebGL2 CRT pass. Changed for reels: framebuffers of any size (180 px
// wide panels, the 180-row world drawn at a vertical offset), no fixed 10 s choreography, no cue fetch.
(() => {
  const WH = 180, GROUND = 150;                           // world rows; ground line in world rows
  // ------------------------------------------------------------------ palette
  const HEX = ['0d0b1a', '1b1a33', '2a2f5a', '3d4a8a', '4f6fc0', '5b9bea', '8cc8f5', 'c8ecff', 'ffffff', '3b1f47', '6b2d5c', 'b0415f',
    'e8665a', 'f59a4a', 'ffd166', 'fff3b0', '0f2a2a', '1d4a3a', '2e7a45', '4fae4a', '93d65a', '2b1a1f', '5a3326', '8a5236', 'c07a45',
    'e8b27c', '7a1f2e', 'd23c3c', 'ffc9a0', '4a5270', '7d88a8', 'b8c2d9'];
  const MP = HEX.map((h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);
  const NSLOT = 128;
  const SM = []; for (let i = 0; i < NSLOT; i++) SM[i] = [0, 0, 0, 0, 0, 0];
  const M = (i) => 64 + i;                                 // direct (sprite) colours
  for (let i = 0; i < 32; i++) SM[64 + i] = [i, i, i, i, i, i];
  const E = {}; let nS = 1;
  const env = (n, a) => { E[n] = nS; SM[nS] = a; nS++; };
  //            DAY AFT GOLD SUNS DUSK NIGHT
  env('s0', [4, 4, 3, 3, 2, 1]); env('s1', [5, 5, 4, 10, 3, 2]); env('s2', [6, 6, 25, 11, 10, 3]);
  env('s3', [7, 15, 14, 12, 11, 9]); env('s4', [7, 14, 13, 13, 12, 10]);
  env('sun', [15, 15, 15, 14, 13, 13]); env('sunG', [8, 15, 14, 13, 12, 11]);
  env('clL', [8, 8, 15, 13, 11, 3]); env('clD', [31, 25, 24, 11, 10, 2]);
  env('mD', [5, 5, 29, 10, 9, 1]); env('mL', [6, 25, 24, 11, 10, 2]); env('mS', [8, 15, 15, 12, 11, 3]); env('mist', [6, 15, 14, 12, 10, 2]);
  env('rD', [29, 22, 22, 9, 9, 1]); env('rM', [30, 23, 24, 10, 10, 2]); env('rL', [31, 25, 28, 11, 11, 3]);
  env('fD', [17, 17, 17, 9, 9, 0]); env('fM', [18, 18, 18, 17, 16, 16]); env('fL', [19, 20, 20, 24, 17, 17]);
  env('hD', [17, 17, 17, 9, 16, 0]); env('hM', [18, 18, 18, 17, 17, 16]); env('hL', [19, 20, 20, 24, 18, 17]);
  env('gD', [18, 18, 18, 17, 16, 16]); env('gM', [19, 19, 19, 18, 17, 17]); env('gL', [20, 20, 20, 24, 18, 3]);
  env('dD', [22, 22, 22, 21, 21, 0]); env('dM', [23, 23, 23, 22, 22, 21]); env('dL', [24, 24, 24, 23, 23, 22]);
  env('flw', [8, 8, 15, 14, 11, 3]);
  const WAT = [[4, 4, 4, 10, 2, 1], [5, 5, 5, 11, 3, 2], [6, 6, 15, 10, 10, 2], [8, 8, 8, 12, 11, 30]];
  WAT.forEach((a, k) => env('w' + k, a));
  const WS = [E.w0, E.w1, E.w2, E.w3];
  for (let k = 0; k < 4; k++) env('st' + k, [8, 8, 8, 8, 8, 8]);
  const WFSEQ = [[0, 1, 1, 2, 3, 3, 2, 1], [1, 0, 0, 1, 1, 2, 3, 1]];
  const WFG = WFSEQ.map((q, g) => q.map((_, k) => { env('wf' + g + k, [0, 0, 0, 0, 0, 0]); return nS - 1; }));
  const STS = [E.st0, E.st1, E.st2, E.st3];
  const STAR_SEQ = [8, 31, 29, 31];
  const STAGES = { day: 0, afternoon: 1, golden: 2, sunset: 3, dusk: 4, night: 5 };

  function nearest(r, g, b) {
    let bi = 0, bd = 1e18;
    for (let i = 0; i < 32; i++) { const p = MP[i]; const d = 0.3 * (p[0] - r) ** 2 + 0.59 * (p[1] - g) ** 2 + 0.11 * (p[2] - b) ** 2; if (d < bd) { bd = d; bi = i; } }
    return bi;
  }
  const mixIdx = (a, b, t) => { const A = MP[a], B = MP[b]; return nearest(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
  // Slot → palette index for frame f at a stage (0–5); flash: 0 none, 1 white-out frame, 2 cream frame.
  function makeLUT(f, stage, flash = 0, out = null) {
    const lut = out || new Uint8Array(NSLOT), a = stage;
    for (let s = 0; s < NSLOT; s++) lut[s] = SM[s][a];
    const ph = Math.floor(f / 3);                           // colour cycling @10 fps
    for (let k = 0; k < 4; k++) lut[WS[k]] = SM[WS[(k - ph) & 3]][a];
    const sp = Math.floor(f / 4);
    for (let k = 0; k < 4; k++) lut[STS[k]] = STAR_SEQ[(k + sp) & 3];
    for (let g = 0; g < 2; g++) for (let k = 0; k < 8; k++) lut[WFG[g][k]] = WAT[WFSEQ[g][(k - f) & 7]][a];
    if (flash === 1) for (let s = 0; s < NSLOT; s++) lut[s] = s === M(0) ? 0 : 8;
    if (flash === 2) for (let s = 0; s < 64; s++) lut[s] = 15;
    return lut;
  }

  // ------------------------------------------------------------------ framebuffer + helpers
  let IB = null, W = 0, H = 0;
  const fbNew = (w, h) => ({ w, h, d: new Uint8Array(w * h) });
  const use = (fb) => { IB = fb.d; W = fb.w; H = fb.h; };
  const px = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) IB[y * W + x] = c; };
  const rect = (x, y, w, h, c) => { for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) IB[j * W + i] = c; };
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function rng(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function line(x0, y0, x1, y1, fn) { let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
    for (;;) { fn(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } }

  // ------------------------------------------------------------------ sprites
  const LEG = { k: M(0), w: M(8), r: M(27), R: M(26), o: M(12), s: M(28), S: M(25), b: M(4), B: M(3), y: M(14), Y: M(13),
    u: M(15), l: M(23), L: M(22), e: M(21), t: M(24), p: M(11), P: M(10), g: M(19), G: M(18), q: M(20), c: M(5), v: M(6),
    z: M(7), C: M(3), n: M(2), m: M(9), i: M(29), I: M(30), h: M(31), x: M(1) };
  function spr(rows) { const h = rows.length, w = Math.max(...rows.map((r) => r.length)); const d = new Uint8Array(w * h);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = LEG[r[x]]; if (c) d[y * w + x] = c; } }); return { w, h, d }; }
  function outline(s, col = M(0)) {
    const w = s.w + 2, h = s.h + 2, d = new Uint8Array(w * h);
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.d[y * s.w + x]) d[(y + 1) * w + x + 1] = s.d[y * s.w + x];
    const o = d.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!d[y * w + x]) {
      if ((x > 0 && d[y * w + x - 1]) || (x < w - 1 && d[y * w + x + 1]) || (y > 0 && d[(y - 1) * w + x]) || (y < h - 1 && d[(y + 1) * w + x])) o[y * w + x] = col;
    }
    return { w, h, d: o };
  }
  function blit(s, x, y, flip = false, remap = null) {
    for (let j = 0; j < s.h; j++) { const yy = y + j; if (yy < 0 || yy >= H) continue;
      for (let i = 0; i < s.w; i++) { const c = s.d[j * s.w + (flip ? s.w - 1 - i : i)]; if (!c) continue; const xx = x + i; if (xx < 0 || xx >= W) continue;
        IB[yy * W + xx] = remap ? (remap[c] ?? c) : c; } }
  }
  const O = (rows) => outline(spr(rows));

  const HEAD = spr(['...rrrrr...', '.rrrorrrrr.', 'rrrorrrrrrr', 'rrrrrRRRRrr', 'rRrrRssssRr', 'rRrRsssskss', 'RRrRsssskss', '.RRRSssssS.', '..RRRSSSS..']);
  const HEAD_BLINK = { ...HEAD, d: HEAD.d.map((c) => (c === M(0) ? M(25) : c)) };
  const RUN = [
    { bob: 0, bf: [-3, 3], ff: [3, 4], bh: [3, 1], fh: [-2, 2] },
    { bob: 1, bf: [-3, 2], ff: [1, 4], bh: [2, 2], fh: [-1, 3] },
    { bob: 0, bf: [0, 2], ff: [-1, 4], bh: [0, 3], fh: [1, 3] },
    { bob: 0, bf: [3, 4], ff: [-3, 3], bh: [-2, 2], fh: [3, 1] },
    { bob: 1, bf: [1, 4], ff: [-3, 2], bh: [-1, 3], fh: [2, 2] },
    { bob: 0, bf: [-1, 4], ff: [0, 2], bh: [1, 3], fh: [0, 3] },
  ];
  const POSE = {
    up: { bob: 0, bf: [-2, 2], ff: [2, 3], bh: [-3, -1], fh: [3, -3], tail: 'up' },
    down: { bob: 0, bf: [-2, 4], ff: [2, 3], bh: [-3, -2], fh: [2, -3], tail: 'down' },
    land: { bob: 2, bf: [-2, 4], ff: [2, 4], bh: [-3, 2], fh: [3, 2], tail: 'hang' },
    skid: { bob: 1, bf: [-1, 4], ff: [4, 4], bh: [-3, 0], fh: [-2, 1], tail: 'run1', lean: -1 },
    idle0: { bob: 0, bf: [-1, 4], ff: [1, 4], bh: [0, 3], fh: [0, 3], tail: 'hang' },
    idle1: { bob: 1, bf: [-1, 4], ff: [1, 4], bh: [0, 3], fh: [0, 3], tail: 'hang' },
    cheer: { bob: 0, bf: [-2, 4], ff: [2, 4], bh: [-5, -5], fh: [5, -5], tail: 'hang' },
    get0: { bob: 0, bf: [-2, 4], ff: [2, 4], be: [-5, -8], bh: [-2, -14], fe: [6, -8], fh: [2, -14], tail: 'hang', noHands: 1, lit: 1 },
    get1: { bob: 1, bf: [-2, 4], ff: [2, 4], be: [-5, -7], bh: [-2, -14], fe: [6, -7], fh: [2, -14], tail: 'hang', noHands: 1, hdy: -1, lit: 1 },
  };
  const TAILS = { run0: [0, 0, 1, 1, 1, 2], run1: [0, 1, 1, 2, 2, 3], run2: [0, 0, 0, 1, 2, 2], up: [0, 1, 2, 3, 4, 5], down: [0, -1, -1, -2, -2, -3] };
  function heroSprite(p, tailMode, blink) {
    const w = 26, h = 28, OX = 5, OY = 6, d = new Uint8Array(w * h);
    const P = (x, y, c) => { x += OX; y += OY; if (x >= 0 && x < w && y >= 0 && y < h) d[y * w + x] = c; };
    const b = p.bob, lean = p.lean || 0;
    const tm = p.tail || tailMode;
    if (tm === 'hang') { const pts = [[3, 5], [2, 6], [2, 7], [1, 8], [1, 9]]; pts.forEach(([x, y], i) => { P(x + lean, y + b, M(27)); if (i < 4) P(x - 1 + lean, y + b, M(26)); }); }
    else { const dy = TAILS[tm]; dy.forEach((v, i) => { const x = 3 - i + lean, y = 4 + b + v; P(x, y, M(27)); if (i < 5) P(x, y + 1, M(26)); }); }
    const arm = (sx, rx, e, hnd, c, cs, hc, hs, side) => { const y0 = 12 + b;
      const seg = (x0, y_0, x1, y1) => { const vert = Math.abs(y1 - y_0) >= Math.abs(x1 - x0); line(x0, y_0, x1, y1, (x, y) => { P(x, y, c); if (vert) P(x + side, y, cs); else P(x, y + 1, cs); }); };
      const hx_ = rx + hnd[0], hy = y0 + hnd[1]; if (e) { seg(sx, y0, rx + e[0], y0 + e[1]); seg(rx + e[0], y0 + e[1], hx_, hy); } else seg(sx, y0, hx_, hy);
      if (!p.noHands) { P(hx_, hy, hc); P(hx_ + side, hy, hc); P(hx_, hy + 1, hs); P(hx_ + side, hy + 1, hs); } };
    const L = p.lit;
    arm(5, 6, p.be, p.bh, L ? M(5) : M(3), L ? M(4) : M(2), M(25), M(24), -1);
    const bfx = 6 + p.bf[0], bfy = 15 + p.bf[1];
    line(6, 15 + b, bfx, bfy - 1, (x, y) => { P(x, y, M(22)); P(x + 1, y, M(22)); });
    P(bfx, bfy, M(21)); P(bfx + 1, bfy, M(21)); P(bfx + 2, bfy, M(21)); P(bfx, bfy - 1, M(21)); P(bfx + 1, bfy - 1, M(21));
    const T = ['bbbbbb', 'Bbbbbb', 'yyyuyy', 'BbbbbB'];
    T.forEach((r, j) => { for (let i = 0; i < 6; i++) P(5 + i, 11 + b + j, LEG[r[i]]); });
    if (L) for (let i = 1; i < 5; i++) P(5 + i, 11 + b, M(5));
    const ffx = 8 + p.ff[0], ffy = 15 + p.ff[1];
    line(8, 15 + b, ffx, ffy - 1, (x, y) => { P(x, y, M(23)); P(x + 1, y, M(23)); });
    P(ffx, ffy, M(22)); P(ffx + 1, ffy, M(22)); P(ffx + 2, ffy, M(22)); P(ffx, ffy - 1, M(22)); P(ffx + 1, ffy - 1, M(22));
    const hd = blink ? HEAD_BLINK : HEAD;
    const hdx = p.hdx || 0, hdy = p.hdy || 0;
    for (let j = 0; j < hd.h; j++) for (let i = 0; i < hd.w; i++) { const c = hd.d[j * hd.w + i]; if (c) P(3 + i + lean + hdx, 2 + b + j + hdy, c); }
    if (L) for (let i = 0; i < hd.w; i++) { const c = hd.d[i]; if (c === M(27)) P(3 + i + lean + hdx, 2 + b + hdy, i === 5 ? M(28) : M(12)); }
    arm(10, 9, p.fe, p.fh, L ? M(6) : M(5), L ? M(5) : M(4), M(28), M(25), 1);
    return outline({ w, h, d });
  }
  const HERO_OX = 6, HERO_OY = 7;
  const heroCache = new Map();
  function heroSpr(key, blink = false) {
    const run = /^run(\d)$/.exec(key);
    const p = run ? RUN[+run[1]] : POSE[key];
    const tail = run ? 'run' + (+run[1] % 3) : (p.tail || 'hang');
    const k = key + '|' + (blink ? 1 : 0);
    if (!heroCache.has(k)) heroCache.set(k, heroSprite(p, tail, blink));
    return heroCache.get(k);
  }
  // Hero with feet on world row `groundY` (screen rows), height h above it, at screen x.
  function drawHero(key, x, groundY, h = 0, blink = false, flip = false) {
    const s = heroSpr(key, blink); blit(s, x - HERO_OX, groundY - 20 - h - HERO_OY + 1, flip);
  }
  const COIN = [
    O(['.yyyy.', 'uyyyyY', 'uyYYyY', 'uyYYyY', 'uyYYyY', 'uyYYyY', 'uyyyYY', '.YYYY.']),
    O(['.yy.', 'uyyY', 'uyYY', 'uyYY', 'uyYY', 'uyYY', 'uyyY', '.YY.']),
    O(['uY', 'uY', 'uY', 'uY', 'uY', 'uY', 'uY', 'uY']),
    O(['.yy.', 'Yyyu', 'YYyu', 'YYyu', 'YYyu', 'YYyu', 'Yyyu', '.YY.']),
  ];
  const SLIME_A = O(['....pppp....', '..pppppppp..', '.pwwpppppppP', '.pwppkppkppP', 'pppppkppkpPP', 'ppppppppppPP', 'PpppppppppPP', '.PPPPPPPPPP.']);
  const SLIME_B = O(['...pppppp...', '.pwwppppppP.', 'pwpppkppkppP', 'pppppkppkpPP', 'PpppppppppPP', '.PPPPPPPPPP.']);
  const SLIME_F = O(['..pppppppp..', 'ppkkpppkkppP', '.PPPPPPPPPP.']);
  const CH_LID = ['.hIuuttttttttttIh.', 'ihuttttttttttttlhi', 'iItttttttttttllLIi', 'iILlllllllllllLLIi', 'iiiiiiiuyyYiiiiiii'];
  const CH_BODY = ['iItttttyykYtttttIi', 'ihlllllYYkYlllllhi', 'iIllllllllllllllIi', 'iILLLLLLLLLLLLLLIi', 'iItlllllllllllllIi',
    'ihllllllllllllllhi', 'iIlllllllllllllLIi', 'iILLLLLLLLLLLLLLIi', 'iieeeeeeeeeeeeeeii'];
  const CHEST = O([...CH_LID, ...CH_BODY]);
  const GLOW = ['.uwwwwwwwwwwwwwwu.'];
  const CHEST_CRACK = O([...CH_LID, ...GLOW, ...CH_BODY]);
  const CHEST_HALF = O(['..iIttttttttttIi..', '.iILLLLLLLLLLLLIi.', '.iieeeeeeeeeeeeii.', '..uuuwwwwwwwwuuu..', ...GLOW, ...CH_BODY]);
  const CHEST_OPEN = O(['...iILLLLLLLLIi...', '..iIeLLLLLLLLeIi..', '..ihLLLLLLLLLLhi..', '.iIeeeeeeeeeeeeIi.',
    'iIuwwwwwwwwwwwwuIi', 'iIyuywyyuyywyuyyIi', 'iIYyYYyYYyYYyYyYIi', ...CH_BODY]);
  const GEM = O(['...w...', '..zwv..', '.zzvvc.', 'zzzvvcC', '.zvvcC.', '..vcC..', '...C...']);
  const SPARK = [spr(['.u.', 'uwu', '.u.']), spr(['..w..', '..u..', 'wuwuw', '..u..', '..w..']), spr(['...w...', '...u...', '...u...', 'wuuwuuw', '...u...', '...u...', '...w...'])];
  const PUFF = [spr(['.ww.', 'wwww', 'wwww', '.ww.']), spr(['..ww..', '.wwwww', 'ww..ww', '.wwww.']), spr(['.w..w.', 'w....w', '.w..w.'])];
  const BUBBLE = O(['..wwwww..', '.wwwrwww.', 'wwwwrwwww', 'wwwwrwwww', 'wwwwrwwww', 'wwwwwwwww', 'wwwwrwwww', '.wwwwwww.', '..wwww...', '..ww.....', '..w......']);
  const TICK = O(['.......g', '......gG', 'g....gG.', 'Gg..gG..', '.GggG...', '..GG....']);

  // ------------------------------------------------------------------ pixel-font text (1-bit glyph masks)
  const gcache = new Map();
  function glyph(ch, fam, size) {
    const key = fam + size + ch; if (gcache.has(key)) return gcache.get(key);
    const c = document.createElement('canvas'); c.width = size * 2; c.height = size * 2; const x = c.getContext('2d');
    x.font = `${size}px "${fam}"`; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillText(ch, 0, size);
    const id = x.getImageData(0, 0, c.width, c.height).data; const m = new Uint8Array(c.width * c.height);
    for (let i = 0; i < m.length; i++) m[i] = id[i * 4 + 3] > 110 ? 1 : 0;
    const g = { w: c.width, h: c.height, m, adv: Math.round(x.measureText(ch).width), size }; gcache.set(key, g); return g;
  }
  // Text at baseline `base`, optional drop shadow `sh`, integer `scale` (2 = chunky title), first `n` chars.
  function text(str, x, base, col, { sh = 0, fam = 'Press Start 2P', size = 8, spacing = 0, n = Infinity, scale = 1 } = {}) {
    let cx = x, i = 0;
    for (const ch of str) { if (i++ >= n) break; const g = glyph(ch, fam, size);
      for (let pass = 0; pass < 2; pass++) { const c = pass ? col : sh; if (!c) continue; const o = pass ? 0 : scale;
        for (let j = 0; j < g.h; j++) for (let k = 0; k < g.w; k++) if (g.m[j * g.w + k])
          for (let a = 0; a < scale; a++) for (let b = 0; b < scale; b++) px(cx + k * scale + a + o, base - size * scale + j * scale + b + o, c); }
      cx += (g.adv + spacing) * scale; }
    return cx - x;
  }
  const textW = (str, { fam = 'Press Start 2P', size = 8, spacing = 0, scale = 1 } = {}) => { let w = 0; for (const ch of str) w += glyph(ch, fam, size).adv + spacing; return (w - spacing) * scale; };
  // Fit a label into maxW on the pixel grid: Press Start 2P, else the same font 1 px tighter, else tight + truncated.
  function fitFont(str, maxW) {
    str = String(str);
    if (textW(str) <= maxW) return { str, spacing: 0 };
    let s2 = str;
    while (s2.length > 1 && textW(s2, { spacing: -1 }) > maxW) s2 = s2.slice(0, -1);
    return { str: s2, spacing: -1 };
  }
  function wrap(str, maxW, opts = {}) {
    const lines = []; let cur = '';
    for (const word of String(str).split(/\s+/).filter(Boolean)) {
      const t = cur ? cur + ' ' + word : word;
      if (cur && textW(t, opts) > maxW) { lines.push(cur); cur = word; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // ------------------------------------------------------------------ world layers (180 world rows)
  function layer(w, fn) { const d = new Uint8Array(w * WH); for (let y = 0; y < WH; y++) for (let x = 0; x < w; x++) d[y * w + x] = fn(x, y) || 0; return { w, d }; }
  // Wrapping horizontal blit of world rows [y0, y1) shifted down by oy screen rows.
  function blitLayer(L, off, y0, y1, oy) {
    for (let y = y0; y < y1; y++) { const sy = y + oy; if (sy < 0 || sy >= H) continue; const r = y * L.w, o = sy * W;
      for (let x = 0; x < W; x++) { const s = L.d[r + (((off + x) % L.w) + L.w) % L.w]; if (s) IB[o + x] = s; } }
  }
  const MT = (() => {
    const w = 380, R = rng(7), top = new Float32Array(w), peaks = [];
    let x = -10, hi = true; const pts = [];
    while (x < w + 40) { const y = hi ? 64 + R() * 18 : 94 + R() * 10; pts.push([x, y]); if (hi) peaks.push([x, y]); x += 16 + R() * 22; hi = !hi; }
    for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      for (let xx = Math.ceil(ax); xx < bx; xx++) if (xx >= 0 && xx < w) top[xx] = Math.round(ay + (by - ay) * (xx - ax) / (bx - ax) + (hash(xx, 3) < 0.25 ? 1 : 0)); }
    return layer(w, (x, y) => {
      const t = top[x]; if (y < t) return 0;
      let pk = peaks[0]; for (const p of peaks) if (Math.abs(p[0] - x) < Math.abs(pk[0] - x)) pk = p;
      const lit = x >= pk[0] - Math.floor((y - pk[1]) * 0.35);
      if (y > 112) { const m = (y - 112) / 14; if (m > bay(x, y)) return E.mist; }
      if (pk[1] < 76 && y < pk[1] + 6 - Math.abs(x - pk[0]) * 0.3 + (hash(x, 9) < 0.3 ? 1 : 0)) return E.mS;
      return lit ? E.mL : E.mD;
    });
  })();
  const WF_X = 137, WF_W = 9;
  const MID = (() => {
    const w = 420, R = rng(11);
    const ridge = (x) => Math.round(111 + 4 * Math.sin(x * 0.043) + 3 * Math.sin(x * 0.11 + 1.3));
    const CL0 = 118, CL1 = 166, CLT = 96;
    const canopy = new Int16Array(w), tipc = new Int16Array(w);
    for (let x = 0; x < w;) { const tw = 4 + Math.floor(R() * 4), th = 3 + Math.floor(R() * 5); for (let i = 0; i < tw && x + i < w; i++) { const u = Math.abs(i - (tw - 1) / 2) / ((tw + 1) / 2); canopy[x + i] = Math.round(th * (1 - u)); tipc[x + i] = x + (tw >> 1); } x += tw; }
    const bush = new Int16Array(w).fill(999), bushC = new Int16Array(w), R2 = rng(12);
    for (let bx = -3, k = 0; bx < w + 6; k++) { const r = 3 + Math.floor(R2() * 3), cy = 127 + ((k & 1) ? 3 : 0) + Math.floor(R2() * 2);
      for (let i = -r; i <= r; i++) { const xx = bx + i; if (xx < 0 || xx >= w) continue; const t = Math.round(cy - Math.sqrt(Math.max(0, (r + 0.4) ** 2 - i * i)) * 0.85);
        if (t < bush[xx]) { bush[xx] = t; bushC[xx] = bx; } } bx += r + 1 + Math.floor(R2() * 3); }
    const L = layer(w, (x, y) => {
      if (x >= CL0 && x < CL1) { const t = CLT + (x < CL0 + 4 ? CL0 + 4 - x : 0) + (x >= CL1 - 5 ? x - (CL1 - 5) : 0);
        if (y >= t) {
          const FY = 124;
          if (y >= FY && y < FY + 3 && x >= WF_X - 2 && x < WF_X + WF_W + 2) { const k = y - FY; return (k === 0 || (k === 1 && ((x + y) & 1)) || (k === 2 && bay(x, y) < 0.25)) ? E.w3 : WS[(x + y) & 3]; }
          if (y >= FY + 3 && y < FY + 6 && x >= WF_X - 3 && x < WF_X + WF_W + 3) return y === FY + 5 ? E.w0 : WS[(Math.floor((x + (y & 1) * 2) / 3)) & 3];
          if (x >= WF_X && x < WF_X + WF_W && y >= CLT + 1 && y < FY) { if (y < CLT + 3) return E.w3; const g = (x === WF_X || x === WF_X + WF_W - 1) ? 1 : hash(x, 41) < 0.5 ? 0 : 1; return WFG[g][(y + Math.floor(hash(x, 43) * 8)) & 7]; }
          if (y < t + 2) return y === t ? E.fL : E.fM;
          if (x >= CL1 - 7 || (x > WF_X + WF_W && x < WF_X + WF_W + 2)) return E.rL; if (x < CL0 + 6 || (x >= WF_X - 2 && x < WF_X)) return E.rD;
          if ((y - t) % 6 === 3 && hash(x >> 2, y) < 0.65) return E.rD;
          if (y > 126 && (y - 126) / 18 > bay(x, y)) return E.rD;
          return hash(x, y) < 0.07 ? E.rL : E.rM; } }
      const top = ridge(x) - canopy[x]; if (y < top) return 0;
      const lit = x > tipc[x] && y < ridge(x) + 2;
      if (y < ridge(x) + 1) return lit ? E.fL : x < tipc[x] ? E.fD : E.fM;
      if (y >= bush[x]) { const lit = x > bushC[x]; if (y === bush[x]) return lit && hash(x, 51) < 0.7 ? E.fL : E.fM;
        if (y === bush[x] + 1 && lit && hash(x, 52) < 0.35) return E.fL; return (y - bush[x] - 4) / 6 > bay(x, y) ? E.fD : E.fM; }
      if (y > 120 && (y - 120) / 12 > bay(x, y)) return E.fD;
      const cg = Math.floor((x + 60) / 6), dy = y - ridge(x) - 1 + Math.floor(hash(cg, 31) * 5), row = Math.floor(dy / 5), r = dy % 5, q = (x + 60) % 6;
      if (r === 0 && q === 3 && hash(cg, row) < 0.7) return E.fL; if (r === 1 && (q === 2 || q === 4)) return E.fM; if (r === 4 && q !== 3) return E.fD;
      return E.fM;
    });
    for (let x = 6; x < w; x += 12 + Math.floor(R() * 22)) { if (x > WF_X - 4 && x < WF_X + WF_W + 3) continue; const onCliff = x >= CL0 + 4 && x < CL1 - 5; const base = onCliff ? CLT + 1 : ridge(x) - 1, h = (onCliff ? 12 : 9) + Math.floor(R() * 10);
      const tier = Math.ceil(h / 3);
      for (let r = 0; r < h; r++) { const k = Math.floor(r / tier), within = r % tier, half = Math.floor((within + 1) * (0.7 + k * 0.35));
        const yy = base - h + r; for (let dx = -half; dx <= half; dx++) { const xx = x + dx; if (xx < 0 || xx >= w || yy < 0) continue; L.d[yy * w + xx] = dx === half && dx > 0 ? E.fL : dx >= 0 ? E.fM : E.fD; } }
      if (base >= 0) L.d[base * w + x] = E.rD;
    }
    return L;
  })();
  const HILLS = (() => {
    const w = 480, R = rng(23), bumps = [];
    for (let x = -10; x < w + 20; x += 20 + R() * 20) bumps.push([x, 12 + R() * 11]);
    return layer(w, (x, y) => {
      let best = null;
      for (const [cx, r] of bumps) { const cy = GROUND + r * 0.3; const d = Math.hypot(x - cx, (y - cy) * 1.15); if (d <= r && (!best || d - r < best.e)) best = { cx, cy, r, d, e: d - r }; }
      if (!best) return 0;
      const rim = best.r - best.d;
      if (rim < 1.5 && x > best.cx - best.r * 0.3) return E.hL;
      if (rim < 2.5 && (x + y) % 3 === 0 && x > best.cx) return E.hL;
      if (y > 138 && (y - 138) / 14 > bay(x, y)) return E.hD;
      if (hash(x >> 1, y >> 1) < 0.08) return E.hL;
      return E.hM;
    });
  })();
  const STARS = (() => { const R = rng(5), a = []; for (let i = 0; i < 160; i++) a.push({ x: Math.floor(R() * 180), y: 3 + Math.floor(R() * 300), k: Math.floor(R() * 4), big: R() < 0.08 }); return a; })();
  const CLOUDS = (() => { const R = rng(3), a = []; const ys = [34, 52, 28, 60, 44, 38];
    for (let i = 0; i < 6; i++) { const w = 30 + Math.floor(R() * 28); const n = 3 + Math.floor(R() * 2), bumps = [];
      for (let b = 0; b < n; b++) { const u = (b + 0.5) / n; bumps.push([w * (0.12 + 0.76 * u), (0.16 + 0.16 * Math.sin(Math.PI * u) + R() * 0.06) * w]); }
      const h = Math.ceil(Math.max(...bumps.map((b) => b[1]))) + 2;
      a.push({ x: i * 68 + Math.floor(R() * 24), y: ys[i] - h, w, h, bumps }); } return a; })();
  const FG = [[20, 9], [70, 12], [150, 8], [236, 11], [330, 10], [372, 13], [420, 9], [520, 12], [610, 10], [646, 13], [700, 8]];

  // Sky gradient over the whole framebuffer; the world's horizon sits at screen row oy + ~120.
  function drawSky(f, stage, oy, cx) {
    const sk = [E.s0, E.s1, E.s2, E.s3, E.s4];
    const span = oy + 116;                                // gradient runs from the top of the frame to the horizon
    for (let y = 0; y < H; y++) { const v = clamp((y - 4) / span * 4, 0, 4), b = Math.floor(v), fr = v - b, fr2 = clamp((fr - 0.5) * 2.2 + 0.5, 0, 1);
      for (let x = 0; x < W; x++) IB[y * W + x] = sk[Math.min(4, b + (fr2 > bay(x, y) ? 1 : 0))]; }
    if (stage >= 4) for (const s of STARS) { if (s.y > oy + 110) continue; px(s.x, s.y, STS[s.k]);
      if (s.big) { px(s.x - 1, s.y, M(3)); px(s.x + 1, s.y, M(3)); px(s.x, s.y - 1, M(3)); px(s.x, s.y + 1, M(3)); } }
    if (stage <= 3) { const sy = oy + [26, 44, 70, 98][stage], sx = 128;
      for (let y = sy - 22; y <= sy + 22; y++) for (let x = sx - 22; x <= sx + 22; x++) { const d = Math.hypot(x - sx, y - sy), b = bay(x, y);
        if (d <= 10) px(x, y, E.sun); else if (d <= 16 && b < 0.5 - (d - 10) * 0.02) px(x, y, E.sunG); else if (d <= 22 && b < 0.25 - (d - 16) * 0.025) px(x, y, E.sunG); } }
    const off = Math.floor(cx * 0.06) + Math.floor(f / 4);
    for (const c of CLOUDS) { const x0 = ((c.x - off) % 420 + 420) % 420 - 50;
      for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { const by = c.h - 1; let inn = false;
        for (const [bx, r] of c.bumps) { const d = Math.hypot(i - bx, (j - by) * 1.25); if (d <= r) inn = true; }
        if (!inn) continue; const shade = j >= by - 1 || (j >= by - 3 && bay(x0 + i, j) < 0.5); px(x0 + i, oy + c.y + j, shade ? E.clD : E.clL); } }
  }
  function drawGround(cx, oy) {
    for (let y = 140; y < WH; y++) { const sy = y + oy; if (sy < 0 || sy >= H) continue;
      for (let x = 0; x < W; x++) { const wx = x + cx; let s = 0;
        if (y < 150) {
          if (y === 149 && hash(wx, 1) < 0.35) s = E.gM; else if (y === 148 && hash(wx, 1) < 0.1) s = E.gL;
          if (hash(wx, 77) < 0.035) { if (y === 147) s = E.flw; else if (y >= 148) s = E.gD; }
        } else {
          if (y === 150) s = hash(wx, 2) < 0.15 ? E.gM : E.gL; else if (y <= 152) s = hash(wx, y) < 0.08 ? E.gL : E.gM; else if (y === 153) s = E.gD;
          else { const drip = Math.floor(hash(wx >> 1, 5) * 3); if (y < 154 + drip && y <= 155) s = E.gD;
            else { const ty = y - 156, row = Math.floor(ty / 12), tx = (wx + (row & 1) * 8) & 15;
              if (tx === 0 || ty % 12 === 11 || ty < 0) s = E.dD; else if (tx === 1 || ty % 12 === 0) s = E.dL; else s = hash(wx, y) < 0.05 ? E.dL : hash(wx + 1, y - 1) < 0.05 ? E.dD : E.dM; } }
        }
        if (s) IB[sy * W + x] = s; } }
    // below the world (tall framebuffers): keep the dirt going
    for (let sy = WH + oy; sy < H; sy++) for (let x = 0; x < W; x++) { const wx = x + cx, y = sy - oy, ty = y - 156, row = Math.floor(ty / 12), tx = (wx + (row & 1) * 8) & 15;
      IB[sy * W + x] = tx === 0 || ty % 12 === 11 ? E.dD : tx === 1 || ty % 12 === 0 ? E.dL : E.dM; }
  }
  function drawFG(cx, oy) {
    const off = Math.floor(cx * 1.4), bot = Math.min(H, WH + oy) - 1;
    for (const [fx, hgt] of FG) { const x0 = ((fx - off + 40) % 760 + 760) % 760 - 20; if (x0 < -12 || x0 > W + 12) continue;
      for (let b = 0; b < 5; b++) { const bx = x0 + b * 2 - 4, bh = hgt - Math.abs(b - 2) * 3 + (b & 1); for (let j = 0; j < bh; j++) { const lean = Math.floor(j * (b - 2) / 6); px(bx + lean, bot - j, j > bh - 3 ? E.hM : E.hD); px(bx + lean + 1, bot - j, E.hD); } } }
  }
  // The whole parallax world: camera x `cx`, world drawn `oy` rows down the framebuffer.
  function world(f, stage, cx, oy) {
    drawSky(f, stage, oy, cx);
    blitLayer(MT, Math.floor(cx * 0.125), 60, 150, oy);
    blitLayer(MID, Math.floor(cx * 0.3), 80, 150, oy);
    blitLayer(HILLS, Math.floor(cx * 0.55), 110, 150, oy);
    drawGround(cx, oy);
  }

  // ------------------------------------------------------------------ UI pieces
  // RPG window: dark frame, white rim, blue fill with a dithered top shade (from the film's dialogue box).
  function box(x0, y0, w, h) {
    rect(x0, y0, w, h, M(0)); rect(x0 + 1, y0 + 1, w - 2, h - 2, M(8)); rect(x0 + 2, y0 + 2, w - 4, h - 4, M(3)); rect(x0 + 3, y0 + 3, w - 6, h - 6, M(2));
    for (let y = y0 + 3; y < y0 + Math.min(h - 3, 9); y++) for (let x = x0 + 3; x < x0 + w - 3; x++) if (bay(x, y) < 0.5 - (y - y0 - 3) * 0.08) px(x, y, M(3));
  }
  function tag(str, x, y, fill = M(26)) {                  // red name tag
    const w = textW(str) + 8; rect(x, y, w, 13, M(0)); rect(x + 1, y + 1, w - 2, 11, fill); rect(x + 1, y + 1, w - 2, 1, fill === M(26) ? M(27) : M(8));
    text(str, x + 4, y + 10, M(14), { sh: M(0) }); return w;
  }
  // Red ribbon that unrolls over 3 frames (k = frames since start). Text wider than the frame wraps onto
  // stacked ribbons, 17 px apart. Returns the total height.
  function ribbon(str, cx, y0, k) {
    const lines = wrap(str, W - 40);
    lines.forEach((ln, i) => ribbon1(ln, cx, y0 + i * 17, k - i));
    return lines.length * 17;
  }
  function ribbon1(str, cx, y0, k) {
    if (k < 0) return;
    const tw = textW(str), full = tw + 16, w = k < 1 ? 16 : k < 2 ? Math.round(full * 0.45) : k < 3 ? Math.round(full * 0.75) : full, h = 15, x0 = cx - (w >> 1);
    if (w === full) for (const side of [-1, 1]) { const ex = side < 0 ? x0 - 10 : x0 + w; rect(ex, y0 + 4, 10, h, M(0)); rect(ex + 1, y0 + 5, 8, h - 2, M(26));
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5 - j; i++) px(side < 0 ? ex + i : ex + 9 - i, y0 + 9 + j, M(0)); }
    rect(x0, y0, w, h, M(0)); rect(x0 + 1, y0 + 1, w - 2, h - 2, M(27)); rect(x0 + 1, y0 + 1, w - 2, 1, M(12)); rect(x0 + 1, y0 + h - 2, w - 2, 1, M(26));
    if (w === full) text(str, cx - (tw >> 1), y0 + 11, M(8), { sh: M(26) });
  }
  // Coin fountain (ballistic, integer positions) from (x0, y0) landing on screen row yg; tau in frames.
  const FOUNT = (() => { const R = rng(99), a = [];
    const VX = [-3.2, 2.8, -2.4, 2.0, -1.6, 1.6, -2.0, 2.4, -2.8, 3.2];
    VX.forEach((vx, i) => a.push({ kind: 'coin', vx: vx * 0.6 + (R() - 0.5) * 0.2, vy: -6 - R() * 3, g: 0.5, ph: i, t0: 1 + i, sx: vx < 0 ? -7 : 7 }));
    for (let i = 0; i < 14; i++) a.push({ kind: 'spark', vx: (R() - 0.5) * 3.2, vy: -2.5 - R() * 3, g: 0.1, life: 12 + Math.floor(R() * 10) });
    return a; })();
  function fountain(tau, x0, y0, yg, f) {
    for (const p of FOUNT) {
      if (p.kind === 'coin') { const tt = tau - p.t0; if (tt < 0) continue; let x = x0 + p.sx + p.vx * tt, y = y0 + p.vy * tt + 0.5 * p.g * tt * tt, life = 1;
        const tl = (-p.vy + Math.sqrt(p.vy * p.vy + 2 * p.g * (yg - y0))) / p.g;
        if (tt > tl) { const t2 = tt - tl, v2 = -(p.vy + p.g * tl) * 0.4, t3 = 2 * v2 / p.g; x = x0 + p.sx + p.vx * (tl + Math.min(t2, t3) * 0.7);
          y = t2 < t3 ? yg - (v2 * t2 - 0.5 * p.g * t2 * t2) : yg; life = t2 < t3 ? 1 : t2 - t3 < 10 ? 2 : 0; }
        if (!life || (life === 2 && (f & 1))) continue; blit(COIN[(Math.floor(f / 2) + p.ph) & 3], Math.round(x) - 3, Math.round(y) - 4); }
      else { if (tau > p.life) continue; const x = Math.round(x0 + p.vx * tau), y = Math.round(y0 + p.vy * tau + 0.5 * p.g * tau * tau); const s = SPARK[tau < p.life * 0.3 ? 2 : tau < p.life * 0.7 ? 1 : 0]; blit(s, x - (s.w >> 1), y - (s.h >> 1)); }
    }
  }
  function rays(cx, cy, R, f, floorY) {
    const rot = Math.floor(f / 3) * 0.035;
    for (let y = Math.max(0, cy - R); y < Math.min(H, floorY); y++) for (let x = Math.max(0, cx - R); x < Math.min(W, cx + R); x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); if (d > R || d < 8) continue;
      const a = Math.atan2(dy, dx) + rot, band = Math.floor((a / (2 * Math.PI) + 1) * 18) & 1; const fall = 1 - d / R;
      if (band && fall * 1.3 > bay(x, y)) px(x, y, d < R * 0.4 ? M(15) : M(14));
    }
  }


  // ------------------------------------------------------------------ real content → pixels
  // Load an image (logo / photo) at `src`. Resolves to null on failure (the caller draws a monogram).
  function loadImage(src) {
    return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  }
  // Fit `img` into w×h pixels and snap every pixel to the 32-colour palette → sprite {w, h, d} of M() slots
  // (0 = transparent). `dither` > 0 adds Bayer noise of that many RGB units before snapping (photos); logos use 0
  // so flat brand colours stay flat. `cover` crops to fill instead of letterboxing. `bg` fills transparency.
  function quantize(img, w, h, { dither = 0, cover = false, bg = null, alphaCut = 110 } = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const k = cover ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih), dw = iw * k, dh = ih * k;
    x.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    const id = x.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const o = (y * w + i) * 4; if (id[o + 3] < alphaCut) continue;
      const n = dither ? (bay(i, y) - 0.5) * dither : 0; d[y * w + i] = M(nearest(id[o] + n, id[o + 1] + n, id[o + 2] + n)); }
    return { w, h, d };
  }
  // Content backdrop: dithered sky (time-of-day stage) + clouds + distant hills + a grass/brick strip whose grass
  // top sits at screen row `groundTop`. Keeps the middle clear for the logo / map / chart.
  function backdrop(f, stage, groundTop, { hills = true, cx = 0 } = {}) {
    const oy = groundTop - 147;
    drawSky(f, stage, oy, cx);
    if (hills) blitLayer(HILLS, Math.floor(cx * 0.55), 118, 150, oy);
    drawGround(cx, oy);
  }
  // A card: dark outline, fill, 1-px light top edge, 2-px drop shadow.
  function card(x, y, w, h, fill = M(8)) {
    rect(x + 2, y + 2, w, h, M(0)); rect(x, y, w, h, M(0)); rect(x + 1, y + 1, w - 2, h - 2, fill);
  }
  // Rasterise SVG path strings (projected in output px) into a per-path mask at internal resolution (`k` = 1/6).
  function pathMask(dList, w, h, k, dy = 0) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.setTransform(k, 0, 0, k, 0, dy * k); x.fillStyle = '#fff';
    for (const d of dList) x.fill(new Path2D(d));
    const id = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
    for (let i = 0; i < m.length; i++) m[i] = id[i * 4 + 3] > 100 ? 1 : 0;
    return m;
  }

  // ------------------------------------------------------------------ WebGL2 CRT (one program per GL context)
  const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;
  const FS = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uSrc, uOut, uShake; uniform float uOn, uOnX, uCrt, uWhite, uGain;
out vec4 o;
vec3 sharp(vec2 uv){ vec2 t = uv*uSrc; vec2 fl = floor(t); vec2 s = t - fl; float sc = uOut.y/uSrc.y; float reg = 0.5 - 0.5/sc;
  vec2 cd = s - 0.5; vec2 f = (cd - clamp(cd, -reg, reg))*sc + 0.5; return texture(uTex, (fl + f)/uSrc).rgb; }
void main(){
  vec2 uv = gl_FragCoord.xy/uOut; uv.y = 1.0 - uv.y;
  if (uCrt < 0.5) { o = vec4(sharp(uv), 1.0); return; }
  vec2 c = uv*2.0 - 1.0; float k = 0.03;
  vec2 cc = c*(1.0 + k*dot(c,c))/(1.0 + k);
  vec2 u = cc*0.5 + 0.5;
  vec2 e = min(u, 1.0 - u); float bez = smoothstep(0.0, 0.0022, e.x)*smoothstep(0.0, 0.004, e.y);
  float dy = u.y - 0.5, dx0 = u.x - 0.5; float on = smoothstep(uOn*0.5 + 0.0015, uOn*0.5 - 0.0015, abs(dy))*smoothstep(uOnX*0.5 + 0.002, uOnX*0.5 - 0.002, abs(dx0));
  u.y = 0.5 + dy/max(uOn, 0.004);
  u += uShake/uSrc;
  vec2 uc = clamp(u, 0.0, 1.0);
  vec3 col = sharp(uc);
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  float sy = fract(uc.y*uSrc.y) - 0.5;
  float bw = mix(0.30, 0.47, lum);
  float scan = mix(0.64, 1.0, smoothstep(bw + 0.13, bw - 0.05, abs(sy)));
  vec3 g = vec3(0.0); vec2 ts = 1.0/uSrc;
  for (int i = 0; i < 8; i++) { float a = float(i)*0.785398; vec2 d = vec2(cos(a), sin(a));
    g += texture(uTex, uc + d*ts*1.6).rgb + texture(uTex, uc + d*ts*3.4).rgb*0.6; }
  g /= 12.8;
  vec3 glow = max(g - 0.30, 0.0)*0.55;
  col = col*scan*1.10 + glow;
  float r = length(c)/1.4142; col *= 1.0 - 0.24*pow(r, 2.6);
  col = mix(col, vec3(1.0), uWhite)*uGain;
  vec3 ph = vec3(0.10, 0.12, 0.17)*uWhite*exp(-abs(dy)*6.0)*mix(exp(-abs(dx0)*9.0), 1.0, min(uOnX, 1.0));
  o = vec4((col*on + ph*(1.0 - on))*bez, 1.0);
}`;
  // One WebGL2 renderer per output size, shared by every panel: browsers keep only ~16 live WebGL contexts and a
  // reel has more panels than that. Each panel is a plain 2D canvas that receives a copy of the CRT pass.
  const shared = new Map();
  function glFor(w, h) {
    const k = w + 'x' + h;
    if (shared.has(k)) return shared.get(k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: true });
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    gl.useProgram(prog);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const U = {}; for (const n of ['uTex', 'uSrc', 'uOut', 'uShake', 'uOn', 'uOnX', 'uCrt', 'uWhite', 'uGain']) U[n] = gl.getUniformLocation(prog, n);
    const st = { cv, gl, prog, tex, U, rgba: null }; shared.set(k, st); return st;
  }
  // CRT power-on curve (frames since the scene opened), from the film: dot → line → open.
  const PWR = { on: [0.012, 0.007, 0.006, 0.034, 0.334, 1.0], onx: [0.018, 1, 1, 1, 1, 1], wh: [1, 1, 0.85, 0.6, 0.35, 0.16, 0.05], gain: [1, 1.45, 1.2, 1.1, 1.05, 1.02] };
  // Palette-map the framebuffer through `lut` and draw it with the CRT pass. opts: {crt, shake, powerF}.
  // `out` is the panel's 2D context; the frame is rendered on the shared GL canvas and copied in.
  function present(out, fb, lut, { crt = true, shake = 0, powerF = null } = {}) {
    const st = glFor(out.canvas.width, out.canvas.height), gl = st.gl, n = fb.w * fb.h;
    if (!st.rgba || st.rgba.length !== n * 4) st.rgba = new Uint8Array(n * 4);
    const rgba = st.rgba;
    for (let i = 0; i < n; i++) { const m = MP[lut[fb.d[i]]], o = i * 4; rgba[o] = m[0]; rgba[o + 1] = m[1]; rgba[o + 2] = m[2]; rgba[o + 3] = 255; }
    gl.useProgram(st.prog); gl.bindTexture(gl.TEXTURE_2D, st.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fb.w, fb.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    const U = st.U, pw = (k, d) => (powerF !== null && powerF < PWR[k].length ? PWR[k][powerF] : d);
    gl.uniform1i(U.uTex, 0); gl.uniform2f(U.uSrc, fb.w, fb.h); gl.uniform2f(U.uOut, gl.canvas.width, gl.canvas.height);
    gl.uniform1f(U.uCrt, crt ? 1 : 0); gl.uniform1f(U.uOn, pw('on', 1)); gl.uniform1f(U.uOnX, pw('onx', 1));
    gl.uniform1f(U.uWhite, pw('wh', 0)); gl.uniform1f(U.uGain, pw('gain', 1)); gl.uniform2f(U.uShake, 0, shake);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    out.setTransform(1, 0, 0, 1, 0, 0); out.drawImage(st.cv, 0, 0);
  }

  window.PXQ = { WH, GROUND, M, E, STAGES, makeLUT, fbNew, use, px, rect, bay, hash, rng, clamp, line, blit, drawHero, heroSpr,
    COIN, SLIME_A, SLIME_B, SLIME_F, CHEST, CHEST_CRACK, CHEST_HALF, CHEST_OPEN, GEM, SPARK, PUFF, BUBBLE, TICK,
    text, textW, wrap, world, drawFG, box, tag, ribbon, fountain, rays, present,
    loadImage, quantize, backdrop, card, pathMask, nearest, MP, fitFont };
})();
