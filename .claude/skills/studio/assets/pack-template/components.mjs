// __NAME__ components: storyboard row → HTML. Motion is declarative (data-in + data-anim, see runtime.js).
// Rows stack inside the stage while their chapter is on screen. Add components here; register the name
// in pack.json → components and document props in STORYBOARD.md.
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const at = (t) => (t === undefined ? "" : `data-in="${Number(t).toFixed(3)}"`);

export const components = {
  title(row) {
    return `<h2 class="c-title" id="${row.id}" ${at(row.at)} data-anim="rise">${esc(row.text)}</h2>`;
  },

  // A labelled value card; items[{label, value, at}] (1–3 per row).
  card(row) {
    const items = row.items
      .map((it) => `<div class="c-card" id="${it.id}" ${at(it.at)} data-anim="pop"><b>${esc(it.value)}</b><span>${esc(it.label || "")}</span></div>`)
      .join("");
    return `<div class="c-cards n${row.items.length}" id="${row.id}">${items}</div>`;
  },

  callout(row) {
    return `<div class="c-callout-wrap" id="${row.id}" ${at(row.at)} data-anim="pop"><div class="c-callout">${esc(row.text)}</div></div>`;
  },

  logos(row, ctx) {
    const items = row.items
      .map((it) => {
        const src = ctx.logo(it);
        const mark = src ? `<img src="${src}" alt="">` : `<span class="c-mono">${esc(it.name.slice(0, 2))}</span>`;
        return `<div class="c-logo" id="${it.id}" ${at(it.at)} data-anim="pop"><div class="c-mark">${mark}</div><b>${esc(it.name)}</b>${it.caption ? `<span>${esc(it.caption)}</span>` : ""}</div>`;
      })
      .join("");
    return `<div class="c-logos n${Math.min(3, row.items.length)}" id="${row.id}">${items}</div>`;
  },

  map(row, ctx) {
    return `<div class="c-map" id="${row.id}" ${at(row.at ?? row.countries[0].at - 0.3)} data-anim="rise">${mapSvg(row.countries, {
      width: ctx.pack.layout.stage.w,
      height: row.height || 420,
      fit: row.fit || "highlights",
      colors: { accent: ctx.pack.theme.accent, mapLand: "rgba(255,255,255,0.14)", mapStroke: "rgba(255,255,255,0.3)" },
      idPrefix: row.id,
    })}</div>`;
  },
};
