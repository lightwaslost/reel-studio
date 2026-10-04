// cinematic-trend components: storyboard row → static HTML. Motion is declarative (data-in / data-out /
// data-anim) and driven by runtime.js. Which layer a row lands in (behind the subject or in front) and where
// it sits is decided by compose.mjs from the row type and the chapter's layout.
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const at = (t) => `data-in="${Number(t).toFixed(3)}"`;
const out = (t) => (t === undefined ? "" : `data-out="${Number(t).toFixed(3)}"`);

// Minimal line icons (24×24, stroke = currentColor).
const ICONS = {
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3"/><path d="M7.5 14h9"/>',
  cube: '<path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>',
  pen: '<path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16z"/><path d="M14 7l3 3"/>',
  factory: '<path d="M3 21V10l6 4V10l6 4V6h6v15z"/><path d="M7 17h2M12 17h2M17 17h2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.chip}</svg>`;

export const components = {
  // Big title behind the speaker's head. lines: ["ONE", "CHIP"]; out = when it blurs away.
  embed(row) {
    const lines = row.lines || [row.text];
    const longest = Math.max(...lines.map((l) => l.length));
    const size = Math.round(Math.min(250, 1020 / (longest * 0.6)));
    let k = 0;
    const html = lines
      .map(
        (l) =>
          `<div class="ct-embed-line">${l
            .split(" ")
            .map((w) => `<span class="ct-w" data-layout-allow-overlap ${at(row.at + 0.09 * k++)} data-anim="blurin">${esc(w)}</span>`)
            .join(" ")}</div>`,
      )
      .join("");
    return `<div class="ct-embed${lines.length === 1 ? " one" : ""}" id="${row.id}" data-layout-allow-overlap ${out(row.out)} data-anim-out="blurout" style="font-size:${size}px">${html}</div>`;
  },

  // Two-line staggered heading with a dark glow; second line indented right.
  heading(row) {
    return `<div class="ct-heading" id="${row.id}" ${out(row.out)} data-anim-out="blurout">
      <div class="ct-h1" ${at(row.at)} data-anim="blurin">${esc(row.line1)}</div>
      ${row.line2 ? `<div class="ct-h2" ${at(row.at + 0.18)} data-anim="blurin">${esc(row.line2)}</div>` : ""}</div>`;
  },

  // Kinetic italic serif with one coral accent phrase: text "both are {choke points}".
  serif(row) {
    let k = 0;
    const parts = row.text.split(/(\{[^}]+\})/).filter(Boolean);
    // Punctuation-only fragments ("?" after an accent) attach without a space.
    const html = parts
      .map((p) => {
        const accent = p.startsWith("{");
        const words = (accent ? p.slice(1, -1) : p).trim().split(/\s+/).filter(Boolean);
        const spans = words
          .map((w) => `<span class="ct-sw${accent ? " acc" : ""}" ${at(row.at + 0.07 * k++)} data-anim="drop">${esc(w)}</span>`)
          .join(" ");
        return /^[\s]*[?!.,:;]/.test(p) ? `\u0000${spans}` : spans;
      })
      .join(" ")
      .replace(/ \u0000/g, "");
    return `<div class="ct-serif" id="${row.id}" ${out(row.out)} data-anim-out="blurout">${html}</div>`;
  },

  // Glassmorphic icon buttons that pop in beside the speaker (never over the face).
  icons(row) {
    const items = row.items
      .map(
        (it, k) => `<div class="ct-icon ${k % 2 ? "right" : "left"}" id="${it.id}" ${at(it.at)} data-anim="pop" style="--slot:${Math.floor(k / 2)}">
        <div class="ct-icon-btn">${icon(it.icon)}</div>${it.label ? `<span>${esc(it.label)}</span>` : ""}</div>`,
      )
      .join("");
    return `<div class="ct-icons" id="${row.id}" ${out(row.out)} data-anim-out="blurout">${items}</div>`;
  },

  // Comment-input pill CTA; keyword types in.
  comment(row) {
    const letters = [...row.keyword]
      .map((ch, k) => `<span class="ct-kc" ${at(row.at + 0.35 + 0.06 * k)} data-anim="type">${esc(ch)}</span>`)
      .join("");
    return `<div class="ct-comment" id="${row.id}" ${at(row.at)} data-anim="rise">
      <div class="ct-avatar"></div><div class="ct-comment-text"><small>Comment below</small><b>${letters}</b></div>
      <div class="ct-send">${icon("link").replace(ICONS.link, '<path d="M4 12h15M13 6l6 6-6 6"/>')}</div></div>`;
  },

  logos(row, ctx) {
    const items = row.items
      .map((it) => {
        const logo = ctx.logo(it);
        const mark = logo
          ? `<img src="${logo}" alt="">`
          : `<span class="ct-mono">${esc(it.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3))}</span>`;
        return `<div class="ct-logo" id="${it.id}" ${at(it.at)} data-anim="card">
          <div class="ct-logo-mark">${mark}</div><div class="ct-logo-name">${esc(it.name)}</div>
          ${it.caption ? `<div class="ct-logo-cap">${esc(it.caption)}</div>` : ""}</div>`;
      })
      .join("");
    const cols = row.columns || Math.min(3, row.items.length);
    return `<div class="ct-logos cols${cols}${row.items.length > 3 ? " compact" : ""}" id="${row.id}">${items}</div>`;
  },

  map(row, ctx) {
    const height = row.height || 420;
    return `<div class="ct-map" id="${row.id}" ${at(row.at ?? row.countries[0].at - 0.3)} data-anim="card">${mapSvg(row.countries, {
      width: ctx.zone.w,
      height,
      fit: row.fit || "highlights",
      colors: { accent: "#E07560", mapLand: "rgba(30,26,22,0.10)", mapStroke: "rgba(30,26,22,0.22)" },
      idPrefix: row.id,
    })}</div>`;
  },

  // A row of outlined pills (inputs, steps, features).
  chips(row) {
    const items = row.items
      .map((it) => `<div class="ct-chip${it.tone ? ` ${it.tone}` : ""}" id="${it.id}" ${at(it.at)} data-anim="pop">${esc(it.text)}</div>`)
      .join("");
    return `<div class="ct-chips" id="${row.id}">${row.label ? `<div class="ct-chips-label" ${at(row.at ?? row.items[0].at)} data-anim="rise">${esc(row.label)}</div>` : ""}<div class="ct-chips-row">${items}</div></div>`;
  },
};

export const LAYER = { embed: "behind", heading: "front", serif: "front", icons: "front", comment: "front", logos: "stage", map: "stage", chips: "stage" };
