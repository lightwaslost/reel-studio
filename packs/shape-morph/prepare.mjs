// shape-morph prepare — `node packs/shape-morph/prepare.mjs <slug>` (run by pipeline/build.mjs before compose): every icon a storyboard names must exist in
// engine/assets/icons/. Missing ones are fetched once from Phosphor Icons (fill weight, MIT — LICENSE alongside)
// and kept in the pack, so the vendored set grows with use and builds stay offline afterwards.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { projectDir, readJson } from "../../pipeline/lib/util.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ICONS = path.join(HERE, "engine", "assets", "icons");
const PHOSPHOR = "https://unpkg.com/@phosphor-icons/core@2.1.1/assets/fill";

async function prepare(sb) {
  const names = new Set();
  for (const ch of sb.chapters) for (const row of ch.rows) {
    if (row.icon) names.add(row.icon);
    for (const it of row.items || []) if (it.icon) names.add(it.icon);
  }
  for (const n of names) {
    if (!/^[a-z0-9-]+$/.test(n)) throw new Error(`icon "${n}": use a Phosphor icon name (kebab-case, e.g. "globe-hemisphere-east")`);
    const f = path.join(ICONS, `${n}.svg`);
    if (fs.existsSync(f)) continue;
    const r = await fetch(`${PHOSPHOR}/${n}-fill.svg`);
    if (!r.ok) throw new Error(`icon "${n}": not in Phosphor (${r.status}) — pick another name from phosphoricons.com`);
    fs.writeFileSync(f, await r.text());
    console.log(`shape-morph: fetched icon ${n} (Phosphor, MIT)`);
  }
}

await prepare(readJson(path.join(projectDir(process.argv[2]), "storyboard.json")));
