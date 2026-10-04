// cinematic-trend runtime: ONE paused GSAP timeline built from data attributes + window.REEL.
// Seek-safe: absolute-time fromTo/set only; no clocks, no randomness, no callbacks for visual state.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s) => Array.from(document.querySelectorAll(s));

  // ---- layout flips: face + matted subject share the same box, stage background fades with insert ----
  const boxes = [document.getElementById("face"), document.getElementById("subject")].filter(Boolean);
  const inners = [document.getElementById("face-inner"), document.getElementById("subject-inner")].filter(Boolean);
  const stage = document.getElementById("stage-bg");
  const L = R.layouts;
  const box = (f) => ({ left: f.x, top: f.y, width: f.w, height: f.h, borderRadius: f.radius });
  const inner = (f) => ({ left: f.inner.x, top: f.inner.y, width: f.inner.w, height: f.inner.h });
  const first = L[R.flips[0].layout].face;
  tl.set(boxes, box(first), 0);
  tl.set(inners, inner(first), 0);
  tl.set(stage, { opacity: R.flips[0].layout === "insert" ? 1 : 0 }, 0);
  for (let k = 1; k < R.flips.length; k++) {
    const { t, layout } = R.flips[k];
    const prev = L[R.flips[k - 1].layout].face;
    const f = L[layout].face;
    if (R.flips[k - 1].layout === layout) continue;
    tl.fromTo(boxes, box(prev), { ...box(f), duration: M.flip.duration, ease: M.flip.ease }, t - 0.1);
    tl.fromTo(inners, inner(prev), { ...inner(f), duration: M.flip.duration, ease: M.flip.ease }, t - 0.1);
    tl.fromTo(stage, { opacity: layout === "insert" ? 0 : 1 }, { opacity: layout === "insert" ? 1 : 0, duration: 0.35 }, t - 0.1);
  }

  // Matted subject segments are timed clips (one per behind-head title), so the runtime owns nothing here.

  // ---- entrances ----
  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const a = el.dataset.anim || "pop";
    if (a === "pop") tl.fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (a === "card")
      tl.fromTo(el, { opacity: 0, scale: 0.9, y: 40, filter: "blur(14px)" }, { opacity: 1, scale: 1, y: 0, filter: "blur(0px)", duration: M.rise.duration, ease: M.rise.ease }, t);
    else if (a === "rise") tl.fromTo(el, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: M.rise.duration, ease: M.rise.ease }, t);
    else if (a === "blurin")
      tl.fromTo(el, { opacity: 0, scale: 1.12, filter: "blur(28px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: M.blurin.duration, ease: M.blurin.ease }, t);
    else if (a === "drop")
      tl.fromTo(el, { opacity: 0, y: -50, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.32, ease: "power3.out" }, t);
    else if (a === "type") tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.01 }, t);
    else if (a === "fill") tl.fromTo(el, { fill: el.getAttribute("fill") || "rgba(30,26,22,0.10)" }, { fill: el.dataset.fill, duration: 0.35 }, t);
  }
  // ---- exits ----
  for (const el of q("[data-out]")) {
    const t = Number(el.dataset.out);
    tl.to(el, { opacity: 0, filter: "blur(24px)", scale: 1.05, duration: M.blurout.duration, ease: M.blurout.ease }, t);
  }
  for (const el of q("[data-dim-at]")) tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, Number(el.dataset.dimAt));

  window.__timelines["reel"] = tl;
})();
