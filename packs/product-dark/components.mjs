// product-dark components: storyboard row → static HTML inside the graphic stage.
// Motion is declarative (runtime.js): data-in="<s>" + data-anim. Sub-elements always live in
// row.items[] so the shared pipeline (ids, validation, stills, auto-SFX) treats them uniformly.
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const at = (t) => `data-in="${Number(t).toFixed(3)}"`;
// A trailing period becomes the lime accent period (Kelano signature).
const limeDot = (s) => (/[.]$/.test(s) ? `${esc(s.slice(0, -1))}<span class="pd-dot">.</span>` : esc(s));
const initials = (name) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 3);

export const components = {
  // Mono kicker + big title revealed through a mask.
  titleChip(row) {
    return `<div class="pd-title" id="${row.id}">
      ${row.kicker ? `<div class="pd-chip" ${at(row.at)} data-anim="pop">${esc(row.kicker)}</div>` : ""}
      <div class="pd-mask"><div class="pd-mask-in pd-title-text" ${at(row.at + 0.12)} data-anim="mask">${limeDot(row.text)}</div></div>
    </div>`;
  },

  // Lines that rise through masks. item.style: big | serif | strike | small. strikeAt on a line strikes it.
  kineticType(row) {
    const lines = row.items
      .map(
        (it) => `<div class="pd-mask"><div class="pd-mask-in pd-kt pd-kt-${it.style || "big"}" id="${it.id}" ${at(it.at)} data-anim="mask"${
          it.strikeAt !== undefined ? ` data-strike-at="${it.strikeAt}"` : ""
        }><span class="pd-kt-text">${limeDot(it.text)}<i class="pd-strike"></i></span></div></div>`,
      )
      .join("");
    return `<div class="pd-kinetic" id="${row.id}">${lines}</div>`;
  },

  // Company cards: white logo plate on a dark card, name + caption.
  logos(row, ctx) {
    const n = row.items.length;
    const cols = row.columns || (n === 4 ? 2 : Math.min(3, n));
    const items = row.items
      .map((it) => {
        const logo = ctx.logo(it);
        const mark = logo ? `<img src="${logo}" alt="">` : `<span class="pd-mono">${esc(initials(it.name))}</span>`;
        return `<div class="pd-logo" id="${it.id}" ${at(it.at)} data-anim="pop">
          <div class="pd-logo-plate">${mark}</div>
          <div class="pd-logo-name">${esc(it.name)}</div>
          ${it.caption ? `<div class="pd-logo-cap">${esc(it.caption)}</div>` : ""}
        </div>`;
      })
      .join("");
    return `<div class="pd-logos cols${cols}${n > 3 ? " compact" : ""}" id="${row.id}">${items}</div>`;
  },

  // Small status chips (✓ / ✗ style), optional label.
  chips(row) {
    const items = row.items
      .map((it) => `<div class="pd-tag tone-${it.tone || "plain"}" id="${it.id}" ${at(it.at)} data-anim="pop">${esc(it.text)}</div>`)
      .join("");
    return `<div class="pd-chips" id="${row.id}">${row.label ? `<span class="pd-label">${esc(row.label)}</span>` : ""}<div class="pd-chip-row">${items}</div></div>`;
  },

  map(row, ctx) {
    const height = row.height || 520;
    const t = ctx.pack.theme;
    return `<div class="pd-map" id="${row.id}" ${at(row.at ?? row.countries[0].at - 0.3)} data-anim="rise">${mapSvg(row.countries, {
      width: ctx.zone.w,
      height,
      fit: row.fit || "highlights",
      colors: { accent: t.accent, mapLand: t.mapLand, mapStroke: t.mapStroke },
      idPrefix: row.id,
    })}</div>`;
  },

  // Callout: a leader line draws in from a dot, then the label card pops.
  callout(row) {
    return `<div class="pd-callout" id="${row.id}">
      <svg class="pd-leader" viewBox="0 0 120 24" width="120" height="24"><circle cx="8" cy="12" r="6" fill="var(--accent)" ${at(row.at)} data-anim="pop"/><line x1="16" y1="12" x2="118" y2="12" stroke="var(--accent)" stroke-width="3" stroke-dasharray="102" ${at(row.at + 0.05)} data-anim="draw" data-len="102"/></svg>
      <div class="pd-callout-card" ${at(row.at + 0.2)} data-anim="pop"><div class="pd-callout-text">${limeDot(row.text)}</div>${
        row.sub ? `<div class="pd-callout-sub">${esc(row.sub)}</div>` : ""
      }</div>
    </div>`;
  },

  // Inspector: label/value cards that stagger in (monospaced small-caps labels).
  inspector(row) {
    const items = row.items
      .map(
        (it) => `<div class="pd-insp" id="${it.id}" ${at(it.at)} data-anim="rise">
          <div class="pd-insp-label">${esc(it.label)}</div>
          <div class="pd-insp-value">${esc(it.value)}</div>
          ${it.sub ? `<div class="pd-insp-sub">${esc(it.sub)}</div>` : ""}</div>`,
      )
      .join("");
    return `<div class="pd-inspector" id="${row.id}">${row.title ? `<div class="pd-label">${esc(row.title)}</div>` : ""}<div class="pd-insp-grid">${items}</div></div>`;
  },

  // One hero number that counts up; suffix in lime.
  stat(row) {
    return `<div class="pd-stat" id="${row.id}" ${at(row.at)} data-anim="pop">
      <div class="pd-stat-value"><span>${esc(row.prefix || "")}</span><span data-count-from="${row.from ?? 0}" data-count-to="${row.to}" data-count-at="${row.at}" data-count-dur="${row.duration ?? 1}" data-count-decimals="${row.decimals ?? 0}">${esc(row.from ?? 0)}</span><span class="pd-accent">${esc(row.suffix || "")}</span></div>
      ${row.label ? `<div class="pd-stat-label">${esc(row.label)}</div>` : ""}</div>`;
  },

  // Chain of nodes joined by links; `break` action turns one node red and dims the links.
  chain(row) {
    const n = row.items.length;
    const items = row.items
      .map(
        (it, k) => `<div class="pd-node" id="${it.id}" ${at(it.at)} data-anim="pop"><div class="pd-node-dot">${String(k + 1).padStart(2, "0")}</div><div class="pd-node-label">${esc(it.label)}</div>${
          it.sub ? `<div class="pd-node-sub">${esc(it.sub)}</div>` : ""
        }</div>${k < n - 1 ? `<div class="pd-link" ${at(row.items[k + 1].at - 0.05)} data-anim="grow"></div>` : ""}`,
      )
      .join("");
    return `<div class="pd-chain n${n}" id="${row.id}">${items}</div>`;
  },

  // Comment box CTA: the keyword types in lime with a cursor, Post lights up.
  commentCta(row) {
    const kw = String(row.keyword || "");
    const t0 = row.typeAt ?? row.at + 0.35;
    const step = 0.09;
    const letters = [...kw].map((ch, k) => `<span class="pd-type" data-type-at="${(t0 + k * step).toFixed(3)}">${esc(ch)}</span>`).join("");
    const done = t0 + kw.length * step;
    return `<div class="pd-cta" id="${row.id}" ${at(row.at)} data-anim="rise">
      <div class="pd-label">${esc(row.label || "Comment below")}</div>
      <div class="pd-cta-box">
        <div class="pd-cta-avatar"></div>
        <div class="pd-cta-input"><span class="pd-cta-ph" data-hide-at="${t0.toFixed(3)}">Add a comment…</span>${letters}<span class="pd-caret"></span></div>
        <div class="pd-cta-post" data-lit-at="${done.toFixed(3)}">Post</div>
      </div>
      ${row.sub ? `<div class="pd-cta-sub" ${at(row.subAt ?? done + 0.2)} data-anim="rise">${esc(row.sub)}</div>` : ""}
    </div>`;
  },

  // Framed still (AI / stock / creator file) — resolved by pipeline/assets.mjs.
  image(row, ctx) {
    const src = ctx.asset(row.asset);
    return `<figure class="pd-image" id="${row.id}" ${at(row.at)} data-anim="rise"><div class="pd-image-frame" style="aspect-ratio:${(row.aspect || "16:9").replace(":", " / ")}">${
      src ? `<img src="${src}" alt="">` : ""
    }</div>${row.caption ? `<figcaption>${esc(row.caption)}</figcaption>` : ""}</figure>`;
  },
};
