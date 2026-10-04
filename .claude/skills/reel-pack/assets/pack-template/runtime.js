// __NAME__ runtime (browser): ONE paused GSAP timeline, seek-safe. Layout switches animate the untimed
// #face wrapper and fade #stage at absolute times; entrances are fromTo at each element's data-in.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s) => Array.from(document.querySelectorAll(s));
  const face = document.getElementById("face");
  const stage = document.getElementById("stage");
  const box = (g) => ({ left: g.face.x, top: g.face.y, width: g.face.w, height: g.face.h, borderRadius: g.face.radius });

  R.layouts.forEach((l, k) => {
    const g = R.geometry[l.layout];
    if (k === 0) {
      if (face) tl.set(face, box(g), 0);
      tl.set(stage, { opacity: g.stage }, 0);
      return;
    }
    if (face) tl.to(face, { ...box(g), duration: M.layout.duration, ease: M.layout.ease }, l.at);
    tl.to(stage, { opacity: g.stage, duration: 0.2 }, l.at);
  });

  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const a = el.dataset.anim || "pop";
    if (a === "pop") tl.fromTo(el, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (a === "rise") tl.fromTo(el, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: M.rise.duration, ease: M.rise.ease }, t);
    else if (a === "fill") tl.fromTo(el, { fill: "rgba(255,255,255,0.14)" }, { fill: el.dataset.fill, duration: 0.3 }, t);
  }
  for (const el of q("[data-dim-at]")) tl.to(el, { opacity: 0.35, duration: 0.3 }, Number(el.dataset.dimAt));

  window.__timelines["reel"] = tl;
})();
