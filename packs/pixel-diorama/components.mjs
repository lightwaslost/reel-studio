// pixel-diorama components: storyboard row → HTML that lives on the laptop screen (slot "screen",
// perspective-mapped onto the 3D screen every frame) or on the floating 2D panel (slot "panel").
// Motion is declarative (data-in / data-anim), driven by runtime.js; the 3D scene is runtime-three.js.
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const at = (t) => `data-in="${Number(t).toFixed(3)}"`;
const mono = (s) =>
  s
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();

export const components = {
  // A to-do list that ticks itself off on the spoken word.
  checklist(row) {
    const items = row.items
      .map(
        (it) => `<li class="pd-check" id="${it.id}" ${at(it.at - 0.25)} data-anim="rise">
        <span class="pd-box"><i class="pd-tick" ${at(it.at)} data-anim="tick">✓</i></span>
        <span class="pd-check-text">${esc(it.text)}</span></li>`,
      )
      .join("");
    return `<div class="pd-card pd-checklist" id="${row.id}">${row.title ? `<div class="pd-card-h">${esc(row.title)}</div>` : ""}<ul>${items}</ul></div>`;
  },

  // Diff-style lines: kind add (green, +), del (red, −), note (muted comment).
  code(row) {
    const lines = row.lines
      .map((l, k) => {
        const sign = l.kind === "add" ? "+" : l.kind === "del" ? "−" : " ";
        return `<div class="pd-line ${l.kind || ""}" id="${l.id}" ${at(l.at)} data-anim="type"><span class="pd-ln">${k + 1}</span><span class="pd-sign">${sign}</span><span class="pd-code">${esc(l.text)}</span></div>`;
      })
      .join("");
    return `<div class="pd-card pd-codecard" id="${row.id}"><div class="pd-tabs"><span class="pd-dot r"></span><span class="pd-dot y"></span><span class="pd-dot g"></span><span class="pd-file">${esc(row.file || "supply-chain.ts")}</span></div>${lines}</div>`;
  },

  // Approval-style dialog; lines can carry ok/bad marks.
  dialog(row) {
    const lines = (row.items || [])
      .map((l) => `<li class="pd-dl ${l.tone || ""}" id="${l.id}" ${at(l.at)} data-anim="pop"><b>${l.tone === "bad" ? "✕" : l.tone === "ok" ? "✓" : "•"}</b> ${esc(l.text)}</li>`)
      .join("");
    const buttons = (row.buttons || [])
      .map((b, k) => `<span class="pd-btn${k === row.highlight ? " hi" : ""}">${esc(b)}</span>`)
      .join("");
    return `<div class="pd-dialog" id="${row.id}" ${at(row.at)} data-anim="pop">
      <div class="pd-dialog-h"><span class="pd-app">${esc(row.app || "")}</span>${esc(row.title)}</div>
      ${lines ? `<ul>${lines}</ul>` : ""}${buttons ? `<div class="pd-btns">${buttons}</div>` : ""}</div>`;
  },

  // Logo tiles on dark UI.
  logos(row, ctx) {
    const items = row.items
      .map((it) => {
        const src = ctx.logo(it);
        return `<div class="pd-logo" id="${it.id}" ${at(it.at)} data-anim="pop">
          <div class="pd-logo-mark">${src ? `<img src="${src}" alt="">` : `<span>${esc(mono(it.name))}</span>`}</div>
          <div class="pd-logo-name">${esc(it.name)}</div>${it.caption ? `<div class="pd-logo-cap">${esc(it.caption)}</div>` : ""}</div>`;
      })
      .join("");
    return `<div class="pd-logos n${Math.min(row.items.length, 5)}" id="${row.id}">${items}</div>`;
  },

  map(row, ctx) {
    const svg = mapSvg(row.countries, {
      width: 980,
      height: row.height || 470,
      fit: row.fit || "highlights",
      colors: { accent: ctx.pack.theme.ok, mapLand: "rgba(150,170,255,0.16)", mapStroke: "rgba(150,170,255,0.35)" },
      idPrefix: row.id,
    });
    return `<div class="pd-map" id="${row.id}">${svg}</div>`;
  },

  // Rubber stamp slapped over the screen.
  stamp(row) {
    return `<div class="pd-stamp-wrap pos-${row.pos || "low"}" id="${row.id}" ${at(row.at)} data-anim="stamp"${row.out ? ` data-out="${row.out}"` : ""}><div class="pd-stamp tone-${row.tone || "ok"}">${esc(row.text)}</div></div>`;
  },

  stat(row) {
    return `<div class="pd-stat" id="${row.id}" ${at(row.at)} data-anim="pop"><div class="pd-stat-v">${esc(row.value)}</div>${row.label ? `<div class="pd-stat-l">${esc(row.label)}</div>` : ""}</div>`;
  },

  // Chain of nodes; an action {type:"break", target:<item id>} snaps one link.
  chain(row) {
    const n = row.items.length;
    const items = row.items
      .map(
        (it, k) => `<div class="pd-node" id="${it.id}" ${at(it.at)} data-anim="pop"><span class="pd-node-dot">${k + 1}</span><span class="pd-node-l">${esc(it.label)}</span></div>${k < n - 1 ? `<i class="pd-link" ${at(row.items[k + 1].at - 0.05)} data-anim="grow"></i>` : ""}`,
      )
      .join("");
    return `<div class="pd-card pd-chain" id="${row.id}">${row.title ? `<div class="pd-card-h">${esc(row.title)}</div>` : ""}<div class="pd-chain-row">${items}</div></div>`;
  },

  // Comment box where the CTA keyword types itself in.
  comment(row) {
    return `<div class="pd-comment" id="${row.id}" ${at(row.at)} data-anim="pop">
      <div class="pd-comment-h">${esc(row.prompt || "Add a comment…")}</div>
      <div class="pd-comment-box"><span class="pd-avatar"></span><span class="pd-typed" data-type="${esc(row.keyword)}" data-type-at="${row.typeAt ?? row.at + 0.4}"></span><span class="pd-caret"></span><span class="pd-post">Post</span></div>
      ${row.note ? `<div class="pd-comment-note">${esc(row.note)}</div>` : ""}</div>`;
  },
};
