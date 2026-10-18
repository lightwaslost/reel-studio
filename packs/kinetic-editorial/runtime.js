// kinetic-editorial runtime (browser). compose.mjs planned every move as keyframe tracks; render(t) evaluates them
// for the seeked time and writes styles. It runs on HyperFrames' hf-seek event (like the MG engine) and from the
// registered GSAP timeline, so it is a pure function of t: no clock, no Math.random, no state between frames.
(function () {
  const R = window.REEL;
  const $ = (id) => document.getElementById(id);
  const EASE = {
    l: (k) => k,
    o: (k) => 1 - Math.pow(1 - k, 4),
    i: (k) => k * k,
    io: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    s: (k) => 0.5 - 0.5 * Math.cos(Math.PI * k),
    b: (k) => { const c = 1.9, x = k - 1; return 1 + (c + 1) * x * x * x + c * x * x; },
    e: (k) => (k >= 1 ? 1 : 1 - Math.exp(-7 * k) * Math.cos(11 * k)),
  };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };

  // value of one track at t: hold before the first key; the later key's ease shapes each span; "h" = step
  function val(keys, t, dflt) {
    if (!keys || !keys.length) return dflt;
    if (t < keys[0][0]) return keys[0][1];
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1][0] <= t) i++;
    const a = keys[i], b = keys[i + 1];
    if (!b || b[2] === "h") return a[1];
    const k = (t - a[0]) / (b[0] - a[0] || 1e-6);
    const f = EASE[b[2]] || EASE.o;
    return a[1] + (b[1] - a[1]) * f(Math.min(1, Math.max(0, k)));
  }

  const TF = new Set(["x", "y", "s", "sx", "sy", "r", "rx", "ry", "o", "b", "g", "L", "T", "W", "H"]);
  const items = R.els.map((e) => ({ el: $(e.id), k: e.k, id: e.id, seed: [...e.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 3) })).filter((x) => x.el);

  function apply(it, t, extra) {
    const k = it.k, el = it.el;
    const o = val(k.o, t, 1);
    if (o <= 0.001) { el.style.visibility = "hidden"; el.style.opacity = "0"; return; }
    el.style.visibility = "";
    el.style.opacity = o >= 0.999 ? "" : o.toFixed(3);
    let x = val(k.x, t, 0), y = val(k.y, t, 0);
    const s = val(k.s, t, 1), sx = val(k.sx, t, 1) * s, sy = val(k.sy, t, 1) * s;
    const r = val(k.r, t, 0), rx = val(k.rx, t, 0), ry = val(k.ry, t, 0);
    const g = val(k.g, t, 0);
    let filt = "";
    const b = val(k.b, t, 0);
    if (b > 0.05) filt += `blur(${b.toFixed(1)}px) `;
    if (g > 0.01) {
      // glitch: per-frame jitter, RGB split, and a sliced band (seeded by the 24 fps frame index)
      const f = Math.floor(t * 24), h1 = hash(it.seed + f), h2 = hash(it.seed * 3 + f);
      x += (h1 - 0.5) * 46 * g;
      y += (h2 - 0.5) * 10 * g;
      const dx = (4 + 14 * g) * (h2 > 0.5 ? 1 : -1);
      if (el.classList.contains("w") || el.classList.contains("kw-block")) el.style.textShadow = `${dx}px 0 rgba(255,30,70,.9), ${-dx}px 0 rgba(20,230,255,.85)`;
      else filt += `saturate(${(1 + 2 * g).toFixed(2)}) hue-rotate(${(dx * 2).toFixed(0)}deg) `;
      const top = Math.floor(h1 * 70), hgt = 8 + Math.floor(h2 * 22);
      // slice only text: on images a clip would cut their glow / drop shadow into a visible rectangle
      if (el.classList.contains("w") || el.classList.contains("kw-block")) el.style.clipPath = h1 > 0.35 ? `polygon(0 0,100% 0,100% ${top}%,${(h2 * 8 * g).toFixed(1)}% ${top}%,${(h2 * 8 * g).toFixed(1)}% ${top + hgt}%,100% ${top + hgt}%,100% 100%,0 100%)` : "";
    } else if (it.glitched === true) {
      el.style.textShadow = ""; el.style.clipPath = ""; it.glitched = false;
    }
    if (g > 0.01) it.glitched = true;
    el.style.filter = filt;
    if (k.L) { el.style.left = val(k.L, t) + "px"; el.style.top = val(k.T, t) + "px"; el.style.width = val(k.W, t) + "px"; el.style.height = val(k.H, t) + "px"; }
    const persp = rx || ry ? "perspective(1400px) " : "";
    el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) ${persp}${rx ? `rotateX(${rx.toFixed(2)}deg) ` : ""}${ry ? `rotateY(${ry.toFixed(2)}deg) ` : ""}rotate(${r.toFixed(2)}deg) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
    for (const p in k) if (!TF.has(p)) el.style.setProperty(p.startsWith("--") ? p : `--${p}`, val(k[p], t, 0).toFixed(4));
    void extra;
  }

  // camera: slow push + drift per chapter (log-space zoom), hand-held float, decaying shakes on hits
  function camAt(t) {
    let c = R.cam[0];
    for (const x of R.cam) if (x.start <= t + 1e-6) c = x;
    const u = Math.min(1, Math.max(0, (t - c.start) / Math.max(0.3, c.end - c.start)));
    const e = u < 0.15 ? (u * u) / 0.3 : u - 0.075; // ease in, then constant speed (never parks)
    const z = Math.exp(Math.log(c.zoom[0]) + (Math.log(c.zoom[1]) - Math.log(c.zoom[0])) * (e / 0.925));
    let x = c.dx * (e / 0.925 - 0.5), y = c.dy * (e / 0.925 - 0.5), rot = 0;
    if (!c.still) {
      x += R.float * Math.sin(t * 0.9 + 1.3); y += R.float * Math.sin(t * 0.7 + 0.4); rot += 0.12 * Math.sin(t * 0.5);
    }
    for (const h of R.hits) {
      if (t < h.at || t > h.at + 0.6) continue;
      const tau = t - h.at, a = Math.exp(-8 * tau) * h.amp;
      x += a * Math.sin(2 * Math.PI * 21 * tau + h.at); y += a * Math.sin(2 * Math.PI * 17 * tau + 1.7 * h.at); rot += (a / 30) * Math.sin(2 * Math.PI * 13 * tau);
    }
    return { z, x, y, rot };
  }
  const layers = [["L-back", R.layers.back], ["L-cut", R.layers.cut], ["L-mid", R.layers.mid], ["L-front", R.layers.front]].map(([id, d]) => [$(id), d]);

  // backgrounds: colour fields with a wipe / iris / cut / flash between them
  const bgA = $("bgA"), bgB = $("bgB"), rays = $("rays"), flash = $("flash"), grain = $("grain");
  function bgAt(t) {
    let i = 0;
    for (let j = 0; j < R.bgs.length; j++) if (R.bgs[j].at <= t + 1e-6) i = j;
    const cur = R.bgs[i], prev = R.bgs[i - 1] || cur;
    const k = Math.min(1, Math.max(0, (t - cur.at) / 0.34)), e = 1 - Math.pow(1 - k, 3);
    bgA.className = "bg " + prev.bg;
    bgB.className = "bg " + cur.bg;
    if (cur.in === "wipe") bgB.style.clipPath = `inset(${(100 - 100 * e).toFixed(2)}% 0 0 0)`;
    else if (cur.in === "iris") bgB.style.clipPath = `circle(${(e * 160).toFixed(2)}% at ${cur.ox}px ${cur.oy}px)`;
    else if (cur.in === "wipeL") bgB.style.clipPath = `inset(0 ${(100 - 100 * e).toFixed(2)}% 0 0)`;
    else bgB.style.clipPath = "";
    const burst = /burst/.test(cur.bg), wasBurst = /burst/.test(prev.bg);
    const ro = burst ? (wasBurst ? 1 : e) : wasBurst ? 1 - e : 0;
    rays.style.opacity = ro.toFixed(3);
    rays.style.transform = `translate(-50%,-50%) rotate(${(t * 9).toFixed(2)}deg) scale(${(1 + 0.04 * Math.sin(t * 1.3)).toFixed(4)})`;
    rays.setAttribute("class", burst ? cur.bg : prev.bg);
  }

  const face = $("face"), aroll = $("aroll"), cut = $("cut"), phone = $("phoneFrame");
  const capWords = R.capWords.map(([id, at]) => [$(id), at]).filter((x) => x[0]);

  function render(t) {
    const c = camAt(t);
    const [ox, oy] = R.origin;
    for (const [el, d] of layers) {
      if (!el) continue;
      const f = 1 / (1 + d);
      const z = Math.pow(c.z, f);
      el.style.transformOrigin = `${ox}px ${oy}px`;
      el.style.transform = `translate(${(c.x * f).toFixed(2)}px,${(c.y * f).toFixed(2)}px) rotate(${(c.rot * f).toFixed(3)}deg) scale(${z.toFixed(5)})`;
    }
    bgAt(t);
    for (const it of items) apply(it, t);

    // face: rect + crop of the 1920×1080 a-roll (k = scale, (fx, fy) = where the eyes land inside the box)
    const F = R.face, fo = val(F.o, t, 0);
    face.style.visibility = fo > 0.001 ? "" : "hidden";
    if (fo <= 0.001) face.style.opacity = "0";
    if (fo > 0.001) {
      const Lx = val(F.L, t), Ty = val(F.T, t), W = val(F.W, t), H = val(F.H, t);
      face.style.left = Lx + "px"; face.style.top = Ty + "px"; face.style.width = W + "px"; face.style.height = H + "px";
      face.style.borderRadius = Math.max(0, val(F.rad, t, 0)) + "px";
      const s = val(F.s, t, 1), ry = val(F.ry, t, 0), x = val(F.x, t, 0);
      face.style.transform = `translate(${x}px,0) ${ry ? `perspective(1400px) rotateY(${ry}deg) ` : ""}scale(${s})`;
      face.style.opacity = fo >= 0.999 ? "" : fo;
      const k = val(F.k, t, 1), fx = val(F.fx, t, 0), fy = val(F.fy, t, 0);
      aroll.style.transform = `translate(${(fx - R.src.fx * k).toFixed(2)}px,${(fy - R.src.fy * k).toFixed(2)}px) scale(${k.toFixed(4)})`;
      face.classList.toggle("round", W < 400 && Math.abs(W - H) < 4);
    }
    const co = val(R.cut.o, t, 0);
    cut.style.visibility = co > 0.001 ? "" : "hidden";
    if (co <= 0.001) cut.style.opacity = "0";
    if (co > 0.001) {
      cut.style.opacity = co;
      cut.style.transform = `translate(${val(R.cut.x, t, 0)}px,${val(R.cut.y, t, 0)}px) scale(${val(R.cut.s, t, 1)})`;
    }
    const po = val(R.phone.o, t, 0);
    phone.style.visibility = po > 0.001 ? "" : "hidden";
    if (po > 0.001) phone.style.transform = `scale(${val(R.phone.s, t, 1)})`; // same centre and scale keys as the screen

    // flash: a white hit that decays in ~5 frames
    let fl = 0;
    for (const f of R.flashes) if (t >= f.at && t < f.at + 0.25) fl = Math.max(fl, f.peak * Math.exp(-14 * (t - f.at)));
    flash.style.opacity = fl.toFixed(3);
    // grain: seeded offset per 24 fps frame
    const fr = Math.floor(t * 24);
    grain.style.backgroundPosition = `${Math.floor(hash(fr) * 256)}px ${Math.floor(hash(fr + 99) * 256)}px`;
    // captions: each word lights up on its onset
    for (const [el, at] of capWords) {
      const u = t - at;
      if (u < 0) { el.style.opacity = "0.0"; el.style.transform = "translateY(14px)"; }
      else if (u < 0.14) { const e = 1 - Math.pow(1 - u / 0.14, 3); el.style.opacity = e.toFixed(3); el.style.transform = `translateY(${(14 * (1 - e)).toFixed(2)}px)`; }
      else { el.style.opacity = ""; el.style.transform = ""; }
    }
  }

  window.__kinRender = render;
  window.addEventListener("hf-seek", (e) => render(e.detail.time));
  const proxy = { t: 0 };
  const tl = gsap.timeline({ paused: true });
  tl.to(proxy, { t: R.duration, duration: R.duration, ease: "none", onUpdate: () => render(proxy.t) }, 0);
  window.__timelines = window.__timelines || {};
  window.__timelines["reel"] = tl;
  render(0);
})();
