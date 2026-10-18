// float-screens runtime (browser): ONE paused GSAP timeline built from the keyframes compose.mjs planned.
// Every tween sits at an absolute time; floats are finite yoyo tweens; nothing reads the clock. Seek-safe.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const P = R.perspective || 1500;
  const tl = gsap.timeline({ paused: true });
  const $ = (id) => document.getElementById(id);
  const face = $("face"), inner = $("faceInner"), push = $("facePush"), world = $("world"), spot = $("spot"), glow = $("glow");

  // ---------- face card: layout moves (card rect + tilt + inner crop) ----------
  const geo = R.face.geo;
  const faceState = (g) => ({ left: g.left, top: g.top, width: g.width, height: g.height, rotationY: g.ry, rotationX: g.rx, rotation: g.rz, borderRadius: g.radius, opacity: g.o });
  const innerState = (g) => ({ x: g.ix, y: g.iy, scale: g.is });
  const spotState = (g) => ({ left: g.left + g.width / 2, top: g.top + g.height * 0.42 });
  gsap.set(face, { transformPerspective: P, transformOrigin: "50% 50%" });
  gsap.set(inner, { transformOrigin: "0 0" });
  R.face.layouts.forEach((l, k) => {
    const g = geo[l.layout];
    if (k === 0) {
      tl.set(face, faceState(g), 0);
      tl.set(inner, innerState(g), 0);
      tl.set(spot, spotState(g), 0);
      tl.set("#faceBezel", { opacity: g.phone }, 0);
      return;
    }
    const d = M.layout.duration, e = M.layout.ease;
    tl.to(face, { ...faceState(g), duration: d, ease: e }, l.at);
    // the corner bubble always sits on top (it rides over full-frame screens); every other framing sits under them
    tl.set(face, { zIndex: l.layout === "mini" ? 60 : 20 }, l.at);
    tl.to(inner, { ...innerState(g), duration: d, ease: e }, l.at);
    tl.to(spot, { ...spotState(g), duration: d * 1.4, ease: "power2.inOut" }, l.at);
    tl.to("#faceBezel", { opacity: g.phone, duration: d * 0.6 }, l.at + d * 0.4);
    // a short swing on the move: the card turns into the new position and settles
    tl.to(face, { rotationY: g.ry + (k % 2 ? 9 : -9), duration: d * 0.5, ease: "power2.out" }, l.at);
    tl.to(face, { rotationY: g.ry, duration: d * 0.7, ease: "power2.inOut" }, l.at + d * 0.5);
    tl.fromTo("#faceSheen", { xPercent: -160 }, { xPercent: 160, duration: 0.7, ease: "power2.inOut" }, l.at + d * 0.4);
  });

  // the card leans away as a screen lands beside it, then settles
  for (const n of R.nudges || []) {
    const ry0 = n.ry - n.dir * 7;
    tl.to(face, { x: n.dir * 30, scale: 0.97, rotationY: n.ry, duration: 0.22, ease: "power2.out" }, n.t);
    tl.to(face, { x: 0, scale: 1, rotationY: ry0, duration: 0.8, ease: "elastic.out(1, 0.55)" }, n.t + 0.22);
  }

  // cutout framing: once the card has landed on the cutout rect, its background melts away (the matte takes over),
  // screens pass behind the speaker; on the way out the card comes back first, then moves
  const cut = $("cutWrap"), cutPush = $("cutPush");
  for (const w of R.cutWins || []) {
    if (!cut) break;
    const tIn = w.at + M.layout.duration * 0.85;
    tl.fromTo(cut, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power1.inOut", immediateRender: false }, tIn);
    tl.to(face, { opacity: 0, duration: 0.3, ease: "power1.inOut" }, tIn + 0.05);
    tl.fromTo(cutPush, { scale: 1 }, { scale: 1.04, duration: Math.max(0.2, w.until - tIn), ease: "none", immediateRender: false }, tIn);
    tl.set(face, { opacity: w.nextO }, w.until - 0.02);
    tl.to(cut, { opacity: 0, duration: w.nextO ? 0.12 : 0.35 }, w.until - 0.02);
  }

  // slow push-in + punch-in hard cuts (piecewise keys: tween between keys, set on cuts)
  const pk = R.push;
  for (let k = 0; k < pk.length; k++) {
    const a = pk[k], b = pk[k + 1];
    if (k === 0 || a.cut) tl.set(push, { scale: a.v }, a.t);
    if (b && !b.cut && b.t > a.t) tl.fromTo(push, { scale: a.v }, { scale: b.v, duration: b.t - a.t, ease: "none", immediateRender: false }, a.t);
  }
  for (const t of R.flashes) tl.fromTo("#flash", { opacity: 0.22 }, { opacity: 0, duration: 0.14, ease: "power1.out", immediateRender: false }, t);

  // face float: a slow breathing drift on the card (y + a little X tilt), finite repeats
  {
    const per = 3.4, n = Math.ceil(R.duration / per);
    tl.fromTo(face, { y: -4 }, { y: 4, duration: per, ease: "sine.inOut", yoyo: true, repeat: n, immediateRender: false }, 0);
  }

  // ---------- camera: the whole world drifts (rests hold) ----------
  const cam = R.cam;
  gsap.set(world, { transformPerspective: P * 1.6, transformOrigin: "500px 760px" });
  const camState = (c) => ({ rotationX: c.rx, rotationY: c.ry, x: c.x, y: c.y, scale: c.s });
  tl.set(world, camState(cam[0]), 0);
  for (let k = 1; k < cam.length; k++) {
    const a = cam[k - 1], b = cam[k];
    if (a.rest) { tl.set(world, camState(a), a.t); continue; }
    tl.to(world, { ...camState(b), duration: Math.max(0.1, b.t - a.t), ease: "sine.inOut" }, a.t);
  }
  // background glow drifts across the stage over the whole reel
  tl.fromTo(glow, { xPercent: -18, yPercent: -6 }, { xPercent: 22, yPercent: 10, duration: R.duration, ease: "sine.inOut" }, 0);

  // ---------- screens ----------
  const tf = (k) => {
    const o = { x: k.x, y: k.y, scale: k.s, rotationX: k.rx, rotationY: k.ry, rotation: k.rz, opacity: k.o };
    if (k.w !== undefined) { o.width = k.w; o.height = k.h; }
    return o;
  };
  for (const s of R.screens) {
    const el = $("scr-" + s.id), flt = $("flt-" + s.id);
    const dim = el.querySelector(".fs-dim");
    gsap.set(el, { transformPerspective: P, transformOrigin: "50% 50%" });
    s.keys.forEach((k, i) => {
      if (k.set) {
        tl.set(el, { ...tf(k), zIndex: k.z }, Math.max(0, k.t - 0.001));
        tl.set(dim, { opacity: k.dim || 0 }, Math.max(0, k.t - 0.001));
        return;
      }
      tl.set(el, { zIndex: k.z }, k.t);
      tl.to(el, { ...tf(k), duration: k.dur, ease: k.ease }, k.t);
      tl.to(dim, { opacity: k.dim || 0, duration: k.dur, ease: "power1.inOut" }, k.t);
      if (k.full !== undefined) tl.to(el.querySelector(".fs-body"), { "--chrome": k.full ? 0 : 1, duration: k.dur * 0.6 }, k.t);
      if (k.full !== undefined) el.classList.toggle("can-full", true);
    });
    // hidden outside its life (opacity 0 still counts for layout audits and hit-testing)
    const life0 = s.keys[0].t, last = s.keys[s.keys.length - 1];
    tl.set(el, { visibility: "hidden" }, 0);
    tl.set(el, { visibility: "visible" }, Math.max(0, life0 - 0.001));
    if (last.o === 0 && !last.set) tl.set(el, { visibility: "hidden" }, last.t + last.dur + 0.01);
    const f = s.float;
    tl.fromTo(flt, { y: -f.y, rotation: -f.rz, rotationY: -f.ry }, { y: f.y, rotation: f.rz, rotationY: f.ry, duration: f.per / 2, ease: "sine.inOut", yoyo: true, repeat: f.n * 2 - 1, immediateRender: false }, f.start);
    if (s.sheen !== null) {
      const sh = el.querySelector(".fs-sheen");
      if (sh) tl.fromTo(sh, { xPercent: -170 }, { xPercent: 170, duration: 0.8, ease: "power2.inOut", immediateRender: false }, s.sheen);
    }
    if (s.shake !== null) {
      // stamp lands: it jolts a few px and settles in 0.25 s
      const t0 = s.shake;
      tl.fromTo(el.querySelector(".fs-body"), { x: 0 }, { keyframes: [{ x: 9, y: -5, duration: 0.05 }, { x: -6, y: 4, duration: 0.06 }, { x: 3, y: -2, duration: 0.06 }, { x: 0, y: 0, duration: 0.08 }], immediateRender: false }, t0);
    }
  }

  // ---------- captions: each chunk rises in ----------
  for (const c of document.querySelectorAll(".cap")) {
    const t = Number(c.dataset.start);
    const sp = c.firstElementChild;
    if (sp) tl.fromTo(sp, { y: 18, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.16, ease: "power3.out", immediateRender: false }, t);
  }

  window.__timelines["reel"] = tl;
})();
