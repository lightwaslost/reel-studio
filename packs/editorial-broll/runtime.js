// editorial-broll runtime (browser): ONE paused GSAP timeline. Seek-safe — layout flips are tl.set at
// absolute times on untimed wrappers; entrances are fromTo at absolute times; Ken Burns is one linear
// fromTo per image spanning its chapter.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s, root = document) => Array.from(root.querySelectorAll(s));

  // Layouts: move the speaker (full frame / framed low) and the caption band.
  const shift = document.getElementById("faceShift");
  const caps = document.getElementById("caps");
  R.layouts.forEach((L, k) => {
    const g = R.geometry[L.layout] || R.geometry.face;
    const t = k === 0 ? 0 : L.at;
    tl.set(shift, { y: g.videoY }, t);
    tl.set(caps, { top: g.capY }, t);
  });

  // Ken Burns on every B-roll image for the life of its chapter.
  for (const img of q("img[data-kb]")) {
    const ch = img.closest(".chapter");
    const t0 = Number(ch.dataset.start);
    const d = Math.max(0.5, Number(ch.dataset.duration) - 0.02);
    const s = M.kenBurns.scale;
    const p = M.kenBurns.pan;
    const kb = img.dataset.kb;
    const from = kb === "out" ? { scale: 1 + s, x: 0 } : kb === "left" ? { scale: 1 + s * 0.6, x: p } : kb === "right" ? { scale: 1 + s * 0.6, x: -p } : { scale: 1, x: 0 };
    const to = kb === "out" ? { scale: 1, x: 0 } : kb === "left" ? { scale: 1 + s * 0.6, x: -p } : kb === "right" ? { scale: 1 + s * 0.6, x: p } : { scale: 1 + s, x: 0 };
    tl.fromTo(img, from, { ...to, duration: d, ease: "none" }, t0);
  }

  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const a = el.dataset.anim || "pop";
    if (a === "pop") tl.fromTo(el, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (a === "rise") tl.fromTo(el, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: M.rise.duration, ease: M.rise.ease }, t);
    else if (a === "grow") tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: M.grow.duration, ease: M.grow.ease }, t);
    else if (a === "mark") tl.fromTo(el, { backgroundSize: "0% 82%" }, { backgroundSize: "100% 82%", duration: M.grow.duration, ease: M.grow.ease }, t);
    else if (a === "stamp") tl.fromTo(el, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.22, ease: "power4.in" }, t);
    else if (a === "type") {
      // Keyword types in letter by letter (stepped clip), the box grows with it.
      const n = Number(el.dataset.chars) || 5;
      tl.fromTo(el, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.07 * n, ease: `steps(${n})` }, t);
    } else if (a === "fill") {
      const ch = el.closest(".chapter");
      const t0 = Math.max(t, ch ? Number(ch.dataset.start) : 0);
      tl.fromTo(el, { fill: R.colors.mapLand }, { fill: el.dataset.fill, duration: 0.3 }, t0);
    }
  }

  // Actions resolved by build.mjs onto their targets.
  for (const el of q("[data-dim-at]")) tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, Number(el.dataset.dimAt));
  for (const el of q("[data-strike-at]")) tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, Number(el.dataset.strikeAt));
  for (const el of q("[data-break-at]")) {
    const t = Number(el.dataset.breakAt);
    const dot = el.querySelector(".eb-node-dot") || el;
    tl.to(dot, { backgroundColor: R.colors.red, borderColor: R.colors.red, color: "#fff", duration: 0.18 }, t);
    tl.fromTo(dot, { scale: 1 }, { scale: 1.16, duration: 0.12, yoyo: true, repeat: 1, ease: "power1.inOut" }, t);
    const chain = el.closest(".eb-chain");
    if (chain) for (const link of q(".eb-link", chain)) tl.to(link, { opacity: 0.18, duration: 0.3 }, t + 0.08);
  }

  window.__timelines["reel"] = tl;
})();
