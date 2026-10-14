// editorial-broll components: storyboard row → static HTML. Motion is declarative (data-in / data-anim /
// data-kb) and played by runtime.js. Every chapter is a full-frame layer; a chapter's `layout` decides
// what shows through it (face / split / cover / paper — see pack.json → layout.layouts).
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const at = (t) => (t === undefined ? "" : `data-in="${Number(t).toFixed(3)}"`);

// Red tag boxes (serif, white on red) that stack under a headline as their words are spoken.
function tagStack(tags = [], cls = "") {
  if (!tags.length) return "";
  return `<div class="eb-tags ${cls}">${tags
    .map((t) => `<span class="eb-tag" id="${t.id}" ${at(t.at)} data-anim="pop">${esc(t.text)}</span>`)
    .join("")}</div>`;
}

function picture(src, kb = "in", cls = "") {
  return src
    ? `<div class="eb-pic ${cls}" data-layout-allow-overflow><img src="${src}" alt="" data-kb="${kb}"></div>`
    : `<div class="eb-pic eb-missing ${cls}"></div>`;
}

export const components = {
  // B-roll. Named `image` so pipeline/assets.mjs resolves its `query` (stock) / `file` / `prompt` source.
  // variant "broll" (default): full-frame footage layer; variant "split": top panel over the low-framed speaker.
  image(row, ctx) {
    return row.variant === "split" ? components.splitTop(row, ctx) : components.broll(row, ctx);
  },

  // Full-frame B-roll. fit "frame" (default): sharp landscape image centred over a blurred fill of itself —
  // stock stills are landscape and would go soft if cropped to 9:16. fit "cover": edge-to-edge (tall sources).
  broll(row, ctx) {
    const src = ctx.asset(row.asset);
    const fit = row.fit || "frame";
    const kb = row.kb || "in";
    // Optional `hat` (a colour): a flat badge above the headline, for colour-coded series like "red hat".
    const hat = row.hat
      ? `<span class="eb-hat" id="${row.id}-hat" style="--hat:${esc(row.hat)}" ${at(row.titleAt ?? row.at)} data-anim="pop"><svg viewBox="0 0 120 64" aria-hidden="true"><path d="M18 50 C18 18 38 6 60 6 C86 6 102 22 102 50 Z"/><path d="M4 52 C30 44 90 44 116 52 C116 58 4 58 4 52 Z"/></svg></span>`
      : "";
    const title = row.title
      ? `${hat}<h2 class="eb-headline" id="${row.id}-title" ${at(row.titleAt ?? row.at)} data-anim="rise">${esc(row.title)}</h2>`
      : hat;
    const body =
      fit === "cover"
        ? picture(src, kb, "eb-cover")
        : `${src ? `<div class="eb-blurfill"><img src="${src}" alt=""></div>` : ""}<div class="eb-frame" style="aspect-ratio:${(row.aspect || "16/9").replace(":", "/")}">${picture(src, kb)}</div>`;
    return `<section class="eb-broll fit-${fit}" id="${row.id}">${body}<div class="eb-shade"></div><div class="eb-over">${title}${tagStack(row.tags)}</div>${
      row.credit ? `<span class="eb-credit">${esc(row.credit)}</span>` : ""
    }</section>`;
  },

  // Hook / product beat: B-roll panel on top, speaker framed low (layout "split"). Heavy wide caps title.
  splitTop(row, ctx) {
    const src = ctx.asset(row.asset);
    const lines = (row.lines || [{ text: row.title, at: row.at }])
      .map((l, k) => `<span class="eb-caps-line" id="${row.id}-l${k}" ${at(l.at)} data-anim="rise">${esc(l.text)}</span>`)
      .join("");
    return `<section class="eb-split" id="${row.id}">${picture(src, row.kb || "in", "eb-split-pic")}<div class="eb-split-shade"></div>
      <div class="eb-caps">${lines}</div>${tagStack(row.tags, "eb-tags-split")}</section>`;
  },

  // Stand-alone red tag stack (over the face it sits high, beside the head, never on it).
  tags(row) {
    return `<div class="eb-tagrow" id="${row.id}">${tagStack(row.items)}</div>`;
  },

  // Paper: condensed title with a rule and spaced small-caps subtitle (the ASD-STE100 card).
  paperTitle(row) {
    return `<header class="eb-ptitle" id="${row.id}" ${at(row.at)} data-anim="rise">
      <h2>${esc(row.text)}</h2>${row.sub ? `<div class="eb-psub">${esc(row.sub)}</div>` : ""}</header>`;
  },

  // Paper: a sentence where phrases get yellow highlighter as they're said.
  highlight(row) {
    let html = esc(row.text);
    (row.marks || []).forEach((m, k) => {
      const p = esc(m.phrase);
      const i = html.indexOf(p);
      if (i < 0) return;
      html = `${html.slice(0, i)}<span class="eb-mark" id="${row.id}-m${k}" ${at(m.at)} data-anim="mark">${p}</span>${html.slice(i + p.length)}`;
    });
    return `<div class="eb-card eb-quote" id="${row.id}" ${at(row.at)} data-anim="rise">
      ${row.label ? `<div class="eb-card-label">${esc(row.label)}</div>` : ""}<p>${html}</p></div>`;
  },

  // Paper: browser-window card with a checklist; items tick (done) or get struck (no) on their word.
  checklist(row) {
    const items = row.items
      .map(
        (it) => `<li class="eb-check ${it.state === "no" ? "is-no" : "is-yes"}" id="${it.id}">
          <span class="eb-box"><i class="eb-tick" ${at(it.at)} data-anim="pop">${it.state === "no" ? "✕" : "✓"}</i></span>
          <span class="eb-check-text">${esc(it.text)}${it.state === "no" ? `<i class="eb-strike-line" ${at(it.at)} data-anim="grow"></i>` : ""}</span></li>`,
      )
      .join("");
    return `<div class="eb-window" id="${row.id}" ${at(row.at)} data-anim="rise">
      <div class="eb-bar"><i></i><i></i><i></i><span></span></div>
      <div class="eb-win-body">${row.title ? `<h3>${esc(row.title)}</h3>` : ""}<ul>${items}</ul></div></div>`;
  },

  // Paper: company cards — logo, name, one-line caption. Up to 3 per row.
  logos(row, ctx) {
    const cols = row.columns || Math.min(3, row.items.length);
    const items = row.items
      .map((it) => {
        const logo = ctx.logo(it);
        const mark = logo
          ? `<img src="${logo}" alt="">`
          : `<span class="eb-mono">${esc(it.name.split(/[\s-]+/).map((w) => w[0]).join("").slice(0, 3))}</span>`;
        return `<div class="eb-logo" id="${it.id}" ${at(it.at)} data-anim="pop"><div class="eb-logo-mark">${mark}</div>
          <div class="eb-logo-name">${esc(it.name)}</div>${it.caption ? `<div class="eb-logo-cap">${esc(it.caption)}</div>` : ""}</div>`;
      })
      .join("");
    return `<div class="eb-logos cols${cols}" id="${row.id}">${items}</div>`;
  },

  // Paper: map with countries filling yellow on their word.
  map(row, ctx) {
    const T = ctx.pack.theme;
    return `<div class="eb-map" id="${row.id}" ${at(row.at ?? row.countries[0].at - 0.25)} data-anim="rise">${mapSvg(row.countries, {
      width: 940,
      height: row.height || 520,
      fit: row.fit || "highlights",
      colors: { accent: T.yellow, mapLand: T.mapLand, mapStroke: T.mapStroke },
      idPrefix: row.id,
    })}</div>`;
  },

  // Paper: a chain of nodes linked by a rule; `break` action turns one node red and greys the links.
  chain(row) {
    const n = row.items.length;
    const items = row.items
      .map(
        (it, k) => `<div class="eb-node" id="${it.id}" ${at(it.at)} data-anim="pop"><span class="eb-node-dot">${String(k + 1).padStart(2, "0")}</span>
          <span class="eb-node-label">${esc(it.label)}</span></div>${k < n - 1 ? `<i class="eb-link" ${at(row.items[k + 1].at)} data-anim="grow"></i>` : ""}`,
      )
      .join("");
    return `<div class="eb-chain n${n}" id="${row.id}">${items}</div>`;
  },

  // A slanted red stamp for the punchline.
  stamp(row) {
    return `<div class="eb-stamp-wrap" id="${row.id}" ${at(row.at)} data-anim="stamp"><div class="eb-stamp">${esc(row.text)}</div></div>`;
  },

  // Comment CTA: keyword types in, highlighted. Sits low (y≈1500+) under the caption pill on face shots.
  cta(row) {
    return `<div class="eb-cta pos-${row.position || "low"}" id="${row.id}" ${at(row.at)} data-anim="rise">
      <div class="eb-cta-top"><span class="eb-cta-avatar"></span><span>Add a comment…</span></div>
      <div class="eb-cta-line">Comment <span class="eb-cta-kw" ${at(row.typeAt ?? row.at + 0.35)} data-anim="type" data-chars="${esc(row.keyword).length}">${esc(row.keyword)}</span><i class="eb-caret"></i></div>
      ${row.sub ? `<div class="eb-cta-sub">${esc(row.sub)}</div>` : ""}</div>`;
  },
};
