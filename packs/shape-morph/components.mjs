// shape-morph components: storyboard row → an MG engine canvas (engine/10-scenes.js draws it on hf-seek).
// The canvas spans its chapter; the hero enters as the shape the previous chapter ended on and lands each beat
// on its `at`. Chain-layout rows fill the top panel (1080 × 1100); `wipe` fills the whole frame.
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const PANEL = 1100;
const mg = (scene, row, h) =>
  `<canvas class="mg sm" id="${row.id}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}" style="height:${h}px"></canvas>`;

export const components = {
  // chain: the hero morphs through icons named by the speaker. {items[{icon, label, at}]}
  morph: (row) => mg("smMorph", { ...row, type: "morph" }, PANEL),
  // full: colour-field chapter card. {icon, text, sub?, at, subAt?}
  wipe: (row) => mg("smWipe", { ...row, type: "wipe" }, 1920),
  // chain: a number/word the speaker said, built out of the hero circle. {value, label?, at}
  stat: (row) => mg("smStat", { ...row, type: "stat" }, PANEL),
};
