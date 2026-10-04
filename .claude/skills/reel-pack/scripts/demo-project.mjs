// Create projects/<demo>-<pack>/ from an already-cut demo project, so a new pack can be rendered on the
// same clip as every other pack (the gallery compares styles on identical footage).
// usage: node .claude/skills/reel-pack/scripts/demo-project.mjs <pack> [--demo chips-supply-chain]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const args = process.argv.slice(2);
const pack = args[0];
const demo = args.includes("--demo") ? args[args.indexOf("--demo") + 1] : "chips-supply-chain";
if (!pack) {
  console.error("usage: demo-project.mjs <pack> [--demo <slug>]");
  process.exit(1);
}
const src = path.join(ROOT, "projects", demo);
const slug = `${demo}-${pack}`;
const dest = path.join(ROOT, "projects", slug);
fs.mkdirSync(dest, { recursive: true });
for (const f of ["media", "transcript", "cuts.json", "edits.json", "brief.json", "notes.json"]) {
  const p = path.join(src, f);
  if (fs.existsSync(p)) fs.cpSync(p, path.join(dest, f), { recursive: true });
}
const state = JSON.parse(fs.readFileSync(path.join(src, "state.json"), "utf8"));
const keep = ["ingest", "transcribe", "roughcut"];
const next = {
  ...state,
  slug,
  pack,
  review: undefined,
  stages: Object.fromEntries(Object.entries(state.stages || {}).filter(([k]) => keep.includes(k))),
};
fs.writeFileSync(path.join(dest, "state.json"), JSON.stringify(next, null, 2) + "\n");
console.log(`projects/${slug}/ ready (from ${demo}): write storyboard.json, then assets → build → check → stills → render`);
