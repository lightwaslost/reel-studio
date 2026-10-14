// shape-morph runtime (browser): ONE paused GSAP timeline, seek-safe. Layout switches are hard cuts (a face
// frame tweening between boxes crops the face mid-way); captions rise on the brief's curve cubic-bezier(0.7,0,0.3,1).
// The MG panels are drawn by the engine (assets/mg/*.js) on hf-seek, not by this timeline.
(function () {
  const R = window.REEL;
  const tl = gsap.timeline({ paused: true });
  const q = (s) => Array.from(document.querySelectorAll(s));
  const face = document.getElementById("face");
  const stage = document.getElementById("stage");
  const ease = (x) => { // cubic-bezier(0.7,0,0.3,1) by bisection (CustomEase is not bundled)
    let lo = 0, hi = 1, t = x; for (let i = 0; i < 30; i++) { const v = 3 * 0.7 * t * (1 - t) ** 2 + 3 * 0.3 * t * t * (1 - t) + t ** 3; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return 3 * t * t * (1 - t) + t ** 3; };
  const box = (g) => ({ left: g.face.x, top: g.face.y, width: g.face.w, height: g.face.h, borderRadius: g.face.radius });
  R.layouts.forEach((l, k) => {
    const g = R.geometry[l.layout];
    if (k === 0) { if (face) tl.set(face, box(g), 0); tl.set(stage, { opacity: g.stage }, 0); return; }
    if (face) tl.set(face, box(g), l.at);   // hard cut: a tweening frame crops the face mid-way (user rule)
    tl.set(stage, { opacity: g.stage }, l.at);
  });
  for (const el of q(".cap")) {
    const t0 = Number(el.dataset.start), t1 = t0 + Number(el.dataset.duration);
    tl.fromTo(el, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, ease }, t0);
    // a caption never outlives its layout: its band would land on the next layout's face or graphic
    const cut = R.layouts.find((l) => l.at > t0 + 1e-3 && l.at < t1);
    if (cut) tl.set(el, { opacity: 0 }, cut.at);
  }
  window.__timelines["reel"] = tl;
})();
