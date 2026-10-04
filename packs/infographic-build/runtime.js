// Generic declarative motion runtime (browser). Builds ONE paused GSAP timeline from data-* attributes.
// Seek-safe: every tween is a fromTo placed at an absolute time; no clocks, no randomness.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s) => Array.from(document.querySelectorAll(s));

  // Face box: full-bleed hook → inset. (Caption chunks are positioned statically per chunk by build.mjs.)
  const face = document.getElementById("face");
  const L = R.layout;
  const box = (b) => ({ left: b.x, top: b.y, width: b.w, height: b.h, borderWidth: b.border || 0 });
  if (R.hookUntil > 0) {
    tl.fromTo(face, box(L.hookFace), { ...box(L.face), duration: M.faceSnap.duration, ease: M.faceSnap.ease }, R.hookUntil);
  } else {
    tl.fromTo(face, box(L.face), { ...box(L.face), duration: 0.01 }, 0);
  }

  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const anim = el.dataset.anim || "pop";
    if (anim === "pop") tl.fromTo(el, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (anim === "rise")
      tl.fromTo(
        el,
        { opacity: 0, y: 36, filter: "blur(10px)" },
        { opacity: 1, y: 0, filter: "blur(0px)", duration: M.rise.duration, ease: M.rise.ease },
        t,
      );
    else if (anim === "grow") tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: M.grow.duration, ease: M.grow.ease }, t);
    else if (anim === "fill") tl.fromTo(el, { fill: el.getAttribute("fill") || "rgba(255,255,255,0.14)" }, { fill: el.dataset.fill, duration: 0.35 }, t);
  }

  for (const el of q("[data-count-to]")) {
    const from = Number(el.dataset.countFrom);
    const to = Number(el.dataset.countTo);
    const dec = Number(el.dataset.countDecimals);
    const fmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const o = { v: from };
    tl.fromTo(
      o,
      { v: from },
      { v: to, duration: Number(el.dataset.countDur), ease: "power2.out", onUpdate: () => (el.textContent = fmt.format(o.v)) },
      Number(el.dataset.countAt) + 0.1,
    );
  }

  // Actions resolved by build.mjs onto their targets.
  for (const el of q("[data-strike-at]")) {
    const t = Number(el.dataset.strikeAt);
    const line = el.querySelector(":scope > .ib-strike");
    if (line) tl.fromTo(line, { scaleX: 0, opacity: 1 }, { scaleX: 1, opacity: 1, duration: 0.3, ease: "power2.out" }, t);
    tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, t + 0.15);
  }
  for (const el of q("[data-dim-at]")) tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, Number(el.dataset.dimAt));
  for (const el of q("[data-break-at]")) {
    const t = Number(el.dataset.breakAt);
    const dot = el.querySelector(".ib-step-dot") || el;
    tl.to(dot, { backgroundColor: R.colors.bad, color: "#fff", duration: 0.2 }, t);
    tl.fromTo(dot, { scale: 1 }, { scale: 1.18, duration: 0.14, yoyo: true, repeat: 1, ease: "power1.inOut" }, t);
    for (const link of q(".ib-step-link")) tl.to(link, { opacity: 0.2, duration: 0.3 }, t + 0.1);
  }

  window.__timelines["reel"] = tl;
})();
