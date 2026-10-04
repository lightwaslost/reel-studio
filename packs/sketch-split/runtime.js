// sketch-split runtime (browser): ONE paused GSAP timeline. Seek-safe — layout flips are tl.set at absolute
// times on untimed wrappers, entrances are fromTo, the report scroll is a single linear fromTo.
(function () {
  const R = window.REEL;
  const M = R.motion;
  const tl = gsap.timeline({ paused: true });
  const q = (s, root = document) => Array.from(root.querySelectorAll(s));

  // Layouts: split (paper on, speaker framed low) / full (paper off, speaker full frame).
  const shift = document.getElementById("faceShift");
  const panel = document.getElementById("panel");
  const caps = document.getElementById("caps");
  R.layouts.forEach((L, k) => {
    const g = R.geometry[L.layout];
    const t = k === 0 ? 0 : L.at;
    tl.set(shift, { y: g.videoY }, t);
    tl.set(panel, { opacity: g.panel }, t);
    tl.set(caps, { top: g.capY }, t);
  });

  // Panels hard-cut in: rows without their own timing appear with the panel (tiny fade so the cut isn't a flash).
  for (const ch of q(".chapter")) {
    const t0 = Number(ch.dataset.start);
    for (const row of Array.from(ch.children)) {
      if (row.hasAttribute("data-in")) continue;
      tl.fromTo(row, { opacity: 0 }, { opacity: 1, duration: M.panelIn.duration, ease: "none" }, t0);
    }
  }

  // Word-timed pops (rows or items with their own `at`) and map fills.
  for (const el of q("[data-in]")) {
    const t = Number(el.dataset.in);
    const a = el.dataset.anim || "pop";
    if (a === "pop") tl.fromTo(el, { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: M.pop.duration, ease: M.pop.ease }, t);
    else if (a === "fill") {
      const ch = el.closest(".chapter");
      const t0 = Math.max(t, ch ? Number(ch.dataset.start) : 0);
      tl.fromTo(el, { fill: "#E2DCCD" }, { fill: el.dataset.fill, duration: 0.25 }, t0);
    }
  }

  // Report CTA: pages scroll up the panel for the rest of the chapter.
  for (const rep of q(".ss-report")) {
    const pages = rep.querySelector(".ss-pages");
    const ch = rep.closest(".chapter");
    const t0 = rep.hasAttribute("data-in") ? Number(rep.dataset.in) : Number(ch.dataset.start);
    const dur = Math.max(1, Math.min(Number(rep.dataset.scrollDur), Number(ch.dataset.start) + Number(ch.dataset.duration) - t0 - 0.1));
    const travel = Math.max(0, pages.scrollHeight - rep.clientHeight);
    tl.fromTo(pages, { y: 0 }, { y: -travel, duration: dur, ease: M.scroll.ease }, t0 + 0.4);
  }

  window.__timelines["reel"] = tl;
})();
