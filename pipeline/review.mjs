// Generate the creator review page (a Claude Artifact) for the project's current gate.
// usage: node pipeline/review.mjs <slug> [--gate g0|g1|g2|g3] [--round n]
//
// Writes projects/<slug>/review/index.html plus the files it references (stills/, preview.mp4)
// and prints the Artifact publish call. Creator input lives in the artifact's db:
//   gates/g1 { mode, answers{}, notes{id: accept|ignore}, toggled[wordIdx], approvedRound }
//   gates/g2 { beats{rowId: {status: ok|change, comment}}, approvedRound }
//   gates/g3 { approvedRound }      comments/<id> { t, text, round, resolved }
import fs from "node:fs";
import path from "node:path";
import { loadBrand, loadPack, loadState, parseArgs, projectDir, readJson, round, saveState } from "./lib/util.mjs";
import { interview } from "./review/interview.mjs";

const args = parseArgs();
const slug = args._[0];
const state = loadState(slug);
const dir = projectDir(slug);
const brand = loadBrand(state.creator);
const out = path.join(dir, "review");
fs.mkdirSync(out, { recursive: true });

const gate = args.gate || state.review?.gate || "g1";
const rounds = { g0: 1, g1: 1, g2: 1, g3: 1, ...(state.review?.rounds || {}) };
if (args.round) rounds[gate] = Number(args.round);

const words = readJson(path.join(dir, "transcript", "words.json"));
const cuts = readJson(path.join(dir, "cuts.json"));
const editsFile = path.join(dir, "edits.json");
const edits = fs.existsSync(editsFile) ? readJson(editsFile) : {};
const removed = new Map(cuts.removed.map((r) => [r.i, r.reason]));
for (const [k, t] of Object.entries(edits.fix || {})) if (words[k]) words[k].text = t;

// Transcript grouped into sentences, times on the SOURCE timeline (that's what the cut list edits).
const transcript = [];
let cur = null;
for (const w of words) {
  if (!cur) transcript.push((cur = { start: round(w.start, 2), words: [] }));
  cur.words.push({ i: w.i, t: w.text, removed: removed.get(w.i) || null });
  if (/[.?!]$/.test(w.text)) cur = null;
}

const read = (f, fallback) => (fs.existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : fallback);
const brief = read("brief.json", { summary: "", structure: [], entities: {} });
const notes = read("notes.json", []);

const packName = state.pack || brand.defaultPack;
const pack = loadPack(packName);
const data = {
  slug,
  title: brief.title || state.title || slug,
  creator: brand.name,
  // Until G0 is decided the style is still open.
  packLabel: fs.existsSync(path.join(dir, "review", "direction.json")) && !state.direction?.pick ? "not picked yet" : pack.label,
  gate,
  round: rounds,
  duration: cuts.cutDuration,
  sourceDuration: state.media.duration,
  targetLength: state.targetLength || null,
  brief: { summary: brief.summary, structure: brief.structure, entities: brief.entities },
  interview: interview(state, brand),
  notes,
  transcript,
  cut: { segments: cuts.segments.length, maxGap: cuts.maxGap },
  beats: null,
  preview: null,
  assets: null,
  direction: null,
};

const files = {};
// G0 · direction board (pipeline/direction.mjs). Stays on the page after it is approved, as the record of the pick.
const board = read("review/direction.json", null);
if (board) {
  data.direction = board;
  for (const d of board.directions) {
    for (const s of d.stills) files[s.file] = path.join(out, s.file);
    if (d.loop) files[d.loop] = path.join(out, d.loop);
  }
}
if (gate === "g0" && !board) throw new Error("No direction board yet — write direction/plan.json and run node pipeline/direction.mjs first");
if (gate === "g2" || gate === "g3") {
  const stills = read("review/stills.json", null);
  if (!stills) throw new Error("No stills yet — run node pipeline/stills.mjs first");
  data.beats = stills.beats;
  for (const b of stills.beats) if (b.still) files[b.still] = path.join(out, b.still);
}
if (gate === "g2" || gate === "g3") {
  const ledger = read("assets.json", { items: [] }).items;
  const audioPlan = read("audio.json", { sfx: [], music: null });
  data.assets = {
    items: ledger.map((x) => ({ type: x.type, name: x.name || x.description || x.intent || x.prompt || x.id.replace(/^\w+:/, ""), source: x.source, url: x.url || null, license: x.license || null })),
    sfxCount: audioPlan.sfx.length,
    music: audioPlan.music ? audioPlan.music.intent : null,
  };
}
if (gate === "g3") {
  const prev = path.join(dir, "out", "preview.mp4");
  if (!fs.existsSync(prev)) throw new Error("No preview yet — run node pipeline/render.mjs <slug> --preview");
  fs.copyFileSync(prev, path.join(out, "preview.mp4"));
  data.preview = "preview.mp4";
  files["preview.mp4"] = path.join(out, "preview.mp4");
}

const template = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "review", "template.html"), "utf8");
const json = JSON.stringify(data).replace(/</g, "\\u003c");
const pageTitle = `${data.title} review`.replace(/[<>&]/g, "");
fs.writeFileSync(path.join(out, "index.html"), template.replace("__TITLE__", pageTitle).replace("__DATA__", () => json));

saveState(slug, { review: { ...(state.review || {}), gate, rounds } });
const rel = (p) => path.relative(process.cwd(), p);
console.log(
  JSON.stringify(
    {
      // absolute, so the publish works from any working directory
      file_path: path.join(out, "index.html"),
      files: Object.fromEntries(Object.entries(files)),
      url: state.review?.url || null,
      gate,
      round: rounds[gate],
    },
    null,
    2,
  ),
);
