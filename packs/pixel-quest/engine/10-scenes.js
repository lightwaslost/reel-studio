// pixel-quest scenes (registered with window.MG). Built on PXQ (engine/00-pxcore.js, lifted from
// mg-styles-15 demos/20-pixel/film.js @49052d80, MIT). Every frame is a pure function of t; motion is stepped
// (sprites at 10 fps, f = frame at 30 fps) and every position an integer world pixel.
// Each scene gets the chapter's window: t = seconds since the chapter started, box.start = chapter start (s).
// Row times (row.at, item.at) are absolute reel seconds → local = at − box.start.
(() => {
  const P = window.PXQ, { M } = P;
  const FPS = 30, IW = 180;                               // internal width; 6 output px per pixel at 1080 wide
  const fbs = new Map();
  function fbFor(box) {                                  // one indexed framebuffer per panel size
    const h = Math.round(box.h * IW / box.w), k = IW + 'x' + h;
    if (!fbs.has(k)) fbs.set(k, P.fbNew(IW, h));
    const fb = fbs.get(k); P.use(fb); return fb;
  }
  const stageOf = (row) => P.STAGES[row.time] ?? P.STAGES.golden;
  const local = (at, box, d = 0.4) => (Number.isFinite(at) ? at - box.start : d);
  const preload = async () => {
    await document.fonts.load('8px "Press Start 2P"', 'QUEST LEVEL UP ITEM GET! 0123456789 abcxyz');
    return {};
  };
  // Typed reveal: n chars at 30 chars/s from local time t0.
  const typed = (t, t0) => Math.max(0, Math.floor((t - t0) * 30));
  // Gravity drop + bounce of the film's logo: y offset for frames since `f0` (12-frame fall, then 0/−5/−2/0).
  const drop = (f, f0) => (f < f0 - 12 ? null : f < f0 ? Math.round(-128 * (1 - ((f - (f0 - 12)) / 12) ** 2)) : ({ 0: 0, 1: -5, 2: -2, 3: 0 }[Math.floor((f - f0) / 2)] ?? 0));
  const shakeAt = (f, f0) => (f >= f0 && f < f0 + 6 ? [3, -3, 2, -1, 1, 0][f - f0] : 0);
  // CRT power curve frame: power-on in the first frames (row.powerOn), power-off in the last (row.powerOff).
  const powerAt = (row, t, box) => {
    const f = Math.floor(t * FPS), left = Math.floor((box.end - box.start - t) * FPS);
    if (row.powerOff && left < 6) return Math.max(0, left);
    return row.powerOn && f < 6 ? f : null;
  };
  // Idle hero (blinks every ~2.7 s).
  const idle = (f) => ((Math.floor(f / 12) & 1) ? 'idle1' : 'idle0');
  const blinkAt = (f) => f % 81 < 2;

  // ---------------------------------------------------------------- scene: full-frame world + title
  // row: {text, sub?, time?, at?}. The hero runs in from the left collecting coins, a slime gets stomped,
  // the title drops in on `at` with a squash/flash and the sub-line unrolls on a red ribbon.
  MG.scene('pxScene', {
    ctx: 'webgl2', preload,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row);
      const oy = H - P.WH, groundY = oy + P.GROUND;
      const cx = 2 * f;                                    // camera follows the hero at 2 px/frame (60 px/s)
      P.world(f, stage, cx, oy);
      const heroX = 54;
      // a jump + slime stomp every 75 frames (2.5 s), so a held scene never goes static
      const JUMP0 = 30, EVERY = 75, k = f < JUMP0 ? -1 : Math.floor((f - JUMP0) / EVERY);
      for (let j = Math.max(0, k); j <= k + 1; j++) {
        const fJ = JUMP0 + j * EVERY, fS = fJ + 13, sx = 2 * fS + heroX + 8 - cx;
        if (f < fS) { const A = (Math.floor(f / 5) & 1) === 0; P.blit(A ? P.SLIME_A : P.SLIME_B, sx - 7, groundY - (A ? 9 : 7)); }
        else if (f < fS + 7) P.blit(P.SLIME_F, sx - 7, groundY - 4);
        else if (f < fS + 16) { const a = f - fS - 7, s = P.PUFF[Math.min(2, Math.floor(a / 3))]; P.blit(s, sx - (s.w >> 1), groundY - 6 - Math.floor(a / 3)); }
        if (f >= fS && f < fS + 24 && (f < fS + 16 || (f & 1))) P.text('+100', sx - 14, groundY - 30 - Math.floor((f - fS) / 2), M(8), { sh: M(0) });
      }
      for (let wx = 120; wx < cx + 220; wx += 40) { const sx = wx - cx, y = groundY - 24;
        if (sx > heroX + 4) P.blit(P.COIN[(Math.floor(f / 3) + wx) & 3], sx - 4, y - 5);
        else { const a = Math.floor((heroX + 4 - sx) / 2); if (a < 9) { const s = P.SPARK[a < 3 ? 1 : a < 6 ? 2 : 0]; P.blit(s, sx - (s.w >> 1), y - (s.h >> 1)); } } }
      const fJ = k < 0 ? -99 : JUMP0 + k * EVERY, dj = f - fJ;
      const jh = dj >= 0 && dj < 22 ? Math.round(80 * (dj / 22) * (1 - dj / 22)) : 0;
      const key = jh > 0 ? (dj < 11 ? 'up' : 'down') : (dj >= 22 && dj < 24) || (f >= fJ + EVERY - 2) ? 'land' : 'run' + (Math.floor(f / 3) % 6);
      P.drawHero(key, heroX, groundY, jh);
      P.drawFG(cx, oy);
      let shake = 0, flash = 0, over = null;
      // chain: tiles pop in on their `at`, linked by a dithered cable; `breakAt` knocks tile `breakIndex` out
      if (row.chain) {
        const n = row.chain.length, tw = 24, gap = Math.floor((IW - 8 - n * tw) / Math.max(1, n - 1)), ty = oy - 26;
        const fB = Number.isFinite(row.breakAt) ? Math.round((row.breakAt - box.start) * FPS) : 1e9, bi = row.breakIndex ?? Math.floor(n / 2);
        const xs = row.chain.map((_, i) => 4 + i * (tw + gap));
        const on = row.chain.map((c) => f >= Math.round((c.at - box.start) * FPS));
        for (let i = 0; i < n - 1; i++) if (on[i + 1]) {                      // cable
          const dead = f >= fB + 2 * Math.abs(i + 0.5 - bi);
          for (let x = xs[i] + tw; x < xs[i + 1]; x++) for (let d = 0; d < 2; d++) if (!dead ? P.bay(x, ty + 9 + d) < 0.75 : P.bay(x, ty + 9 + d) < 0.25) P.px(x, ty + 9 + d, dead ? M(29) : ((x + f) >> 2) & 1 ? M(14) : M(13));
        }
        row.chain.forEach((c, i) => {
          if (!on[i]) return;
          const age = f - Math.round((c.at - box.start) * FPS), pop = age < 2 ? 2 : age < 4 ? -1 : 0, broken = i === bi && f >= fB;
          const x = xs[i], y = ty + pop;
          if (broken && f < fB + 3) { P.rect(x - 2, y - 2, tw + 4, 24, M(8)); return; }
          P.rect(x, y, tw, 20, M(0)); P.rect(x + 1, y + 1, tw - 2, 18, broken ? M(21) : M(8)); P.rect(x + 2, y + 2, tw - 4, 16, broken ? M(1) : M(26));
          const lab = String(c.text).toUpperCase().slice(0, 2), lw = P.textW(lab);
          P.text(lab, x + ((tw - lw) >> 1), y + 14, broken ? M(29) : M(8), { sh: M(0) });
          if (broken) P.line(x + 3, y + 3, x + tw - 4, y + 16, (a, b2) => P.px(a, b2, M(27)));
          if (age >= 0 && age < 6) { const s = P.SPARK[age < 2 ? 2 : age < 4 ? 1 : 0]; P.blit(s, x + (tw >> 1) - (s.w >> 1), y - 4 - (s.h >> 1)); }
        });
        if (f >= fB) { if (f < fB + 3) flash = 2; shake = f < fB + 6 ? [2, -2, 2, -1, 1, 0][f - fB] : 0;
          if (f >= fB + 4) over = f - fB - 4; }                                  // GAME OVER replaces the sub ribbon
      }
      // title: falls for 12 frames and LANDS on `at` (flash frames, squash-bounce, shake, sparks)
      const fT = Math.max(12, Math.round(local(row.at, box, 0.5) * FPS));
      const tLines = P.wrap(String(row.text || '').toUpperCase(), IW - 20, { scale: 2 });
      const dy = drop(f, fT);
      if (dy !== null) {
        const lh = 20, y0 = 34 + dy, fl = f === fT ? M(8) : f === fT + 1 ? M(15) : 0;
        tLines.forEach((ln, i) => { const w = P.textW(ln, { scale: 2 }); P.text(ln, (IW - w) >> 1, y0 + 16 + i * lh, fl || M(14), { sh: M(0), scale: 2 }); });
        shake = shake || shakeAt(f, fT);
        if (f >= fT && f < fT + 9) { const a = f - fT, s = P.SPARK[a < 3 ? 2 : a < 6 ? 1 : 0];
          for (const [ex, vx] of [[18, -2], [IW - 18, 2]]) P.blit(s, ex + vx * a - (s.w >> 1), y0 + 8 - a - (s.h >> 1)); }
        const ry = y0 + 24 + tLines.length * lh;
        if (over !== null) P.ribbon(String(row.breakText || 'GAME OVER').toUpperCase(), IW >> 1, ry, over);
        else if (row.sub && f >= fT + 4) P.ribbon(String(row.sub).toUpperCase(), IW >> 1, ry, f - fT - 4);
      }
      P.present(gl, fb, P.makeLUT(f, stage, flash), { shake, powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- quest: list as a quest log
  // row: {title?, items[{text, at}], time?}. Window over the sky; each item types in on its `at` with a tick
  // and a coin flying from the hero into the box.
  MG.scene('pxQuest', {
    ctx: 'webgl2', preload,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row);
      const oy = H - P.WH, groundY = oy + P.GROUND;
      P.world(f, stage, 20 + Math.floor(f / 6), oy);       // slow drift
      const HX = 156;                                      // hero stands right of the window, coins fly from him
      P.drawHero(idle(f), HX, groundY, 0, blinkAt(f), true);
      const items = row.items || [];
      // window: left 6..142, from the top down to just above the ground; opens over 4 frames
      const x0 = 6, w = 136, y0 = 14, tw = w - 30;
      const laid = items.map((it) => P.wrap(String(it.text), tw).slice(0, 2));
      // the window grows one row at a time as items land (2-frame steps), never an empty slab
      const arrived = items.filter((it) => f >= Math.round(local(it.at, box, 0.5) * FPS)).length;
      const rowsH = (m) => laid.slice(0, m).reduce((a, l) => a + 4 + 11 * l.length, 0);
      const lastAt = arrived ? Math.round(local(items[arrived - 1].at, box, 0.5) * FPS) : 0;
      const prevH = 16 + rowsH(Math.max(0, arrived - 1)), curH = 16 + rowsH(arrived);
      const full = Math.min(groundY - 4 - y0, f - lastAt < 2 && arrived ? Math.round((prevH + curH) / 2) : curH);
      const h = f < 2 ? 8 : full;
      P.box(x0, y0, w, h);
      if (!arrived && ((f >> 3) & 1)) P.text('_', x0 + 10, y0 + 13, M(8));
      if (f >= 4) {
        P.tag(String(row.title || 'QUEST').toUpperCase(), x0 + 4, y0 - 8);
        let y = y0 + 20;
        items.forEach((it, k) => {
          const lines = laid[k], lt = local(it.at, box, 0.5), n = typed(t, lt), adv = 4 + 11 * lines.length;
          if (n <= 0 || y > y0 + full - 6) { y += adv; return; }
          P.rect(x0 + 7, y - 8, 10, 10, M(0)); P.rect(x0 + 8, y - 7, 8, 8, M(1));
          const tf = f - Math.round(lt * FPS);
          if (tf >= 6) P.blit(P.TICK, x0 + 7, y - 9);
          let left = n;
          lines.forEach((ln, i) => { P.text(ln, x0 + 22, y + i * 11, M(8), { sh: M(1), n: left }); left -= ln.length + 1; });
          if (tf >= 0 && tf < 6) { const u = tf / 6, cxp = Math.round(HX + 4 + (x0 + 12 - HX - 4) * u), cyp = Math.round(groundY - 26 + (y - 3 - groundY + 26) * u - 20 * u * (1 - u));
            P.blit(P.COIN[(f >> 1) & 3], cxp - 3, cyp - 4); }
          if (tf >= 6 && tf < 12) { const s = P.SPARK[tf < 8 ? 2 : tf < 10 ? 1 : 0]; P.blit(s, x0 + 12 - (s.w >> 1), y - 3 - (s.h >> 1)); }
          y += adv;
        });
      }
      P.drawFG(0, oy);
      P.present(gl, fb, P.makeLUT(f, stage));
    },
  });

  // ---------------------------------------------------------------- levelup: a number the speaker said
  // row: {value, label?, at, time?}. Hero cheers; value drops in on `at` (2× pixel font), LEVEL UP ribbon,
  // coin fountain from the ground.
  MG.scene('pxLevelup', {
    ctx: 'webgl2', preload,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row);
      const oy = H - P.WH, groundY = oy + P.GROUND;
      const fV = Math.max(12, Math.round(local(row.at, box, 0.4) * FPS));   // lands on `at`
      P.world(f, stage, 60, oy);
      const tau = f - fV;
      if (tau >= 0) P.fountain(tau, 120, groundY - 4, groundY - 6, f);
      P.drawHero(tau >= 0 ? 'cheer' : idle(f), 40, groundY, tau >= 0 && tau < 8 ? [0, 3, 5, 6, 6, 5, 3, 0][tau] : 0, blinkAt(f));
      const dy = drop(f, fV); let shake = 0;
      if (dy !== null) {
        const v = String(row.value), scale = P.textW(v, { scale: 4 }) <= IW - 16 ? 4 : P.textW(v, { scale: 3 }) <= IW - 16 ? 3 : 2;
        const w = P.textW(v, { scale }), y0 = 26 + dy, flash = f === fV ? M(8) : f === fV + 1 ? M(15) : 0;
        P.text(v, (IW - w) >> 1, y0 + 8 * scale, flash || M(14), { sh: M(0), scale });
        shake = shakeAt(f, fV);
        if (f >= fV + 4) P.ribbon(String(row.label || 'LEVEL UP!').toUpperCase(), IW >> 1, y0 + 8 * scale + 10, f - fV - 4);
        if (f >= fV + 10) { const g = Math.floor((f - fV - 10) / 9) % 3, a = (f - fV - 10) % 9; if (a < 6) { const s = P.SPARK[a < 2 ? 0 : a < 4 ? 2 : 1]; const gx = [(IW - w) >> 1, (IW + w) >> 1, IW >> 1][g], gy = [y0 + 2, y0 + 8 * scale - 2, y0 - 2][g]; P.blit(s, gx - (s.w >> 1), gy - (s.h >> 1)); } }
      }
      P.drawFG(0, oy);
      P.present(gl, fb, P.makeLUT(f, stage), { shake, powerF: powerAt(row, t, box) });
    },
  });

  // ---------------------------------------------------------------- item: a product / tool the speaker names
  // row: {name, label?, at, time?}. Hero runs in and stops by a chest; the chest rattles, bursts open on `at`
  // (white flash, rays, coin fountain), the gem rises, ITEM GET! and the name types into a window.
  MG.scene('pxItem', {
    ctx: 'webgl2', preload,
    draw(gl, t, row, box) {
      const fb = fbFor(box), H = fb.h, f = Math.floor(t * FPS), stage = stageOf(row);
      const oy = H - P.WH, groundY = oy + P.GROUND;
      const fO = Math.max(14, Math.round(local(row.at, box, 0.8) * FPS));     // open frame
      P.world(f, stage, 40, oy);
      const chx = 104, tau = f - fO;
      if (tau >= 0 && tau < 40) P.rays(chx + 10, groundY - 11, tau < 6 ? 30 + tau * 18 : Math.max(40, 130 - (tau - 6) * 3), f, groundY);
      // hero runs in from x −20 to 70 (3 px/frame), then idles / cheers
      const hxs = Math.min(70, -20 + 3 * f), running = hxs < 70;
      if (tau >= 0) P.fountain(tau, chx + 10, groundY - 12, groundY - 6, f);
      let shake = 0;
      if (tau >= 0) { const cs = tau === 0 ? P.CHEST_HALF : P.CHEST_OPEN; P.blit(cs, chx, groundY - cs.h + 1); }
      else { const rattle = f >= fO - 18 ? [1, -1, 0, 1, -1, 1, 0, -1][f & 7] : 0, cs = f >= fO - 6 ? P.CHEST_CRACK : P.CHEST; P.blit(cs, chx + rattle, groundY - cs.h + 1); }
      P.drawHero(running ? 'run' + (Math.floor(f / 3) % 6) : tau >= 8 ? ((Math.floor(f / 6) & 1) ? 'get1' : 'get0') : idle(f), hxs, groundY, 0, !running && blinkAt(f));
      // gem rises from the chest, then sits over the hero's hands
      if (tau >= 1) { const u = Math.min(1, tau / 8), gx = Math.round(chx + 10 + (hxs + 8 - chx - 10) * u), gy = Math.round(groundY - 14 - 26 * Math.sin(Math.PI * u * 0.5) - (u >= 1 ? 6 : 0));
        P.blit(P.GEM, gx - 4, gy - 4); if ((f >> 1) & 1) P.px(gx + 3, gy - 3, M(8)); }
      if (tau >= 0 && tau < 4) shake = [2, -2, 1, -1][tau];
      // ITEM GET! + name window
      if (tau >= 2) {
        P.ribbon('ITEM GET!', IW >> 1, 18 - (tau < 4 ? 2 : 0), tau - 2);
        // name (gold) + optional label (white) typed inside one window
        const name = String(row.name || '').toUpperCase(), lines = P.wrap(name, IW - 40).slice(0, 2);
        const lab = row.label ? P.wrap(String(row.label).toUpperCase(), IW - 40).slice(0, 2) : [];
        const all = [...lines, ...lab], bw = Math.min(IW - 16, Math.max(...all.map((l) => P.textW(l))) + 24);
        const bh = 14 + 11 * lines.length + (lab.length ? 4 + 11 * lab.length : 0), bx = (IW - bw) >> 1, by = 44;
        if (tau >= 6) { P.box(bx, by, bw, bh); let left = typed(t, (fO + 6) / FPS);
          all.forEach((ln, i) => { const isLab = i >= lines.length, w = P.textW(ln);
            P.text(ln, (IW - w) >> 1, by + 16 + i * 11 + (isLab ? 4 : 0), isLab ? M(8) : M(14), { sh: M(1), n: left }); left -= ln.length + 1; }); }
      }
      P.drawFG(0, oy);
      P.present(gl, fb, P.makeLUT(f, stage, tau === 0 || tau === 1 ? 2 : 0), { shake });
    },
  });
})();
