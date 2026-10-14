// archive-doc components: canonical content blocks (pipeline/lib/blocks.mjs) → one full-frame engine canvas each.
// The row says WHAT (the companies, photo, words the speaker said); engine/10-scenes.js draws it as a documentary on
// film paper. Each canvas spans its chapter's window.
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mg = (scene, row) => `<canvas class="mg ad" id="${row.id || ""}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}"></canvas>`;

export const components = {
  // Logos: {words?[{w, at}], items[{name, label?, sub?, at, wikidata?, domain?}]} — real logos as ink impressions.
  logos: (row, ctx) => mg("adLogos", { ...row, items: row.items.map((it) => ({ ...it, src: ctx.logo(it) || null })) }),
  // Compare, THEN vs NOW: {mode: "thenNow", now: {label, chips[{text, at}]}, query|file (the NOW photo), cutAt, title, items[{text, at}]}
  boxes: (row, ctx) => mg("adThenNow", { ...row, now: { ...(row.now || {}), src: ctx.asset(row.asset) } }),
  // Stamp: {words?[{w, at}], text, sub?, at}
  stamp: (row) => mg("adStamp", row),
  // Photo: {query|file, at?, caption?, crashAt?, focus?, isolate?{at,u,v,r}, note?{text, at, pos, tip}}
  image: (row, ctx) => mg("adPhoto", { ...row, src: ctx.asset(row.asset) }),
};
