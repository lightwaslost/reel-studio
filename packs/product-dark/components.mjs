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

// Small stroke icon set (24×24, Lucide-style) for tiles, metrics and headline badges.
const ICONS = {
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  scale: '<path d="M12 3v18M5 7h14M5 7l-3 7a4 4 0 0 0 6 0zM19 7l-3 7a4 4 0 0 0 6 0z"/>',
  chip: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  factory: '<path d="M2 20V8l6 4V8l6 4V4h8v16z"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  warn: '<path d="m10.3 3.9-8.2 14A2 2 0 0 0 3.8 21h16.4a2 2 0 0 0 1.7-3.1l-8.2-14a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  pencil: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  dollar: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  hat: '<path d="M2.5 16.5c3.5 2.2 15.5 2.2 19 0"/><path d="M5.8 16 7.4 7.6c.3-1.5 1.9-2 3-1.1L12 7.6l1.6-1.1c1.1-.9 2.7-.4 3 1.1L18.2 16"/><path d="M6.5 12.6c3.6 1.1 7.4 1.1 11 0"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>',
  sliders: '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V7M17 16v-3"/>',
  utensils: '<path d="M3 2v7a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3zm0 0v7"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.chip}</svg>`;
// Optional per-item colour (e.g. a colour-coded system): `color: "#D8322A"` → --hue + a readable --hueInk.
const hue = (c) => {
  if (!c) return { cls: "", style: "" };
  const n = parseInt(String(c).replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return { cls: " hue", style: ` style="--hue:${esc(c)};--hueInk:${lum > 0.6 ? "#141414" : "#FFFFFF"}"` };
};
// "*word*" → italic serif accent (the two-tone headline/caption signature of both refs).
const accentText = (s) => esc(s).replace(/\*([^*]+)\*/g, "<em>$1</em>");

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
      .map((it) => `<div class="pd-tag tone-${it.tone || "plain"}${hue(it.color).cls}"${hue(it.color).style} id="${it.id}" ${at(it.at)} data-anim="pop">${esc(it.text)}</div>`)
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
    return `<div class="pd-stat${row.glow ? " glow" : ""}" id="${row.id}" ${at(row.at)} data-anim="pop">
      <div class="pd-stat-value"><span>${esc(row.prefix || "")}</span><span data-count-from="${row.from ?? 0}" data-count-to="${row.to}" data-count-at="${row.at}" data-count-dur="${row.duration ?? 1}" data-count-decimals="${row.decimals ?? 0}">${esc(row.from ?? 0)}</span><span class="pd-accent">${esc(row.suffix || "")}</span></div>
      ${row.label ? `<div class="pd-stat-label">${esc(row.label)}</div>` : ""}
      ${row.source ? `<div class="pd-stat-source">${esc(row.source)}</div>` : ""}
      ${row.sticker ? `<div class="pd-sticker-wrap" ${at(row.stickerAt ?? row.at + 1)} data-anim="pop"><div class="pd-sticker">${esc(row.sticker)}</div></div>` : ""}</div>`;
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

  // Two-tone headline (DeFA2xsFZck): optional italic-serif kicker + glowing icon tile, then 1–3 lines of heavy
  // grotesk with *accent* words in italic serif. items: [{text, size: xl|l|m, at}]
  headline(row) {
    const lines = row.items
      .map(
        (it) =>
          `<div class="pd-mask"><div class="pd-mask-in pd-hl-line s-${it.size || "l"}" id="${it.id}" ${at(it.at)} data-anim="mask">${accentText(it.text)}</div></div>`,
      )
      .join("");
    return `<div class="pd-headline${hue(row.color).cls}"${hue(row.color).style} id="${row.id}">
      ${row.kicker ? `<div class="pd-hl-kicker" ${at(row.at)} data-anim="pop">${esc(row.kicker)}</div>` : ""}
      ${row.icon ? `<div class="pd-hl-icon" ${at(row.at + 0.08)} data-anim="pop">${icon(row.icon)}</div>` : ""}
      ${lines}
      ${row.sub ? `<div class="pd-hl-sub" ${at(row.subAt ?? row.items.at(-1).at + 0.3)} data-anim="rise">${esc(row.sub)}</div>` : ""}
    </div>`;
  },

  // Icon tiles (DeFA2xsFZck "UNUSED SKILLS / CLAUDE.MD / WASTED TOKENS"): list (default) or grid.
  // Optional: item.color (solid colour tile), item.subAt (sub line lands later), row.cols 3 | 6 (smaller grid tiles),
  // row.ghost (dashed placeholders visible from the chapter start, so a grid that fills slowly never leaves a gap).
  iconTiles(row) {
    const items = row.items
      .map(
        (it) => `<div class="pd-tile${hue(it.color).cls}"${hue(it.color).style} id="${it.id}" ${at(it.at)} data-anim="pop">
          <div class="pd-tile-box">${icon(it.icon)}</div>
          ${it.label || it.sub ? `<div>${it.label ? `<div class="pd-tile-label">${esc(it.label)}</div>` : ""}${
            it.sub ? `<div class="pd-tile-sub"${it.subAt !== undefined ? ` ${at(it.subAt)} data-anim="rise"` : ""}>${esc(it.sub)}</div>` : ""
          }</div>` : ""}
        </div>`,
      )
      .map((html, k) => (row.ghost ? `<div class="pd-slot"${hue(row.items[k].color).style}><div class="pd-ghost"></div>${html}</div>` : html))
      .join("");
    return `<div class="pd-tiles${row.grid ? " grid" : ""}${row.cols ? ` cols${row.cols}` : ""}" id="${row.id}">${items}</div>`;
  },

  // Dashboard metric card (Dd_RQL7FjxY): each row counts up and fills a bar. items: [{label, to, pct, tone, icon, at}]
  metricBars(row) {
    const items = row.items
      .map((it) => {
        const dec = it.decimals ?? 0;
        return `<div class="pd-metric" id="${it.id}" ${at(it.at)} data-anim="rise">
          <div class="pd-metric-ico">${icon(it.icon || "check")}</div>
          <div class="pd-metric-top"><span class="pd-metric-value">${esc(it.prefix || "")}<span data-count-from="0" data-count-to="${it.to}" data-count-at="${it.at}" data-count-dur="${it.duration ?? 0.9}" data-count-decimals="${dec}">0</span>${esc(it.suffix || "")}</span><span class="pd-metric-label">${esc(it.label)}</span></div>
          <div class="pd-metric-track"><span class="pd-metric-fill tone-${it.tone || "good"}" style="width:${Math.max(2, Math.min(100, it.pct ?? 100))}%" ${at(it.at + 0.12)} data-anim="grow"></span></div>
        </div>`;
      })
      .join("");
    return `<div class="pd-metrics" id="${row.id}">${row.title ? `<div class="pd-metrics-head"><span>${esc(row.title)}</span>${row.meta ? `<span>${esc(row.meta)}</span>` : ""}</div>` : ""}${items}</div>`;
  },

  // Price / subscription list (Dd_RQL7FjxY). items: [{name, sub, price, at, strikeAt?}]; total shows as a red tag.
  priceList(row) {
    const items = row.items
      .map(
        (it) => `<div class="pd-price" id="${it.id}" ${at(it.at)} data-anim="rise"${it.strikeAt !== undefined ? ` data-strike-at="${it.strikeAt}"` : ""}>
          <div><div class="pd-price-name"><i></i>${esc(it.name)}</div>${it.sub ? `<div class="pd-price-sub">${esc(it.sub)}</div>` : ""}</div>
          <div class="pd-price-amt">${esc(it.price || "")}</div><i class="pd-strike"></i>
        </div>`,
      )
      .join("");
    return `<div class="pd-prices" id="${row.id}"><div class="pd-prices-head"><span>${esc(row.title || "")}</span>${
      row.total ? `<span class="pd-prices-total" ${at(row.totalAt ?? row.items.at(-1).at + 0.2)} data-anim="pop">${esc(row.total)}</span>` : ""
    }</div>${items}</div>`;
  },

  // Terminal window: each line types character by character. items: [{text, kind: cmd|out, at, speed?}]
  terminal(row) {
    const lines = row.items
      .map((it) => {
        const step = it.speed ?? (it.kind === "out" ? 0.02 : 0.045);
        const chars = [...it.text].map((ch, k) => `<span class="pd-type" data-type-at="${(it.at + k * step).toFixed(3)}">${esc(ch)}</span>`).join("");
        return `<div class="pd-term-line ${it.kind || "cmd"}" id="${it.id}">${chars}</div>`;
      })
      .join("");
    return `<div class="pd-term" id="${row.id}" ${at(row.at ?? row.items[0].at - 0.3)} data-anim="rise">
      <div class="pd-term-bar"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i><span>${esc(row.title || "terminal")}</span></div>
      <div class="pd-term-body">${lines}</div></div>`;
  },

  // Framed still (AI / stock / creator file) — resolved by pipeline/assets.mjs.
  image(row, ctx) {
    const src = ctx.asset(row.asset);
    return `<figure class="pd-image" id="${row.id}" ${at(row.at)} data-anim="rise"><div class="pd-image-frame" style="aspect-ratio:${(row.aspect || "16:9").replace(":", " / ")}">${
      src ? `<img src="${src}" alt="">` : ""
    }</div>${row.caption ? `<figcaption>${esc(row.caption)}</figcaption>` : ""}</figure>`;
  },
};
