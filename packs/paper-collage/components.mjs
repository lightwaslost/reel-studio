// paper-collage components: storyboard row → an MG engine canvas (engine/10-scenes.js draws it on hf-seek).
// Every canvas is full frame and transparent; the scene places its piece in the chapter layout's `zone`, slaps it
// onto the page on the row's `at` and lifts it off at the chapter's end.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { projectDir } from "../../pipeline/lib/util.mjs";

const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const mg = (scene, row) => `<canvas class="mg pc" id="${row.id}" data-mg-scene="${scene}" data-mg-row="${esc(JSON.stringify(row))}"></canvas>`;

// Background removal for this image (cached in media/cutouts/), copied into the build. build.mjs renders
// components before it runs prepare.mjs, so the cut-out is made here on first use; prepare.mjs only warms the cache.
// The browser decides per image (engine/10-scenes.js): silhouette, white-background key, or the clipped photo.
function cutoutSrc(row, ctx) {
  const photo = ctx.asset(row.asset);
  if (!photo || row.shape === "rect") return { src: photo, photo };
  const dir = projectDir(process.argv[2]);
  const name = path.basename(photo).replace(/\.\w+$/, "");
  const png = path.join(dir, "media", "cutouts", `${name}.png`);
  if (!fs.existsSync(png)) {
    fs.mkdirSync(path.dirname(png), { recursive: true });
    try {
      execFileSync("npx", ["--yes", "hyperframes@0.8.124", "remove-background", path.join(dir, "build", photo), "-o", png], { stdio: ["ignore", "ignore", "ignore"] });
    } catch {
      return { src: photo, photo };
    }
  }
  fs.copyFileSync(png, path.join(dir, "build", "assets", "media", `cut-${name}.png`));
  return { src: `assets/media/cut-${name}.png`, photo };
}

export const components = {
  // halftone sticker with a scissor rim. {query|prompt|file, label?, w?, x?, y?, rot?, at, shape? 'rect'}
  cutout: (row, ctx) => mg("pcCutout", { ...row, ...cutoutSrc(row, ctx) }),
  // constructivist ransom-word headline on a red bar. {text, at, y?, page? 'red'}
  headline: (row) => mg("pcHeadline", row),
  // newsprint scrap with the speaker's sentence, phrases highlighted on their `at`. {text, label?, marks[{phrase, at}], at, y?}
  clipping: (row) => mg("pcClipping", row),
  // the engraved manicule slides in and taps a point. {x, y, from? 'left'|'right', at}
  hand: (row) => mg("pcHand", row),
};
