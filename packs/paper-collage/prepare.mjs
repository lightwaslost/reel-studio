// Runs from pipeline/build.mjs (after components render, so it only warms the cache for the next build; components.mjs
// makes a missing cut-out itself): background removal for `cutout` rows, so their
// halftone stickers follow the object's silhouette. Cached in projects/<slug>/media/cutouts/<image name>.png.
// Rows with shape "rect" keep the photo (a clipped rectangle with a white border).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { projectDir, readJson } from "../../pipeline/lib/util.mjs";

const slug = process.argv[2];
const dir = projectDir(slug);
const sb = readJson(path.join(dir, "storyboard.json"));
const ledger = fs.existsSync(path.join(dir, "assets.json")) ? readJson(path.join(dir, "assets.json")).items : [];
const out = path.join(dir, "media", "cutouts");
fs.mkdirSync(out, { recursive: true });
for (const ch of sb.chapters)
  for (const row of ch.rows) {
    if (row.type !== "cutout" || row.shape === "rect" || !row.asset) continue;
    const item = ledger.find((x) => x.id === row.asset);
    if (!item?.path) continue;
    const src = path.join(dir, item.path);
    const png = path.join(out, `${path.basename(src).replace(/\.\w+$/, "")}.png`);
    if (fs.existsSync(png)) continue;
    try {
      execFileSync("npx", ["--yes", "hyperframes@0.8.124", "remove-background", src, "-o", png], { stdio: ["ignore", "ignore", "ignore"] });
      console.log(`cutout ${row.id}: ${path.basename(png)}`);
    } catch (e) {
      console.warn(`⚠ cutout ${row.id}: background removal failed (${e.message.split("\n")[0]}) — using the photo as a clipped rectangle`);
    }
  }
