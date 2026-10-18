// collage-camera runtime (browser) — forked from grid-collage's: ONE paused GSAP timeline, seek-safe. The face photo is set (never tweened)
// on the 12 fps grid with the same seeded hand-placement jitter the engine uses for its tape (GCC.jit id 7), and
// hard-cuts between layouts. Captions are label strips slapped on in 3 steps (12 fps).
(function () {
  const R = window.REEL, P = window.GCC;
  const tl = gsap.timeline({ paused: true });
  const face = document.getElementById("face");
  const stage = document.getElementById("stage");
  const video = document.getElementById("aroll");
  const layoutAt = (t) => { let cur = R.layouts[0].layout; for (const l of R.layouts) if (l.at <= t + 1e-6) cur = l.layout; return cur; };
  const D = R.duration;
  const times = new Set();
  for (let k = 0; k <= Math.ceil(D * 12); k++) times.add(+(k / 12).toFixed(4));
  for (const l of R.layouts) times.add(+l.at.toFixed(4));
  for (const t of [...times].sort((a, b) => a - b)) {
    const g = R.geometry[layoutAt(t)];
    // collage-camera: the face print is placed by the engine every drawing (10-scenes.js placeFace): on screen or on the table
    // split / desk: the table is masked above the face print, so a camera move never drags pieces across it
    tl.set(stage, { opacity: g.stage, clipPath: g.stageClip ? `inset(0px 0px ${1920 - g.stageClip}px 0px)` : "inset(0px 0px 0px 0px)" }, t);
  }
  document.querySelectorAll(".cap").forEach((el, i) => {
    const t0 = Number(el.dataset.start), r = i % 2 ? 1.6 : -1.4;
    tl.fromTo(el, { scale: 1.22, rotation: r + 3 }, { scale: 1, rotation: r, duration: 3 / 12, ease: "steps(3)" }, t0);
  });
  window.__timelines["reel"] = tl;
})();
