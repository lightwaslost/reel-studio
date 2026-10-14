// pixel-quest components: storyboard row → an MG engine canvas (engine/10-scenes.js draws it on hf-seek).
// Each canvas spans its chapter's window; the scene opens at the chapter start and lands its key moment on the
// row's `at`. Split rows fill the top panel (1080 × 1062); `scene` fills the whole frame (full layout).
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const PANEL = 1062; // 177 pixel rows × 6
const mg = (scene, row, h) =>
  `<canvas class="mg px" id="${row.id}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" style="height:${h}px"></canvas>`;

export const components = {
  // full layout: the hero runs through the world, the title lands on `at`. {text, sub?, time?, at?, powerOn?,
  //   chain?[{text, at}], breakAt?, breakIndex?, breakText?}  (chain: tiles linked by a cable; breakAt knocks one out)
  scene: (row) => mg("pxScene", row, 1920),
  // split: quest log; each item types in on its `at` and gets ticked. {title?, items[{text, at}], time?}
  quest: (row) => mg("pxQuest", row, PANEL),
  // split (or full with `full: true`, e.g. the CTA): a number/word the speaker said drops in with LEVEL UP.
  // {value, label?, at, time?, full?, powerOff?}
  levelup: (row) => mg("pxLevelup", row, row.full ? 1920 : PANEL),
  // split: chest opens on `at`, ITEM GET! + the name. {name, label?, at, time?}
  item: (row) => mg("pxItem", row, PANEL),
};
