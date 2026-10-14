// vlog-series runtime (browser): ONE paused GSAP timeline, seek-safe. Layout switches are hard cuts
// (tl.set on the untimed #face wrapper). Overlays cut in (or pop briefly) at data-in and cut out at data-out.
// B-roll gets a slow push plus a handheld wobble from a seeded generator, so every seek lands on the same frame.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s, r = document) => Array.from(r.querySelectorAll(s));
  const face = document.getElementById("face");

  for (const l of R.layouts) {
    const f = R.geometry[l.layout].face;
    tl.set(face, { left: f.x, top: f.y, width: f.w, height: f.h, opacity: f.opacity }, l.at);
  }

  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const a = el.dataset.anim || "cut";
    if (a === "cut") tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.001, ease: "none" }, t);
    else if (a === "pop") tl.fromTo(el, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (a === "rise") tl.fromTo(el, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: M.rise.duration, ease: M.rise.ease }, t);
  }
  for (const el of q("[data-out]")) tl.to(el, { opacity: 0, duration: 0.001, ease: "none" }, Number(el.dataset.out));

  // Route line draws on.
  for (const p of q("[data-draw]")) {
    tl.fromTo(p, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: M.route.duration, ease: M.route.ease }, Number(p.dataset.draw));
  }

  // B-roll: push from entrance to chapter end + handheld wobble (seeded, finite tweens).
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (const el of q(".c-img")) {
    const ch = el.closest(".chapter");
    const t0 = el.dataset.in !== undefined ? Number(el.dataset.in) : Number(ch.dataset.start);
    const t1 = Number(ch.dataset.start) + Number(ch.dataset.duration);
    const kb = el.querySelector(".kb");
    const mode = el.dataset.kb;
    const from = { scale: 1.08, xPercent: 0 }, to = { scale: 1.16, xPercent: 0 };
    if (mode === "out") { from.scale = 1.18; to.scale = 1.08; }
    if (mode === "left") { from.scale = to.scale = 1.14; from.xPercent = 2.5; to.xPercent = -2.5; }
    if (mode === "right") { from.scale = to.scale = 1.14; from.xPercent = -2.5; to.xPercent = 2.5; }
    tl.fromTo(kb, from, { ...to, duration: Math.max(0.4, t1 - t0), ease: "none" }, t0);
    const img = kb.querySelector("img.main");
    if (!img) continue;
    tl.set(img, { x: 0, y: 0, rotation: 0 }, t0);
    for (let t = t0; t < t1 - 0.05; t += 0.42) {
      tl.to(img, { x: rnd() * 14, y: rnd() * 10, rotation: rnd() * 0.6, duration: 0.42, ease: "sine.inOut" }, t);
    }
  }

  window.__timelines["reel"] = tl;
})();
