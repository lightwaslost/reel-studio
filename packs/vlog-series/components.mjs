// vlog-series components: storyboard row → HTML. Every component positions itself on the full 1080 × 1920
// canvas (the stage is the whole frame); layouts only move the face. Motion is declarative (data-in +
// data-anim, see runtime.js). The series settings (name lines, day, mascot) arrive on ctx.series from
// compose.mjs, merged from pack.json → series, storyboard `series` and the row itself.

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const at = (t) => (t === undefined ? "" : `data-in="${Number(t).toFixed(3)}"`);
const out = (t) => (t === undefined ? "" : `data-out="${Number(t).toFixed(3)}"`);

// Neutral mascot placeholder: a grainy greyscale doodle face. Swap in the creator's own image with
// storyboard `series.mascot` (a file in the project) — never a real person fetched from the web.
export function mascotPlaceholder(id) {
  return `<svg class="mascot-ph" viewBox="0 0 640 350" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><radialGradient id="${id}-g" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#d9d9d6"/><stop offset="1" stop-color="#6d6d6a"/></radialGradient>
<filter id="${id}-n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter></defs>
<rect width="640" height="350" fill="url(#${id}-g)"/>
<g fill="none" stroke="#1d1d1b" stroke-width="9" stroke-linecap="round">
<ellipse cx="320" cy="190" rx="118" ry="132" fill="#bcbcb8"/>
<path d="M248 132 q24 -18 48 -4"/><path d="M346 118 q26 -10 48 10"/>
<path d="M276 248 h88"/>
</g>
<g fill="#1d1d1b"><circle cx="272" cy="168" r="11"/><circle cx="368" cy="168" r="11"/></g>
<rect width="640" height="350" filter="url(#${id}-n)" opacity="0.2"/>
</svg>`;
}

const mascot = (ctx, id) => (ctx.series?.mascotSrc ? `<img src="${ctx.series.mascotSrc}" alt="">` : mascotPlaceholder(id));

export const components = {
  // Opening series card, top-left: stacked serif name (one line in yellow), day counter, mascot inset.
  // Cuts in and out hard like the references. {at, until?, lines?, accentLine?, day?}
  series(row, ctx) {
    const s = { ...ctx.series, ...row };
    const lines = (s.lines || []).map((l, k) => `<span class="${k === s.accentLine ? "acc" : ""}">${esc(l)}</span>`).join("");
    const until = row.until ?? (row.at ?? 0) + 3.2;
    return `<div class="c-series" id="${row.id}" ${at(row.at)} ${out(until)} data-anim="cut">
<div class="name">${lines}</div>
<div class="side"><div class="inset">${mascot(ctx, row.id)}</div>${s.day ? `<div class="day">${esc(s.day)}</div>` : ""}</div>
</div>`;
  },

  // Full-frame B-roll still with a slow push and a handheld wobble (broll layout). {query|file|prompt, kb, at?, fit?}
  // fit: "contain" for small or very wide stills — the image sits full-width over a blurred fill of itself
  // instead of being blown up past its resolution.
  image(row, ctx) {
    const src = row.asset ? ctx.asset(row.asset) : null;
    const fill = src && row.fit === "contain" ? `<img class="fill" src="${src}" alt="">` : "";
    const img = src ? `<img class="main" src="${src}" alt="">` : "";
    return `<div class="c-img${row.fit === "contain" ? " contain" : ""}" id="${row.id}" ${at(row.at)} data-anim="cut" data-kb="${row.kb || "in"}">${fill}<div class="kb" data-layout-allow-overflow>${img}</div><div class="grade"></div></div>`;
  },

  // Tracker-style stat overlay: small label over a big value, stacked and centred, a hand-drawn route
  // line below with a small serif label. Values only from what the speaker said.
  // {items[{label, value, at}], route?: true, routeLabel?, routeAt?, footer?, top?}
  stat(row) {
    const items = row.items
      .map((it) => `<div class="st" id="${it.id}" ${at(it.at)} data-anim="cut"><span>${esc(it.label)}</span><b>${esc(it.value)}</b></div>`)
      .join("");
    const rAt = row.routeAt ?? row.items.at(-1).at;
    const route =
      row.route === false
        ? ""
        : `<div class="route" ${at(rAt)} data-anim="cut"><svg viewBox="0 0 560 220"><path data-draw="${Number(rAt).toFixed(3)}" pathLength="1" d="M18 112 C80 96 128 128 196 118 C262 108 292 70 300 40 C306 14 356 22 372 44 C388 66 420 60 452 36 C496 6 548 26 534 92 C522 150 470 170 404 176 C330 182 262 196 200 204 C150 210 120 214 96 208"/></svg>${
            row.routeLabel ? `<div class="rl">${esc(row.routeLabel)}</div>` : ""
          }</div>`;
    const footer = row.footer ? `<div class="foot" ${at(rAt)} data-anim="cut">${esc(row.footer)}</div>` : "";
    return `<div class="c-stat" id="${row.id}" style="top:${row.top ?? 250}px">${items}${route}${footer}</div>`;
  },

  // Small yellow name tags stacked at one spot. {items[{text, at}], pos: top|mid|low, align: left|center|right, size: big?}
  tag(row) {
    const items = row.items.map((it) => `<div class="tg" id="${it.id}" ${at(it.at)} data-anim="pop">${esc(it.text)}</div>`).join("");
    return `<div class="c-tag pos-${row.pos || "top"} al-${row.align || "left"}${row.size === "big" ? " big" : ""}" id="${row.id}">${items}</div>`;
  },

  // Reaction gag (meme layout): the mascot in a box at the top over a tight close-up of the speaker. {at, file?}
  meme(row, ctx) {
    return `<div class="c-meme" id="${row.id}" ${at(row.at)} data-anim="cut"><div class="box">${mascot(ctx, row.id)}</div></div>`;
  },
};
