// Scaffold packs/<name>/ from the working template (two layouts, five components, compose-kit based).
// usage: node .claude/skills/reel-pack/scripts/new-pack.mjs <name> --label "Readable name" [--creator "Who"] [--reference "Who / series"]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../../..");
const argv = process.argv.slice(2);
const name = argv[0];
const opt = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i > 0 ? argv[i + 1] : d;
};
if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
  console.error("usage: new-pack.mjs <kebab-name> --label \"Readable name\" [--creator …] [--reference …]");
  process.exit(1);
}
const dest = path.join(ROOT, "packs", name);
if (fs.existsSync(dest)) {
  console.error(`packs/${name} already exists`);
  process.exit(1);
}
const vars = {
  __NAME__: name,
  __LABEL__: opt("label", name.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())),
  __CREATOR__: opt("creator", "Unknown"),
  __REFERENCE__: opt("reference", opt("creator", "reference reels")),
  __ONE_LINE_LOOK__: "(fill in after analysis)",
};
const src = path.join(HERE, "..", "assets", "pack-template");
fs.cpSync(src, dest, { recursive: true });
for (const f of fs.readdirSync(dest)) {
  const p = path.join(dest, f);
  if (!fs.statSync(p).isFile()) continue;
  let s = fs.readFileSync(p, "utf8");
  for (const [k, v] of Object.entries(vars)) s = s.split(k).join(v);
  fs.writeFileSync(p, s);
}
console.log(`packs/${name}/ created: ${fs.readdirSync(dest).join(", ")}`);
console.log("next: fetch fonts (scripts/fetch-font.mjs), set theme/layout in pack.json, add components, fill REFERENCE.md");
