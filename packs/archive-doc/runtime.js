// archive-doc runtime (browser): ONE paused GSAP timeline, seek-safe. Layout changes are hard cuts (the reference
// cuts on the beat); captions appear on the 10 fps step, half-exposed for one step like the documentary's words.
(function () {
  const R = window.REEL;
  const tl = gsap.timeline({ paused: true });
  const face = document.getElementById("face"), stage = document.getElementById("stage"), video = document.getElementById("aroll");
  R.layouts.forEach((l) => {
    const g = R.geometry[l.layout], f = g.face;
    if (face) tl.set(face, { left: f.x, top: f.y, width: f.w, height: f.h, opacity: f.hide ? 0 : 1 }, l.at);
    if (video) tl.set(video, { scale: g.faceScale || 1, transformOrigin: g.faceOrigin || "50% 40%" }, l.at);
    tl.set(stage, { opacity: g.stage }, l.at);
  });
  document.querySelectorAll(".cap").forEach((el) => {
    const t0 = Number(el.dataset.start);
    tl.fromTo(el, { opacity: 0.45 }, { opacity: 1, duration: 0.1, ease: "steps(1)" }, t0);
  });
  window.__timelines["reel"] = tl;
})();
