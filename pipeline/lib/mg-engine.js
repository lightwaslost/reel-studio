// MG scene engine for packs with "engine": true (spec docs/specs/2026-10-14-mg-style-packs-design.md).
// Classic script → window.MG. Scenes are lifted mg-styles drawing code; every frame is a pure function of time,
// redrawn on HyperFrames' hf-seek event.
//   MG.scene(name, { ctx: "2d" | "webgl2" | "svg", internal?: [w, h], preload?: async (MG) => state,
//                    prepare?: async (el, row, MG) => elState,      per element (load its logo / photo / map)
//                    draw(target, t, row, box, state, elState) })   t = seconds since the window start; box = {w, h, start, end}
//   <canvas class="mg" data-mg-scene="name" [data-mg-start="12.4" data-mg-end="16.1"] data-mg-row='{…}'>
//   (start/end default to the enclosing chapter clip's window)
// data-mg-* (not data-start): HyperFrames treats every [data-start] as a timed clip.
// A throwing scene paints magenta and logs "MG_ERROR …"; hyperframes check fails on console errors, so
// render.mjs refuses to render a broken scene.
(() => {
  const scenes = {};
  const preloads = [];
  let els = [];
  let ready = false;
  window.__mgErrors = [];

  const MG = {
    scenes,
    url: (f) => "assets/mg/" + f,
    steps: (t, fps) => Math.floor(t * fps + 1e-6) / fps,
    random(seed) {
      let a = seed >>> 0 || 1; // mulberry32
      return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    // Preloads run once the document has loaded (in go() below), not at registration: engine scripts sit in
    // <head> before the page's @font-face styles, so a font load started here would resolve to a fallback.
    scene(name, def) {
      scenes[name] = { ...def, state: null };
    },
  };
  window.MG = MG;

  function fail(el, err) {
    const name = el.dataset.mgScene;
    const msg = String((err && err.message) || err);
    window.__mgErrors.push({ scene: name, message: msg });
    console.error(`MG_ERROR ${name}: ${msg}`);
    if (el._mg && el._mg.kind === "2d") {
      const c = el._mg.target;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = "#ff00ff";
      c.fillRect(0, 0, el.width, el.height);
    } else if (el._mg && el._mg.kind === "webgl2") {
      const gl = el._mg.target;
      gl.clearColor(1, 0, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  function setup(el) {
    const s = scenes[el.dataset.mgScene];
    const kind = (s && s.ctx) || "2d";
    // offsetWidth/Height ignore GSAP transforms on the panel; inactive clips are visibility-hidden, so still laid out.
    const box = { w: el.offsetWidth, h: el.offsetHeight, internal: (s && s.internal) || null };
    if (kind !== "svg") {
      const dpr = window.devicePixelRatio || 1;
      // 2d + internal: the canvas itself is low-res and CSS upscales it crisply. webgl2 + internal: the canvas stays
      // at full resolution and `internal` is the scene's source-framebuffer size (a CRT shader upscales it).
      const low = s && s.internal && kind === "2d";
      el.width = low ? s.internal[0] : Math.round(box.w * dpr);
      el.height = low ? s.internal[1] : Math.round(box.h * dpr);
      if (low) el.style.imageRendering = "pixelated";
    }
    const target = kind === "svg" ? el : el.getContext(kind, kind === "webgl2" ? { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: true } : undefined);
    // No data-mg-start/end → the enclosing timed chapter's window (so a scene can open before its row's `at`).
    const ch = el.closest("[data-start][data-duration]");
    const cs = ch ? +ch.dataset.start : 0, ce = ch ? cs + +ch.dataset.duration : Infinity;
    const start = el.dataset.mgStart !== undefined ? +el.dataset.mgStart : cs;
    const end = el.dataset.mgEnd !== undefined ? +el.dataset.mgEnd : ce;
    box.start = start;
    box.end = end;
    el._mg = { kind, target, box, row: JSON.parse(el.dataset.mgRow || "{}"), start, end };
    if (!s) fail(el, new Error("unknown scene"));
  }

  function drawAll(time) {
    for (const el of els) {
      const m = el._mg;
      const s = scenes[el.dataset.mgScene];
      if (!m || !s) continue;
      const on = time >= m.start && time < m.end;
      el.style.visibility = on ? "" : "hidden";
      if (!on) continue;
      try {
        s.draw(m.target, time - m.start, m.row, m.box, s.state, m.state);
      } catch (e) {
        fail(el, e);
      }
    }
  }

  window.__hf = window.__hf || {};
  window.__hf.buildReady = window.__hf.buildReady || {};
  const readyP = (window.__hf.buildReady.mg = new Promise((resolve) => {
    const go = () => {
      for (const [name, sc] of Object.entries(scenes)) if (sc.preload) preloads.push(Promise.resolve(sc.preload(MG)).then((v) => (sc.state = v)));
      return Promise.all([...preloads, document.fonts.ready]).then(
        () => {
          els = [...document.querySelectorAll(".mg[data-mg-scene]")];
          els.forEach(setup);
          // per-element assets (logos, photos, maps) before the first frame
          return Promise.all(els.map((el) => {
            const s = scenes[el.dataset.mgScene];
            if (!s || !s.prepare || !el._mg) return null;
            return Promise.resolve(s.prepare(el, el._mg.row, MG)).then((v) => (el._mg.state = v), (e) => fail(el, e));
          })).then(() => {
            ready = true;
            drawAll(window.__mgTime || 0);
            resolve(true);
          });
        },
        (e) => {
          console.error(`MG_ERROR preload: ${(e && e.message) || e}`);
          resolve(true);
        },
      );
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go);
    else go();
  }));
  window.addEventListener("hf-seek", (e) => {
    window.__mgTime = e.detail.time;
    if (ready) drawAll(e.detail.time);
    else if (e.detail.waitUntil) e.detail.waitUntil(readyP.then(() => drawAll(e.detail.time)));
  });
})();
