// cel-boil components: storyboard row → an MG engine canvas (engine/10-scenes.js draws it on hf-seek).
// The canvas spans its chapter's window; its height comes from the chapter's layout (compose.mjs tags the chapter:
// split = 1080 × 1080 panel on top, full = 1080 × 1920).
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mg = (scene, row) => `<canvas class="mg cel" id="${row.id}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}"></canvas>`;

export const components = {
  doodle: (row) => mg("celDoodle", row), // {icon, text, sub?, at}
  title: (row) => mg("celTitle", row), //   {text, sub?, at}
  burst: (row) => mg("celBurst", row), //   {value, label?, at}
  poof: (row) => mg("celPoof", row), //     {at} — layer it over another row for a cloud transition
};
