// split-broll runtime (browser): ONE paused GSAP timeline, seek-safe. Layout switches are hard cuts
// (tl.set on the untimed #face / #seam / #shade wrappers), like the references; entrances are fromTo
// at each element's data-in; Ken Burns runs from an image's entrance to the next image (or chapter end).
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s, r = document) => Array.from(r.querySelectorAll(s));
  const face = document.getElementById("face");
  const vid = document.getElementById("aroll");
  const seam = document.getElementById("seam");
  const shade = document.getElementById("shade");

  const apply = (g, t) => {
    const f = g.face;
    tl.set(face, { left: f.x, top: f.y, width: f.w, height: f.h, borderRadius: f.radius, outlineWidth: f.border, opacity: f.opacity }, t);
    if (vid) tl.set(vid, { objectPosition: f.pos }, t);
    tl.set(seam, { opacity: g.seam }, t);
    tl.set(shade, { opacity: g.shade }, t);
  };
  R.layouts.forEach((l) => apply(R.geometry[l.layout], l.at));

  const chapterOf = (el) => el.closest(".chapter");
  const chStart = (ch) => Number(ch.dataset.start);
  const chEnd = (ch) => Number(ch.dataset.start) + Number(ch.dataset.duration);

  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const a = el.dataset.anim || "pop";
    if (a === "pop") tl.fromTo(el, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (a === "rise") tl.fromTo(el, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: M.rise.duration, ease: M.rise.ease }, t);
    else if (a === "swap") tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: "none" }, t);
    else if (a === "slam") tl.fromTo(el, { opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, duration: 0.26, ease: "power3.out" }, t);
    else if (a === "fill") tl.fromTo(el, { fill: "rgba(255,255,255,0.10)" }, { fill: el.dataset.fill, duration: 0.3 }, t);
    else if (a === "fly") {
      const dx = Number(el.dataset.dx), dy = Number(el.dataset.dy), rot = Number(el.dataset.rot);
      tl.fromTo(el, { opacity: 0, x: -dx, y: -dy, scale: 0.3, rotation: 0 }, { opacity: 1, x: 0, y: 0, scale: 1, rotation: rot, duration: 0.42, ease: "back.out(1.3)" }, t);
    }
  }

  // Ken Burns: each image moves from its entrance until the next image in its chapter (or chapter end).
  for (const ch of q(".chapter")) {
    const imgs = q(".c-img", ch);
    imgs.forEach((el, k) => {
      const t0 = el.dataset.in !== undefined ? Number(el.dataset.in) : chStart(ch);
      const nxt = imgs[k + 1];
      const t1 = nxt && nxt.dataset.in !== undefined ? Number(nxt.dataset.in) + 0.15 : chEnd(ch);
      const kb = el.querySelector(".kb");
      const d = Math.max(0.5, t1 - t0);
      const mode = el.dataset.kb;
      const from = { scale: 1.02, x: 0 }, to = { scale: 1.12, x: 0 };
      if (mode === "out") { from.scale = 1.14; to.scale = 1.03; }
      if (mode === "left") { from.scale = to.scale = 1.12; from.x = 40; to.x = -40; }
      if (mode === "right") { from.scale = to.scale = 1.12; from.x = -40; to.x = 40; }
      tl.fromTo(kb, from, { ...to, duration: d, ease: "none" }, t0);
    });
  }

  // Clipping highlights sweep left → right across the phrase (background-size on an inline span).
  for (const el of q("[data-mark-at]")) {
    const t = Number(el.dataset.markAt);
    tl.fromTo(el, { backgroundSize: "0% 100%", color: "#141414" }, { backgroundSize: "100% 100%", color: "#ffffff", duration: 0.5, ease: "power1.inOut" }, t);
  }
  // say lines leave at their `until`.
  for (const el of q("[data-out]")) tl.to(el, { opacity: 0, duration: 0.15 }, Number(el.dataset.out));
  for (const el of q("[data-dim-at]")) tl.to(el, { opacity: 0.3, filter: "grayscale(1)", duration: 0.3 }, Number(el.dataset.dimAt));

  window.__timelines["reel"] = tl;
})();
