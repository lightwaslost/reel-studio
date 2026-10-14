// grid-collage runtime (browser): ONE paused GSAP timeline, seek-safe. The face photo is set (never tweened)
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
    const g = R.geometry[layoutAt(t)], f = g.face, [jx, jy, jr] = P.jit(7, t + 1e-4, 1.4, 12);
    if (face) tl.set(face, { left: f.x, top: f.y, width: f.w, height: f.h, x: jx, y: jy, rotation: (f.rot || 0) + jr / P.DEG, opacity: f.hide ? 0 : 1 }, t);
    // punch the footage in inside the print (the photo is small on the page) — around the eyes, headroom kept
    // a storyboard may override the framing for a stretch of footage (sb.face.zones: [{from?, until, scale, position}])
    // — e.g. a wide two-person shot that the punch-in would crop
    const fz = (R.faceZones || []).find((z) => t >= (z.from ?? 0) - 1e-6 && t < z.until - 1e-6);
    if (video) tl.set(video, { scale: fz?.scale ?? (g.faceScale || 1), transformOrigin: g.faceOrigin || "50% 40%", objectPosition: fz?.position || R.facePosition }, t);
    tl.set(stage, { opacity: g.stage }, t);
  }
  document.querySelectorAll(".cap").forEach((el, i) => {
    const t0 = Number(el.dataset.start), r = i % 2 ? 1.6 : -1.4;
    tl.fromTo(el, { scale: 1.22, rotation: r + 3 }, { scale: 1, rotation: r, duration: 3 / 12, ease: "steps(3)" }, t0);
  });
  window.__timelines["reel"] = tl;
})();
