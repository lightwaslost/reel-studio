// Download an OFL font family (latin woff2, chosen weights) into packs/<pack>/fonts/ and register it in
// pack.json → fonts.<role>. Source: Fontsource CDN (Google Fonts families).
// usage: node .claude/skills/reel-pack/scripts/fetch-font.mjs <pack> "<Family Name>" <role> <weight…> [--italic]
//   e.g. fetch-font.mjs editorial-broll "Instrument Serif" emphasis 400 --italic
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const args = process.argv.slice(2);
const italic = args.includes("--italic");
const [pack, family, role, ...weights] = args.filter((a) => a !== "--italic");
if (!pack || !family || !role || !weights.length) {
  console.error('usage: fetch-font.mjs <pack> "<Family>" <role> <weight…> [--italic]');
  process.exit(1);
}
const packDir = path.join(ROOT, "packs", pack);
const pj = path.join(packDir, "pack.json");
const slug = family.toLowerCase().replace(/\s+/g, "-");
const style = italic ? "italic" : "normal";
fs.mkdirSync(path.join(packDir, "fonts"), { recursive: true });

const files = {};
for (const w of weights) {
  const url = `https://cdn.jsdelivr.net/fontsource/fonts/${slug}@latest/latin-${w}-${style}.woff2`;
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`✗ ${family} ${w} ${style}: HTTP ${res.status} (${url})`);
    continue;
  }
  const rel = `fonts/${family.replace(/\s+/g, "")}-${w}${italic ? "i" : ""}.woff2`;
  fs.writeFileSync(path.join(packDir, rel), Buffer.from(await res.arrayBuffer()));
  files[w] = rel;
  console.log(`✓ ${rel}`);
}
if (!Object.keys(files).length) process.exit(1);
const json = JSON.parse(fs.readFileSync(pj, "utf8"));
json.fonts = json.fonts || {};
json.fonts[role] = { family, style, files: { ...(json.fonts[role]?.files || {}), ...files } };
fs.writeFileSync(pj, JSON.stringify(json, null, 2) + "\n");
console.log(`pack.json → fonts.${role} = ${family}`);
