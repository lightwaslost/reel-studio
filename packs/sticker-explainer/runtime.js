// sticker-explainer runtime (browser): ONE paused GSAP timeline, seek-safe. Layout switches ease the face sticker
// between boxes (the film's long camera eases); captions pop in as stickers. The board panels are drawn by the
// engine (assets/mg/*.js) on hf-seek, not by this timeline.
(function () {
  const R = window.REEL;
  const tl = gsap.timeline({ paused: true });
  const q = (s) => Array.from(document.querySelectorAll(s));
  const face = document.getElementById("face");
  const stage = document.getElementById("stage");
  const box = (g) => ({ left: g.face.x, top: g.face.y, width: g.face.w, height: g.face.h, borderRadius: g.face.radius ?? 36 });
  const video = document.getElementById("aroll");

  R.layouts.forEach((l, k) => {
    const g = R.geometry[l.layout];
    if (face) k === 0 ? tl.set(face, box(g), 0) : tl.to(face, { ...box(g), duration: 0.45, ease: "expo.inOut" }, l.at - 0.1);
    if (video) tl.set(video, { scale: g.faceScale || 1, transformOrigin: g.faceOrigin || "50% 38%" }, l.at);
    tl.set(stage, { opacity: g.stage }, l.at);
  });

  // Captions: each chunk slaps in like a sticker (scale 1.12 → 1, 0.2 s, back.out).
  for (const el of q(".cap")) tl.fromTo(el, { scale: 1.12, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, ease: "back.out(2)" }, Number(el.dataset.start));

  window.__timelines["reel"] = tl;
})();
