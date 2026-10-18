// collage-camera: write the camera's whooshes into a storyboard (storyboard.audio.sfx), from the same camera plan
// the build uses (camplan.mjs), so every move is heard where it is seen. Idempotent: replaces the cues it wrote
// before (marked "cam": true). Run after editing chapters / `cam` keys, then `node pipeline/assets.mjs <slug>`.
//   node packs/collage-camera/tools/cam-sfx.mjs <slug> [--dry]
//   pull-back → dive (deep, quiet) · dive → dive peaking as it breaks through · pan / whip / cut / footage going big → nothing
import fs from "node:fs";
import path from "node:path";
import { layoutTimeline } from "../../../pipeline/lib/compose-kit.mjs";
import { planCamera } from "../camplan.mjs";

const slug = process.argv[2];
if (!slug) { console.error("usage: node packs/collage-camera/tools/cam-sfx.mjs <slug> [--dry]"); process.exit(1); }
const dir = path.resolve(new URL("../../../projects/", import.meta.url).pathname, slug);
const sbFile = path.join(dir, "storyboard.json");
const sb = JSON.parse(fs.readFileSync(sbFile, "utf8"));
const pack = JSON.parse(fs.readFileSync(new URL("../pack.json", import.meta.url), "utf8"));
const D = Math.round(JSON.parse(fs.readFileSync(path.join(dir, "cuts.json"), "utf8")).cutDuration * 100) / 100;
const { layoutAt } = layoutTimeline({ sb, D }, pack.layoutDefaults);
const plan = planCamera(sb, D, layoutAt, pack.layout.layouts);

const r2 = (x) => Math.round(x * 100) / 100;
const cues = [];
for (const m of plan.moves) {
  // small moves (pan, whip, cut) stay silent — a whoosh every few seconds read as loud and busy (creator, 2026-10-18)
  if (m.kind === "pull") cues.push({ at: r2((m.t0 + m.t1) / 2), key: "dive" });
  if (m.kind === "dive") cues.push({ at: r2(m.t1 - 0.06), key: "dive" });
}
const kept = (sb.audio?.sfx || []).filter((c) => !c.cam);
sb.audio = { ...(sb.audio || {}), sfx: [...kept, ...cues.map((c) => ({ ...c, cam: true }))].sort((a, b) => a.at - b.at) };
console.log(`camera: ${plan.cells.length} cells, ${plan.moves.length} moves (${plan.moves.map((m) => `${m.kind}@${m.at}`).join(", ")}), ${plan.bigs.length} big footage, ${plan.rests.length} rests`);
console.log(`sfx: ${cues.length} camera cues written`);
if (!process.argv.includes("--dry")) fs.writeFileSync(sbFile, JSON.stringify(sb, null, 2));
