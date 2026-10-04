// pixel-diorama HTML runtime: one paused GSAP timeline from data-* attributes (seek-safe fromTo at
// absolute times). The 3D layer and the screen perspective mapping live in runtime-three.js.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s) => Array.from(document.querySelectorAll(s));

  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const a = el.dataset.anim || "pop";
    if (a === "pop") tl.fromTo(el, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (a === "rise") tl.fromTo(el, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: M.rise.duration, ease: M.rise.ease }, t);
    else if (a === "grow") tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: M.grow.duration, ease: M.grow.ease }, t);
    else if (a === "tick") tl.fromTo(el, { opacity: 0, scale: 0.2, rotation: -25 }, { opacity: 1, scale: 1, rotation: 0, duration: M.tick.duration, ease: M.tick.ease }, t);
    else if (a === "type") tl.fromTo(el, { opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)", duration: 0.45, ease: "steps(14)" }, t);
    else if (a === "stamp") tl.fromTo(el, { opacity: 0, scale: 2.2, rotation: -16 }, { opacity: 1, scale: 1, rotation: -8, duration: 0.24, ease: "power4.in" }, t);
    else if (a === "tile") tl.fromTo(el, { opacity: 0, scale: 0.4, y: 14 }, { opacity: 1, scale: 1, y: 0, duration: 0.2, ease: "back.out(2.4)" }, t);
    else if (a === "drop") tl.fromTo(el, { opacity: 0, y: -40, rotation: -4 }, { opacity: 1, y: 0, rotation: -1.2, duration: 0.38, ease: "back.out(1.6)" }, t);
    else if (a === "fill") tl.fromTo(el, { fill: "rgba(150,170,255,0.16)" }, { fill: el.dataset.fill, duration: 0.35 }, t);
  }

  // Rows with an out time leave before the next row lands.
  for (const el of q("[data-out]")) tl.to(el, { opacity: 0, scale: 0.9, duration: 0.2 }, Number(el.dataset.out));

  // A checked item: text goes muted + struck once its tick lands.
  for (const tick of q(".pd-tick[data-in]")) {
    const row = tick.closest(".pd-check");
    if (row) tl.fromTo(row.querySelector(".pd-check-text"), { opacity: 1 }, { opacity: 0.55, duration: 0.25 }, Number(tick.dataset.in) + 0.15);
  }

  // Typing comment box.
  for (const el of q("[data-type]")) {
    const text = el.dataset.type;
    const t0 = Number(el.dataset.typeAt);
    const o = { n: 0 };
    tl.fromTo(o, { n: 0 }, { n: text.length, duration: Math.max(0.35, text.length * 0.09), ease: "none", onUpdate: () => (el.textContent = text.slice(0, Math.round(o.n))) }, t0);
  }

  for (const el of q("[data-dim-at]")) tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, Number(el.dataset.dimAt));
  for (const el of q("[data-strike-at]")) tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, Number(el.dataset.strikeAt));
  for (const el of q("[data-break-at]")) {
    const t = Number(el.dataset.breakAt);
    const dot = el.querySelector(".pd-node-dot") || el;
    tl.to(dot, { backgroundColor: R.theme.bad, color: "#fff", duration: 0.18 }, t);
    tl.fromTo(el, { x: 0 }, { x: 6, duration: 0.05, yoyo: true, repeat: 5, ease: "none" }, t);
    for (const link of q(".pd-link")) tl.to(link, { opacity: 0.15, duration: 0.3 }, t + 0.1);
  }

  window.__timelines["reel"] = tl;
})();
