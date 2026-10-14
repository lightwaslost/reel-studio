// cel-boil runtime (browser): ONE paused GSAP timeline, seek-safe. Layout switches are hard cuts (the celFrame
// scene covers them with a poof); caption labels boil — a new hand-placed offset/tilt every drawing (on 3s).
(function () {
  const R = window.REEL;
  const tl = gsap.timeline({ paused: true });
  const q = (s) => Array.from(document.querySelectorAll(s));
  const face = document.getElementById("face");
  const stage = document.getElementById("stage");
  const box = (g) => ({ left: g.face.x, top: g.face.y, width: g.face.w, height: g.face.h });
  R.layouts.forEach((l) => {
    const g = R.geometry[l.layout];
    if (face) tl.set(face, { ...box(g), opacity: g.faceVisible === false ? 0 : 1 }, l.at);
    tl.set(stage, { opacity: g.stage }, l.at);
  });
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const caps = q(".cap");
  const p = { t: 0 };
  tl.fromTo(p, { t: 0 }, { t: R.duration, duration: R.duration, ease: "none", onUpdate: () => {
    const id = Math.floor(p.t * 8 + 1e-6);
    caps.forEach((el, k) => {
      const dx = (hash(id, k) - 0.5) * 3, dy = (hash(id, k + 7) - 0.5) * 3, r = -0.8 + (hash(id, k + 3) - 0.5) * 0.7;
      el.style.transform = `translateX(-50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`;
    });
  } }, 0);
  window.__timelines["reel"] = tl;
})();
