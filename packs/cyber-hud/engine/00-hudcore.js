// cyber-hud engine core → window.HUD. Lifted from mg-styles-15 demos/22-hud/js/util.js + hud.js @49052d80
// (MIT, © Vincentwei1021): palette (cyan #00E5FF linework, orange/red alert), easing set, flicker power-in, scramble
// decode and rolling digits, typewriter, corner lock brackets, panel chrome, rings with tick marks, conic radar
// sweep, sparklines. Changed for reels: helpers take the current 2D context (set with use()), sizes scaled for a
// 1080-wide phone panel, and the film's WebGL post pass is replaced by a 2D one (bloom via blurred 'lighter'
// copy, red/blue channel split, scanlines, vignette) so a reel can hold any number of panels.
(() => {
  const C = { CYA: '#00E5FF', DIM: '#0B7C8C', DEEP: '#0E3A42', HOT: '#E8FEFF', RED: '#FF2A1F', ORG: '#FF6A00', INK: '#020A0D', BG2: '#041218' };
  const MONO = '"JetBrains Mono"', RAJ = 'Rajdhani', CHK = '"Chakra Petch"';
  const FPS = 30;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, t0, d) => clamp((t - t0) / d);
  const E = {
    lin: (x) => x, outC: (x) => 1 - Math.pow(1 - x, 3), outQ: (x) => 1 - Math.pow(1 - x, 4),
    outE: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)), inOutC: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    outBack: (x, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2),
  };
  function hash(...a) {
    let h = 2166136261 >>> 0;
    for (const v of a) { h ^= (v * 2654435761) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; h ^= h >>> 16; }
    return (h >>> 0) / 4294967296;
  }
  const F = (t) => Math.floor(t * FPS + 0.5);
  // rolling digits: random glyphs for n frames from t0, then the real value (only digits roll)
  function roll(t, t0, final, id = 0, n = 5) {
    if (t < t0) return null; const f = F(t) - F(t0); if (f >= n) return final;
    let s = ''; for (let i = 0; i < final.length; i++) { const c = final[i]; s += /[0-9]/.test(c) ? '0123456789'[Math.floor(hash(id, i, f + 7) * 10)] : c; } return s;
  }
  const typed = (t, t0, str, cps = 40) => (t < t0 ? '' : str.slice(0, Math.floor((t - t0) * cps + 1e-6)));
  // decode: random glyphs resolve into the text over n frames
  const GL = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789#%&/<>';
  function scramble(t, t0, s, id, n = 6) {
    const f = F(t) - F(t0); if (f < 0) return ''; if (f >= n) return s;
    let o = ''; for (let i = 0; i < s.length; i++) o += s[i] === ' ' ? ' ' : (hash(id, i, f) < f / n ? s[i] : GL[Math.floor(hash(id, i, f, 9) * GL.length)]); return o;
  }
  // classic FUI power-in flicker over 4 frames
  const flick = (t, t0) => { if (t < t0) return 0; const f = F(t) - F(t0); return f >= 4 ? 1 : [0.7, 0.1, 1.0, 0.45][f]; };
  const blink = (t, hz, t0 = 0) => Math.floor((t - t0) * hz * 2) % 2 === 0;

  // ---------------------------------------------------------------- drawing on the current context
  let ctx = null;
  const use = (c) => { ctx = c; };
  const st = (c = C.CYA, w = 2, a = 1) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = clamp(a); };
  const fl = (c = C.CYA, a = 1) => { ctx.fillStyle = c; ctx.globalAlpha = clamp(a); };
  function T(s, x, y, o = {}) {
    if (!s) return 0;
    ctx.font = `${o.w ?? 500} ${o.s ?? 26}px ${o.f ?? MONO}`; ctx.letterSpacing = `${o.ls ?? 0}px`;
    ctx.textAlign = o.al ?? 'left'; ctx.textBaseline = o.bl ?? 'alphabetic';
    ctx.fillStyle = o.c ?? C.CYA; ctx.globalAlpha = clamp(o.a ?? 1);
    ctx.fillText(s, x, y); const w = ctx.measureText(s).width; ctx.letterSpacing = '0px'; return w;
  }
  const TW = (s, o = {}) => { ctx.font = `${o.w ?? 500} ${o.s ?? 26}px ${o.f ?? MONO}`; ctx.letterSpacing = `${o.ls ?? 0}px`; const w = ctx.measureText(s).width; ctx.letterSpacing = '0px'; return w; };
  // wrap text to maxW at the given font
  function wrap(s, maxW, o = {}) { const out = []; let cur = ''; for (const w of String(s).split(/\s+/)) { const t2 = cur ? cur + ' ' + w : w; if (cur && TW(t2, o) > maxW) { out.push(cur); cur = w; } else cur = t2; } if (cur) out.push(cur); return out; }
  function L(x0, y0, x1, y1, p = 1) { if (p <= 0) return; p = Math.min(p, 1); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p); ctx.stroke(); }
  function ARC(x, y, r, a0, a1, p = 1) { if (p <= 0.0005) return; ctx.beginPath(); ctx.arc(x, y, r, a0, a0 + (a1 - a0) * Math.min(p, 1)); ctx.stroke(); }
  // four corner brackets around (x, y) half-size hs; `snap` 0→1 drives the 1.4→1.0 lock (fast-out slow-in)
  function brackets(x, y, hw, hh, arm, lw, a, c = C.CYA, snap = 1) {
    const k = 1 + 0.4 * (1 - E.outQ(clamp(snap))); hw *= k; hh *= k;
    st(c, lw, a); ctx.lineCap = 'square';
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const bx = x + sx * hw, by = y + sy * hh;
      ctx.beginPath(); ctx.moveTo(bx, by - sy * arm); ctx.lineTo(bx, by); ctx.lineTo(bx - sx * arm, by); ctx.stroke(); }
    ctx.lineCap = 'butt';
  }
  // panel chrome from the film: index + decoding label + rule that draws on + side rule + corner notches
  function panel(t, t0, x, y, w, h, idx, label) {
    const p = E.outC(prog(t, t0, 0.5)); if (p <= 0) return 0;
    const a = flick(t, t0);
    T(idx, x, y, { s: 22, c: C.DIM, a });
    T(scramble(t, t0, label, x + y), x + 44, y, { f: RAJ, w: 700, s: 26, ls: 4, a });
    st(C.CYA, 2, 0.85); L(x, y + 14, x + w, y + 14, p); fl(C.CYA, 1); ctx.fillRect(x, y + 12, 30 * p, 5);
    st(C.DIM, 2, 0.8); L(x + 1, y + 26, x + 1, y + h, E.outC(prog(t, t0 + 0.1, 0.5)));
    const q = E.outC(prog(t, t0 + 0.3, 0.3));
    if (q > 0) { st(C.DIM, 2, 0.9 * q); L(x + 1, y + h, x + 20, y + h); L(x + w - 20, y + h, x + w, y + h); L(x + w - 1, y + h - 20, x + w - 1, y + h);
      fl(C.DIM, q); for (let i = 0; i < 3; i++) ctx.fillRect(x + w - 10 - i * 12, y + 24, 7, 7); }
    return a;
  }
  // segmented ring with ticks, rotating `rot` degrees (from the film's scope)
  const SEGS = (() => { const r = []; let a = 0, i = 0; while (a < 360 && i < 40) { const len = 4 + hash(3, i) * 30, gap = 3 + hash(4, i) * 10; r.push([a, Math.min(a + len, 360), hash(5, i) > 0.7]); a += len + gap; i++; } return r; })();
  function ring(x, y, r, rot, p, a = 1) {
    for (const [a0, a1, hot] of SEGS) { st(hot ? C.CYA : C.DIM, hot ? 3 : 2, a); ARC(x, y, r, (a0 + rot) * Math.PI / 180, (a1 + rot) * Math.PI / 180, p); }
    for (let i = 0; i < 72; i++) { if (i / 72 > p) break; const an = (i * 5 + rot) * Math.PI / 180, l = i % 6 === 0 ? 12 : 5; st(i % 6 === 0 ? C.CYA : C.DIM, 1.5, a); L(x + Math.cos(an) * (r + 6), y + Math.sin(an) * (r + 6), x + Math.cos(an) * (r + 6 + l), y + Math.sin(an) * (r + 6 + l)); }
  }
  function radar(t, x, y, R, p) {
    st(C.DIM, 2, 0.9); for (const k of [1 / 3, 2 / 3, 1]) ARC(x, y, R * k, -Math.PI / 2, Math.PI * 1.5, p);
    st(C.DEEP, 2, 1); L(x - R, y, x + R, y, p); L(x, y - R, x, y + R, p);
    if (p < 1) return;
    const a = (t * 180 - 90) * Math.PI / 180, wedge = 1.1, g = ctx.createConicGradient(a - wedge, x, y);
    g.addColorStop(0, 'rgba(0,229,255,0)'); g.addColorStop(wedge / (Math.PI * 2), 'rgba(0,229,255,0.34)'); g.addColorStop(wedge / (Math.PI * 2) + 0.001, 'rgba(0,229,255,0)'); g.addColorStop(1, 'rgba(0,229,255,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
    st(C.HOT, 2, 0.95); L(x, y, x + Math.cos(a) * R, y + Math.sin(a) * R);
  }
  function hexGrid(w, h, a, t) {
    const s = 34, dx = s * Math.sqrt(3), dy = s * 1.5; st(C.DEEP, 1.5, a); ctx.beginPath();
    for (let row = -1; row * dy < h + s; row++) for (let col = -1; col * dx < w + dx; col++) {
      const cx = col * dx + (row & 1 ? dx / 2 : 0), cy = row * dy; if (hash(row, col, Math.floor(t * 2)) < 0.02) continue;
      for (let i = 0; i <= 6; i++) { const an = (i * 60 + 30) * Math.PI / 180, px = cx + s * Math.cos(an), py = cy + s * Math.sin(an); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } }
    ctx.stroke();
  }
  function frameCorners(w, h, p) {
    st(C.CYA, 3, 0.9); const m = 26, a = 50 * p;
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [w - m, m, -1, 1], [w - m, h - m, -1, -1], [m, h - m, 1, -1]]) { ctx.beginPath(); ctx.moveTo(x, y + sy * a); ctx.lineTo(x, y); ctx.lineTo(x + sx * a, y); ctx.stroke(); }
    st(C.DIM, 2, p); L(w / 2 - 16, m, w / 2 + 16, m); L(w / 2 - 16, h - m, w / 2 + 16, h - m);
  }
  // Background every panel shares: ink gradient, faint hex grid, corner brackets, a status strip with the
  // chapter's title (the speaker's words) and a running clock.
  function backdrop(t, w, h, title, alert = false) {
    ctx.globalAlpha = 1; const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, C.BG2); g.addColorStop(1, C.INK); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    hexGrid(w, h, 0.35, t);
    frameCorners(w, h, E.outE(prog(t, 0, 0.25)));
    const a = flick(t, 0.05);
    if (title) { T(scramble(t, 0.05, String(title).toUpperCase(), 11), 60, 82, { f: RAJ, w: 700, s: 34, ls: 6, c: alert ? C.ORG : C.CYA, a }); st(alert ? C.ORG : C.DIM, 2, a * 0.8); L(60, 98, w - 60, 98, E.inOutC(prog(t, 0.1, 0.5))); }
    const ff = F(t); T(`F${String(ff).padStart(4, '0')} · LIVE`, w - 60, 82, { s: 20, c: C.DIM, al: 'right', a });
    if (blink(t, 1)) { fl(C.RED, a); ctx.beginPath(); ctx.arc(w - 60 - TW(`F${String(ff).padStart(4, '0')} · LIVE`, { s: 20 }) - 22, 75, 7, 0, 7); ctx.fill(); }
  }
  // ---------------------------------------------------------------- 2D post: bloom, chromatic split, scanlines, vignette
  const scratch = new Map();
  function buf(k, w, h) { if (!scratch.has(k)) { const c = document.createElement('canvas'); c.width = w; c.height = h; scratch.set(k, c); } const c = scratch.get(k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; }
  function post(out, src, { glitch = 0 } = {}) {
    const w = src.width, h = src.height, o = out;
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.filter = 'none';
    o.drawImage(src, 0, 0);
    // bloom: a quarter-res blurred copy added on top
    const b = buf('bloom' + w, w >> 2, h >> 2), bx = b.getContext('2d');
    bx.globalCompositeOperation = 'source-over'; bx.filter = 'none'; bx.clearRect(0, 0, b.width, b.height); bx.drawImage(src, 0, 0, b.width, b.height);
    o.globalCompositeOperation = 'lighter'; o.filter = 'blur(6px)'; o.globalAlpha = 0.55; o.drawImage(b, 0, 0, w, h); o.filter = 'none';
    // chromatic split: faint red left / blue right copies (stronger on glitch frames)
    const sh = 2 + glitch * 10;
    o.globalAlpha = 0.18 + glitch * 0.25; o.globalCompositeOperation = 'lighter';
    const r = buf('r' + w, w, h), rx = r.getContext('2d'); rx.globalCompositeOperation = 'source-over'; rx.clearRect(0, 0, w, h); rx.drawImage(src, 0, 0); rx.globalCompositeOperation = 'multiply'; rx.fillStyle = '#ff0000'; rx.fillRect(0, 0, w, h);
    o.drawImage(r, -sh, 0);
    rx.globalCompositeOperation = 'source-over'; rx.clearRect(0, 0, w, h); rx.drawImage(src, 0, 0); rx.globalCompositeOperation = 'multiply'; rx.fillStyle = '#0000ff'; rx.fillRect(0, 0, w, h);
    o.drawImage(r, sh, 0);
    // scanlines + vignette
    o.globalCompositeOperation = 'source-over'; o.globalAlpha = 0.16; o.fillStyle = '#000'; for (let y = 0; y < h; y += 4) o.fillRect(0, y, w, 2);
    o.globalAlpha = 1; const v = o.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); o.fillStyle = v; o.fillRect(0, 0, w, h);
  }
  function loadImage(src) { return new Promise((res) => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }

  window.HUD = { C, MONO, RAJ, CHK, FPS, clamp, lerp, prog, E, hash, F, roll, typed, scramble, flick, blink, use, st, fl, T, TW, wrap, L, ARC,
    brackets, panel, ring, radar, hexGrid, frameCorners, backdrop, post, buf, loadImage, get ctx() { return ctx; } };
})();
