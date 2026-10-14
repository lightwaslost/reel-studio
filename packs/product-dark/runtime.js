// product-dark runtime (browser). ONE paused GSAP timeline built from data-* attributes + REEL.layouts.
// Seek-safe: layout flips are tl.set at absolute times on untimed wrappers; entrances are fromTo.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s, root = document) => Array.from(root.querySelectorAll(s));

  // ---------- layout timeline: face card / punch-in / hidden, stage, caption position ----------
  const face = document.getElementById("face");
  const zoom = document.getElementById("faceZoom");
  const stage = document.getElementById("stage");
  const caps = document.getElementById("caps");
  const G = R.geometry;
  const faceState = (f) => ({ left: f.x, top: f.y, width: f.w, height: f.h, borderRadius: f.r, opacity: f.o });
  const stageState = (s) => ({ left: s.x, top: s.y, width: s.w, height: s.h, opacity: s.o });
  const root = document.getElementById("root");
  const capState = (c) => {
    const st = (R.capStyles || {})[c.style || (c.pill ? "pill" : "plain")] || { size: 58, bg: c.pill ? "var(--capPill)" : "rgba(0,0,0,0)", ink: "var(--capInk)" };
    return { top: c.y, "--capBg": st.bg, "--capInk2": st.ink, "--capSize": st.size + "px" };
  };
  // A layouts[] entry may override the crop for that stretch: { pos: "50% 45%", scale: 1 } (e.g. two people in frame).
  const anyPos = R.layouts.some((L) => L.pos);
  R.layouts.forEach((L, k) => {
    const g = G[L.layout];
    const t = k === 0 ? 0 : L.at;
    tl.set(face, faceState(g.face), t);
    const pos = L.pos || (anyPos ? R.facePos || g.face.pos || R.defaultPos : !R.facePos && g.face.pos);
    if (pos) tl.set(face, { "--faceObj": pos }, t);
    tl.set(zoom, { scale: L.scale ?? g.face.scale }, t);
    tl.set(stage, stageState(g.stage), t);
    tl.set(caps, capState(g.cap), t);
  });

  // ---------- theme switches per chapter (tokens are CSS variables on #root) ----------
  for (const s of R.themeSwitches || []) {
    const vars = {};
    for (const [k, v] of Object.entries(s.vars)) if (typeof v === "string") vars["--" + k] = v;
    tl.set(root, vars, s.at);
  }

  // ---------- entrances ----------
  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const a = el.dataset.anim || "pop";
    if (a === "pop") tl.fromTo(el, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (a === "rise") tl.fromTo(el, { opacity: 0, y: 40, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: M.rise.duration, ease: M.rise.ease }, t);
    else if (a === "mask") tl.fromTo(el, { yPercent: 108 }, { yPercent: 0, duration: M.mask.duration, ease: M.mask.ease }, t);
    else if (a === "grow") tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: M.grow.duration, ease: M.grow.ease }, t);
    else if (a === "draw") {
      const len = Number(el.dataset.len || 100);
      tl.fromTo(el, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: M.draw.duration, ease: M.draw.ease }, t);
    } else if (a === "fill") tl.fromTo(el, { fill: R.colors.mapLand }, { fill: el.dataset.fill, duration: 0.3 }, t);
  }

  // ---------- typed text (comment CTA) ----------
  for (const el of q("[data-type-at]")) tl.set(el, { display: "inline" }, Number(el.dataset.typeAt));
  for (const el of q("[data-hide-at]")) tl.set(el, { display: "none" }, Number(el.dataset.hideAt));
  for (const el of q("[data-lit-at]"))
    tl.fromTo(el, { backgroundColor: "#2b2b2b", color: R.colors.textMuted }, { backgroundColor: R.colors.accent, color: R.colors.accentInk, duration: 0.2 }, Number(el.dataset.litAt));
  for (const caret of q(".pd-caret")) {
    const cta = caret.closest("[data-in]");
    const t0 = cta ? Number(cta.dataset.in) : 0;
    const reps = Math.max(0, Math.floor((R.duration - t0) / 0.5) - 1);
    tl.fromTo(caret, { opacity: 1 }, { opacity: 0, duration: 0.25, ease: "steps(1)", yoyo: true, repeat: reps, repeatDelay: 0.25 }, t0);
  }

  // ---------- counters ----------
  for (const el of q("[data-count-to]")) {
    const from = Number(el.dataset.countFrom);
    const to = Number(el.dataset.countTo);
    const dec = Number(el.dataset.countDecimals);
    const fmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const o = { v: from };
    tl.fromTo(o, { v: from }, { v: to, duration: Number(el.dataset.countDur), ease: "power2.out", onUpdate: () => (el.textContent = fmt.format(o.v)) }, Number(el.dataset.countAt) + 0.1);
  }

  // ---------- actions (set by build.mjs from storyboard.actions, or inline strikeAt) ----------
  for (const el of q("[data-strike-at]")) {
    const t = Number(el.dataset.strikeAt);
    const line = el.querySelector(".pd-strike");
    if (line) tl.fromTo(line, { scaleX: 0, opacity: 1 }, { scaleX: 1, opacity: 1, duration: 0.28, ease: "power2.out" }, t);
    tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, t + 0.12);
  }
  for (const el of q("[data-dim-at]")) tl.to(el, { opacity: M.dim.opacity, duration: M.dim.duration }, Number(el.dataset.dimAt));
  for (const el of q("[data-break-at]")) {
    const t = Number(el.dataset.breakAt);
    const dot = el.querySelector(".pd-node-dot") || el;
    tl.to(dot, { backgroundColor: R.colors.bad, borderColor: R.colors.bad, color: "#fff", duration: 0.18 }, t);
    tl.fromTo(dot, { scale: 1 }, { scale: 1.16, duration: 0.12, yoyo: true, repeat: 1, ease: "power1.inOut" }, t);
    const chain = el.closest(".pd-chain");
    if (chain) for (const link of q(".pd-link", chain)) tl.to(link, { backgroundColor: R.colors.bad, opacity: 0.35, duration: 0.25 }, t + 0.08);
  }

  window.__timelines["reel"] = tl;
})();
