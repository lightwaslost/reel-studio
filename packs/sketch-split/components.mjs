// sketch-split components: storyboard row → static HTML on a paper panel.
// Panels hard-cut in whole (Behind AI style). A row or item with its own `at` pops in on that word instead.
// Sketch look: every ink box is an <i class="sk"> layer behind the text, roughened by the #ss-rough SVG filter,
// so outlines wobble while the type stays crisp.
import { mapSvg } from "../../pipeline/lib/map.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pop = (x) => (x?.at !== undefined && !x.static ? ` data-in="${Number(x.at).toFixed(3)}" data-anim="pop"` : "");
const TONES = ["sage", "teal", "salmon", "mustard", "sky"];
const tone = (t, k = 0) => (TONES.includes(t) ? t : TONES[k % TONES.length]);
const sk = (t) => `<i class="sk" style="--fill:var(--${t})"></i>`;
const skPaper = `<i class="sk" style="--fill:#FBF9F4"></i>`;

// Hand-drawn underline: a slightly wavy pencil stroke under the title.
const underline = `<svg class="ss-underline" viewBox="0 0 600 16" preserveAspectRatio="none" aria-hidden="true"><path d="M3 9 C 90 5, 170 12, 260 8 S 430 4, 520 9 S 585 10, 597 7" fill="none" stroke="var(--underline)" stroke-width="4" stroke-linecap="round"/></svg>`;

