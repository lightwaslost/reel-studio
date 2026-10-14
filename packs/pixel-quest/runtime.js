// pixel-quest runtime (browser): ONE paused GSAP timeline, seek-safe. Layout switches are hard cuts (pixel
// games don't tween windows); captions type out like an RPG text box. The MG panels are drawn by the engine
// (assets/mg/*.js) on hf-seek, not by this timeline.
(function () {
  const R = window.REEL;
  const tl = gsap.timeline({ paused: true });
  const q = (s) => Array.from(document.querySelectorAll(s));
  const face = document.getElementById("face");
  const stage = document.getElementById("stage");
  const box = (g) => ({ left: g.face.x, top: g.face.y, width: g.face.w, height: g.face.h });

  const video = document.getElementById("aroll");
  R.layouts.forEach((l) => {
    const g = R.geometry[l.layout];
    if (face) tl.set(face, box(g), l.at);
    // punch the footage in per layout (split crops tighter so the face reads at 1044 × 672)
    if (video) tl.set(video, { scale: g.faceScale || 1, transformOrigin: g.faceOrigin || "50% 30%" }, l.at);
    tl.set(stage, { opacity: g.stage }, l.at);
  });

  // Typewriter at 40 chars/s from each caption's start (absolute time, seek-safe onUpdate).
  for (const el of q(".cap")) {
    const text = el.textContent;
    const t0 = Number(el.dataset.start);
    const o = { n: 0 };
    tl.set(el, { textContent: "" }, 0);
    // starts with one character typed, so an empty box never shows
    tl.fromTo(o, { n: 1 }, { n: text.length, duration: Math.max(0.2, text.length / 40), ease: "none", onUpdate: () => (el.textContent = text.slice(0, Math.round(o.n))) }, t0);
  }

  window.__timelines["reel"] = tl;
})();
