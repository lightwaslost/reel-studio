// split-broll components: storyboard row → HTML. Every component draws inside the chapter's panel
// (top 1110 px in split/list, 1600 px in full, whole frame in face); the panel height comes from the
// chapter's layout class (L-split, L-list, L-full, L-face → --panelH, see styles.css).
// Motion is declarative (data-in + data-anim, see runtime.js).
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const at = (t) => (t === undefined ? "" : `data-in="${Number(t).toFixed(3)}"`);
// *word* → accent-coloured word (used in serif lines)
const rich = (s = "") => esc(s).replace(/\*([^*]+)\*/g, '<b class="acc">$1</b>');
const pad2 = (n) => String(n).padStart(2, "0");

export const components = {
  // B-roll still with slow Ken Burns; later images in a chapter cut over earlier ones.
  // {query|file|prompt, at?, kb: in|out|left|right, label?, labelAt?}
  image(row, ctx) {
    const src = row.asset ? ctx.asset(row.asset) : null;
    const img = src ? `<img src="${src}" alt="">` : "";
    const label = row.label ? `<div class="c-pill c-img-pill" id="${row.id}-pill" ${at(row.labelAt ?? row.at)} data-anim="pop">${esc(row.label)}</div>` : "";
    return `<div class="c-img" id="${row.id}" ${at(row.at)} data-anim="swap" data-kb="${row.kb || "in"}"><div class="kb" data-layout-allow-overflow>${img}</div></div>${label}`;
  },

  // One logo → hero tile; 2–6 → grid of tiles. {items[{name, at, wikidata?, domain?}], bg: light|dark, tags[{text, at}]}
  logos(row, ctx) {
    const n = row.items.length;
    const tile = (it, hero) => {
      const src = ctx.logo(it);
      const mark = src ? `<img src="${src}" alt="">` : `<span class="c-mono">${esc(it.name.slice(0, 2))}</span>`;
      return `<div class="c-lg${hero ? " hero" : ""}" id="${it.id}" ${at(it.at)} data-anim="pop"><div class="c-mark">${mark}</div>${hero ? "" : `<b>${esc(it.name)}</b>`}</div>${
        hero && it.label !== false ? `<div class="c-pill c-hero-pill" id="${it.id}-pill" ${at((it.at ?? row.at ?? 0) + 0.15)} data-anim="pop">${esc(it.label || it.name)}</div>` : ""
      }`;
    };
    const tags = (row.tags || []).map((t) => `<div class="c-pill c-tag" id="${t.id}" ${at(t.at)} data-anim="pop">${esc(t.text)}</div>`).join("");
    const body = n === 1 ? `<div class="c-hero">${tile(row.items[0], true)}</div>` : `<div class="c-grid g${n}">${row.items.map((it) => tile(it, false)).join("")}</div>`;
    return `<div class="c-logos ${row.bg === "dark" ? "dark" : "light"}" id="${row.id}" ${at(row.at)} data-anim="swap"><div class="c-tags">${tags}</div>${body}</div>`;
  },

  // Article-style clipping of the speaker's own sentence; marks sweep a black highlight over phrases.
  // {label, text, marks[{phrase, at}], at}
  clipping(row) {
    let html = esc(row.text);
    for (const m of row.marks || []) {
      const p = esc(m.phrase);
      html = html.replace(p, `<span class="mk" id="${m.id}" data-mark-at="${Number(m.at).toFixed(3)}">${p}</span>`);
    }
    return `<div class="c-clip-bg" id="${row.id}" ${at(row.at)} data-anim="swap"><div class="c-clip" ${at(row.at)} data-anim="rise"><div class="c-clip-head"><span>${esc(row.label || "")}</span></div><p>${html}</p></div></div>`;
  },

  // Giant number or word over footage (full layout). {value, sub?, at}
  stat(row) {
    const big = String(row.value).length > 5 ? " long" : "";
    return `<div class="c-stat" id="${row.id}"><div class="v${big}" ${at(row.at)} data-anim="slam">${esc(row.value)}</div>${
      row.sub ? `<div class="s" id="${row.id}-sub" ${at(row.subAt ?? (row.at ?? 0) + 0.3)} data-anim="rise">${rich(row.sub)}</div>` : ""
    }</div>`;
  },

  // Numbered list card beside the face picture-in-picture (list layout). {n, text, at}
  item(row) {
    return `<div class="c-item" id="${row.id}"><div class="no" ${at(row.at)} data-anim="slam"><span>#</span>${pad2(row.n)}</div><p ${at((row.at ?? 0) + 0.25)} data-anim="rise">${esc(row.text)}</p></div>`;
  },

  // Cards fanned around the centre (a hero logo row or `center` text). {items[{name, at}], center?, at?}
  fan(row, ctx) {
    const n = row.items.length;
    const rx = 375, ry = 300;
    const cards = row.items
      .map((it, k) => {
        // Two columns either side of the centre (hero logo + its pill stay clear), alternating left/right.
        const rows = Math.ceil(n / 2);
        const side = k % 2 ? 1 : -1;
        const r = Math.floor(k / 2);
        const dy = rows === 1 ? 0 : Math.round(-ry * 0.87 + (r * 2 * ry * 0.87) / (rows - 1));
        const dx = side * (rx + (rows === 3 && r === 1 ? 25 : 0));
        const rot = [-10, 7, -6, 9, -8, 6][k % 6];
        let map = "";
        try {
          map = mapSvg([{ name: it.name, at: it.at + 0.1, label: false }], {
            width: 196,
            height: 150,
            colors: { accent: ctx.pack.theme.accent, mapLand: "rgba(255,255,255,0.10)", mapStroke: "rgba(255,255,255,0.18)" },
            idPrefix: it.id,
          });
        } catch {}
        return `<div class="c-fcard" id="${it.id}" ${at(it.at)} data-anim="fly" data-dx="${dx}" data-dy="${dy}" data-rot="${rot}" style="left:calc(50% + ${dx}px - 110px);top:calc(50% + ${dy}px - 135px)">${map}<b>${esc(it.label || it.name)}</b></div>`;
      })
      .join("");
    const center = row.center ? `<div class="c-fan-center" ${at(row.at ?? row.items[0].at - 0.3)} data-anim="pop">${rich(row.center)}</div>` : "";
    return `<div class="c-fan${row.center ? " solo" : ""}" id="${row.id}">${center}${cards}</div>`;
  },

  // Full-face two-tier line: small sans lead + big italic serif. Replaces captions while on screen.
  // {lead, big, at, bigAt?, until?}
  say(row) {
    const out = row.until !== undefined ? `data-out="${Number(row.until).toFixed(3)}"` : "";
    return `<div class="c-say" id="${row.id}" ${out}>${row.lead ? `<div class="lead" ${at(row.at)} data-anim="rise">${esc(row.lead)}</div>` : ""}<div class="big" ${at(row.bigAt ?? (row.at ?? 0) + (row.lead ? 0.3 : 0))} data-anim="rise">${rich(row.big)}</div></div>`;
  },

  // Closing call to action on the full face. {lead, keyword, sub?, at}
  end(row) {
    return `<div class="c-say c-end" id="${row.id}"><div class="lead" ${at(row.at)} data-anim="rise">${esc(row.lead)}</div><div class="big" ${at((row.at ?? 0) + 0.3)} data-anim="slam">“<b class="acc">${esc(row.keyword)}</b>”</div>${
      row.sub ? `<div class="sub" ${at(row.subAt ?? (row.at ?? 0) + 0.8)} data-anim="rise">${esc(row.sub)}</div>` : ""
    }</div>`;
  },
};