export const components = {
  title(row) {
    return `<div class="ss-title${row.size === "xl" ? " xl" : ""}" id="${row.id}"${pop(row)}>
      <h2><span>${esc(row.text)}</span>${underline}</h2>${row.sub ? `<p>${esc(row.sub)}</p>` : ""}</div>`;
  },

  // Hand-drawn bar chart. items[{label, value, display?, tone?, at?}]
  bars(row) {
    const max = Math.max(...row.items.map((i) => i.value));
    const H = row.height || 330;
    const cols = row.items
      .map((it, k) => {
        const t = tone(it.tone, k);
        const h = Math.max(18, Math.round((it.value / max) * H));
        return `<div class="ss-bar" id="${it.id}"${pop(it)}>
          <b style="color:var(--${t}Ink)">${esc(it.display ?? it.value)}</b>
          <div class="ss-bar-body" style="height:${h}px">${sk(t)}</div>
          <span>${esc(it.label)}</span></div>`;
      })
      .join("");
    return `<div class="ss-bars" id="${row.id}" style="height:${H + 110}px">${cols}<i class="ss-baseline"></i></div>`;
  },

  // Full-width labelled bands stacked top to bottom ("NOBODY BUILDS IT ALONE").
  stack(row) {
    const items = row.items
      .map(
        (it, k) => `<div class="ss-band" id="${it.id}"${pop(it)}>${sk(tone(it.tone, k))}
          <b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</div>`,
      )
      .join("");
    return `<div class="ss-stack" id="${row.id}">${items}</div>`;
  },

  // Row of coloured boxes with labels, optional footer line ("GPUs · NETWORKING · STORAGE").
  boxes(row) {
    const n = row.items.length;
    const items = row.items
      .map(
        (it, k) => `<div class="ss-box" id="${it.id}"${pop(it)}>${sk(tone(it.tone, k))}
          <b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</div>`,
      )
      .join("");
    return `<div class="ss-boxes-wrap" id="${row.id}"><div class="ss-boxes" style="grid-template-columns:repeat(${n},1fr)">${items}</div>${
      row.footer ? `<p class="ss-footer">${esc(row.footer)}</p>` : ""
    }</div>`;
  },

  // Two overlapping circles. left/right {title, items[], tone}, overlap text.
  venn(row) {
    const side = (s, cls, t) => `<div class="ss-circle ${cls}">${sk(t)}
      <b>${esc(s.title)}</b>${(s.items || []).map((x) => `<span>${esc(x)}</span>`).join("")}</div>`;
    return `<div class="ss-venn" id="${row.id}"${pop(row)}>${side(row.left, "l", tone(row.left.tone, 1))}${side(row.right, "r", tone(row.right.tone, 2))}
      ${row.overlap ? `<div class="ss-overlap">${esc(row.overlap)}</div>` : ""}</div>`;
  },

  // Pastel map + stat boxes. countries[{name, label?|false}], stats[{label, value, tone?}]
  map(row, ctx) {
    const T = ctx.pack.theme;
    const w = row.stats?.length ? 500 : 952;
    const h = row.height || 470;
    const countries = row.countries.map((c) => ({ ...c, at: c.at ?? 0 }));
    const svg = mapSvg(countries, {
      width: w,
      height: h,
      fit: row.fit || "highlights",
      colors: { accent: T.sage, mapLand: "#E2DCCD", mapStroke: "rgba(42,40,38,0.55)" },
      idPrefix: row.id,
    });
    const stats = (row.stats || [])
      .map(
        (s, k) => `<div class="ss-statbox" id="${s.id}"${pop(s)}>${sk(tone(s.tone, k))}
          <small>${esc(s.label)}</small><b>${esc(s.value)}</b></div>`,
      )
      .join("");
    return `<div class="ss-map" id="${row.id}">${svg}${stats ? `<div class="ss-stats">${stats}</div>` : ""}</div>`;
  },

  // Company cards on paper. items[{name, caption?, wikidata?, domain?, at?}]
  logos(row, ctx) {
    const n = row.items.length;
    const cols = row.columns || Math.min(n, n === 4 ? 2 : 3);
    const items = row.items
      .map((it) => {
        const src = ctx.logo(it);
        const mark = src
          ? `<img src="${src}" alt="">`
          : `<span class="ss-mono">${esc(
              it.name
                .split(/[\s-]+/)
                .map((w) => w[0])
                .join("")
                .slice(0, 3),
            )}</span>`;
        return `<div class="ss-logo" id="${it.id}"${pop(it)}>${skPaper}<div class="ss-logo-mark">${mark}</div>
          <b>${esc(it.name)}</b>${it.caption ? `<small>${esc(it.caption)}</small>` : ""}</div>`;
      })
      .join("");
    return `<div class="ss-logos${n > 3 ? " compact" : ""}" id="${row.id}" style="grid-template-columns:repeat(${cols},1fr)">${items}</div>`;
  },

  // Chain of steps joined by pencil arrows. items[{label, sub?, tone?, id?, at?}]
  chain(row) {
    const arrow = `<svg class="ss-arrow" viewBox="0 0 60 24" aria-hidden="true"><path d="M3 13 C 18 10, 34 14, 50 12 M40 4 L53 12 L41 20" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const items = row.items
      .map(
        (it, k) =>
          `${k ? arrow : ""}<div class="ss-node" id="${it.id}"${pop(it)}>${sk(tone(it.tone, k))}<b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</div>`,
      )
      .join("");
    return `<div class="ss-chain n${row.items.length}" id="${row.id}">${items}</div>`;
  },

  // One big number in a sketch box.
  stat(row) {
    const t = tone(row.tone, 0);
    return `<div class="ss-stat" id="${row.id}"${pop(row)}>${sk(t)}<b style="color:var(--${t}Ink)">${esc(row.value)}</b>${row.label ? `<small>${esc(row.label)}</small>` : ""}</div>`;
  },

  // Series stamp in heavy condensed yellow (the "behind AI" bumper), on the paper — never over the face.
  stamp(row) {
    return `<div class="ss-stamp" id="${row.id}"${pop(row)}>${esc(row.text)}</div>`;
  },

  // Lead-magnet CTA: the promised report's pages scroll up the panel.
  report(row) {
    const sections = (row.sections || [])
      .map(
        (s, k) => `<section class="ss-page"><p class="ss-kicker">PART ${k + 1}</p><h3>${esc(s)}</h3>
          <i class="ln w90"></i><i class="ln w80"></i><i class="ln w95"></i><i class="ln w60"></i>
          <div class="ss-table"><i></i><i></i><i></i><i></i><i></i><i></i></div></section>`,
      )
      .join("");
    return `<div class="ss-report" id="${row.id}"${pop(row)} data-scroll-dur="${row.scrollSeconds || 5}">
      <div class="ss-pages">
        <section class="ss-cover"><p class="ss-kicker">${esc(row.kicker || "REPORT")}</p><h3>${esc(row.title)}</h3>${row.subtitle ? `<p class="ss-cover-sub">${esc(row.subtitle)}</p>` : ""}</section>
        ${sections}
      </div></div>`;
  },
};
