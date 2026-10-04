// infographic-build components: storyboard row → static HTML.
// Motion is declarative: any element with data-in="<seconds>" + data-anim is animated by runtime.js.
// Rows stack top-down inside the chapter's graphics zone and persist until the chapter ends.
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const at = (t) => `data-in="${Number(t).toFixed(3)}"`;
const toneVar = (tone) => `var(--${tone || "surface"})`;

export const components = {
  title(row) {
    return `<div class="ib-title" id="${row.id}" ${at(row.at)} data-anim="rise"><span>${esc(row.text)}</span></div>`;
  },

  // Up to 3 white pills: big value + small label.
  pills(row) {
    const items = row.items
      .map(
        (it) => `<div class="ib-pill" id="${it.id}" ${at(it.at)} data-anim="pop">
          <div class="ib-pill-value">${esc(it.value)}</div>${it.label ? `<div class="ib-pill-label">${esc(it.label)}</div>` : ""}
          <i class="ib-strike"></i></div>`,
      )
      .join("");
    return `<div class="ib-row ib-pills n${row.items.length}" id="${row.id}">${items}</div>`;
  },

  // Label on the left, chips on the right. tone: good | bad | caution | warn | surface
  ledger(row) {
    const chips = (row.chips || [])
      .map(
        (c) =>
          `<div class="ib-chip tone-${c.tone || "surface"}" id="${c.id}" ${at(c.at)} data-anim="pop"><span>${esc(c.text)}</span><i class="ib-strike"></i></div>`,
      )
      .join("");
    return `<div class="ib-ledger" id="${row.id}" ${at(row.at)} data-anim="rise">
      <div class="ib-ledger-label"><b>${esc(row.label)}</b>${row.sub ? `<small>${esc(row.sub)}</small>` : ""}</div>
      <div class="ib-ledger-chips">${chips}</div></div>`;
  },

  // Company cards: logo + name + one-line caption.
  logos(row, ctx) {
    const items = row.items
      .map((it) => {
        const logo = ctx.logo(it);
        const mark = logo
          ? `<img src="${logo}" alt="">`
          : `<span class="ib-mono">${esc(
              it.name
                .split(/\s+/)
                .map((w) => w[0])
                .join("")
                .slice(0, 3),
            )}</span>`;
        return `<div class="ib-logo" id="${it.id}" ${at(it.at)} data-anim="pop">
          <div class="ib-logo-mark">${mark}</div>
          <div class="ib-logo-name">${esc(it.name)}</div>
          ${it.caption ? `<div class="ib-logo-cap">${esc(it.caption)}</div>` : ""}
          <i class="ib-strike"></i></div>`;
      })
      .join("");
    const cols = row.columns || Math.min(3, row.items.length);
    return `<div class="ib-row ib-logos cols${cols}${row.items.length > 3 ? " compact" : ""}" id="${row.id}">${items}</div>`;
  },

  // Horizontal bars; value relative to the max in the row.
  bars(row) {
    const max = Math.max(...row.items.map((i) => i.value));
    const items = row.items
      .map(
        (it) => `<div class="ib-bar" id="${it.id}" ${at(it.at)} data-anim="rise">
          <div class="ib-bar-label">${esc(it.label)}</div>
          <div class="ib-bar-track"><div class="ib-bar-fill${it.highlight ? " hi" : ""}" ${at(it.at + 0.1)} data-anim="grow" style="width:${((it.value / max) * 100).toFixed(1)}%"></div></div>
          <div class="ib-bar-value">${esc(it.display ?? it.value)}</div></div>`,
      )
      .join("");
    return `<div class="ib-bars" id="${row.id}">${row.title ? `<div class="ib-bars-title">${esc(row.title)}</div>` : ""}${items}</div>`;
  },

  map(row, ctx) {
    const height = row.height || 420;
    return `<div class="ib-map" id="${row.id}" ${at(row.at ?? row.countries[0].at - 0.3)} data-anim="rise">${mapSvg(row.countries, {
      width: ctx.zone.w,
      height,
      fit: row.fit || "highlights",
      colors: ctx.brand.colors,
      idPrefix: row.id,
    })}</div>`;
  },

  // One hero number that counts up.
  countUp(row) {
    return `<div class="ib-count" id="${row.id}" ${at(row.at)} data-anim="pop">
      <div class="ib-count-value"><span>${esc(row.prefix || "")}</span><span data-count-from="${row.from ?? 0}" data-count-to="${row.to}" data-count-at="${row.at}" data-count-dur="${row.duration ?? 1.2}" data-count-decimals="${row.decimals ?? 0}">${esc(row.from ?? 0)}</span><span>${esc(row.suffix || "")}</span></div>
      ${row.label ? `<div class="ib-count-label">${esc(row.label)}</div>` : ""}</div>`;
  },

  // Slanted white sticker for a punchline.
  callout(row) {
    return `<div class="ib-callout-wrap" id="${row.id}" ${at(row.at)} data-anim="pop"><div class="ib-callout tone-${row.tone || "surface"}">${esc(row.text)}</div></div>`;
  },

  // Framed still (AI-generated, stock, or creator-supplied) — Warikoo's story stills.
  image(row, ctx) {
    const src = ctx.asset(row.asset);
    const ratio = (row.aspect || "16:9").replace(":", " / ");
    return `<figure class="ib-image" id="${row.id}" ${at(row.at)} data-anim="rise">
      <div class="ib-image-frame" style="aspect-ratio:${ratio}">${src ? `<img src="${src}" alt="">` : ""}</div>
      ${row.caption ? `<figcaption>${esc(row.caption)}</figcaption>` : ""}</figure>`;
  },

  // Horizontal chain of steps (supply chain, process). breakAt marks one node as broken.
  steps(row) {
    const n = row.items.length;
    const items = row.items
      .map(
        (it, k) => `<div class="ib-step" id="${it.id}" ${at(it.at)} data-anim="pop">
          <div class="ib-step-dot"><span>${k + 1}</span></div>
          <div class="ib-step-label">${esc(it.label)}</div>${it.sub ? `<div class="ib-step-sub">${esc(it.sub)}</div>` : ""}
        </div>${k < n - 1 ? `<div class="ib-step-link" ${at(row.items[k + 1].at - 0.05)} data-anim="grow"></div>` : ""}`,
      )
      .join("");
    return `<div class="ib-steps n${n}" id="${row.id}">${items}</div>`;
  },
};
