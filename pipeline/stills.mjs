// G2 support: one rendered still per storyboard row, plus the beat sheet the review page shows.
// usage: node pipeline/stills.mjs <slug>          (run after build.mjs)
// Output: projects/<slug>/review/stills/*.jpg + review/stills.json
import fs from "node:fs";
import path from "node:path";
import { loadState, parseArgs, projectDir, readJson, round, run, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const slug = args._[0];
loadState(slug);
const dir = projectDir(slug);
const sb = readJson(path.join(dir, "storyboard.json"));
const words = readJson(path.join(dir, "transcript", "words_cut.json"));
const build = path.join(dir, "build");
const stillsDir = path.join(dir, "review", "stills");
fs.rmSync(stillsDir, { recursive: true, force: true });
fs.mkdirSync(stillsDir, { recursive: true });

// The ids build.mjs assigns, reproduced so feedback maps back onto storyboard rows.
const beats = [];
sb.chapters.forEach((ch, c) => {
  const chId = ch.id || `ch${c + 1}`;
  const chTitle = ch.rows.find((r) => r.type === "title")?.text || chId;
  ch.rows.forEach((row, r) => {
    const id = row.id || `${chId}-r${r + 1}`;
    const times = [row.at, ...subLists(row).flatMap((k) => row[k].map((i) => i.at ?? row.at))].filter((t) => Number.isFinite(t));
    // Static rows (no timestamps) are on screen from the chapter start.
    const first = times.length ? Math.min(...times) : ch.start;
    const last = times.length ? Math.max(...times) : ch.start;
    // Capture just after the row's last element has landed, before the row (or its chapter) leaves.
    const leaves = Math.min(ch.end, row.out ?? Infinity);
    // row.shot pins the capture time (e.g. after a list finishes typing); otherwise just after the last element lands.
    const shot = Number.isFinite(row.shot) ? row.shot : Math.max(first, Math.min(last + 0.6, leaves - 0.05));
    beats.push({
      id,
      chapter: chId,
      chapterTitle: chTitle,
      chapterStart: ch.start,
      t: round(first, 2),
      shot: round(shot, 2),
      what: describe(row),
      line: lineAt(first),
      source: row.source || (row.items || []).map((i) => i.source).filter(Boolean).join(" · ") || null,
    });
  });
});

const at = beats.map((b) => b.shot).join(",");
const snapDir = path.join(build, "snapshots");
fs.rmSync(snapDir, { recursive: true, force: true });
run("npx", ["--yes", "hyperframes@0.8.124", "snapshot", "--at", at, "--no-end"], { cwd: build });
const shots = fs
  .readdirSync(snapDir)
  .filter((f) => /^frame-\d+-at-.*\.png$/.test(f))
  .sort((a, b) => Number(a.match(/frame-(\d+)/)[1]) - Number(b.match(/frame-(\d+)/)[1]));
if (shots.length !== beats.length) throw new Error(`expected ${beats.length} snapshots, got ${shots.length}`);

beats.forEach((b, k) => {
  const name = `stills/${String(k + 1).padStart(2, "0")}-${b.id}.jpg`;
  run("ffmpeg", ["-y", "-v", "error", "-i", path.join(snapDir, shots[k]), "-vf", "scale=360:640", "-q:v", "4", path.join(dir, "review", name)]);
  b.still = name;
});

writeJson(path.join(dir, "review", "stills.json"), { generatedAt: new Date().toISOString(), beats });
console.log(`${beats.length} stills → ${stillsDir}`);

function lineAt(t) {
  // The sentence being spoken when the beat lands.
  let k = words.findIndex((w) => w.end > t);
  if (k < 0) k = words.length - 1;
  let a = k;
  while (a > 0 && !/[.?!]$/.test(words[a - 1].text)) a--;
  let b = k;
  while (b < words.length - 1 && !/[.?!]$/.test(words[b].text)) b++;
  return words
    .slice(a, b + 1)
    .map((w) => w.text)
    .join(" ");
}

function describe(row) {
  const names = (xs, f) => xs.map(f).join(", ");
  switch (row.type) {
    case "title": return `Section title: “${row.text}”`;
    case "pills": return `Number pills: ${names(row.items, (i) => `${i.value}${i.label ? ` (${i.label})` : ""}`)}`;
    case "ledger": return `${row.label} row with ${names(row.chips || [], (c) => c.text)}`;
    case "logos": return `Logo cards: ${names(row.items, (i) => i.name)}`;
    case "bars": return `Bar chart${row.title ? ` “${row.title}”` : ""}: ${names(row.items, (i) => `${i.label} ${i.display ?? i.value}`)}`;
    case "map": return `Map lighting up ${names(row.countries, (c) => c.name)}`;
    case "countUp": return `Counter to ${row.prefix || ""}${row.to}${row.suffix || ""}${row.label ? ` (${row.label})` : ""}`;
    case "callout": return `Callout: “${row.text}”`;
    case "image": return `Image: ${row.caption || row.prompt || row.query || row.file}`;
    case "steps": return `Chain: ${names(row.items, (i) => i.label.replace(/­/g, ""))}`;
    default: return row.type;
  }
}

// Every array-of-objects field on a row is a timed sub-list (items, chips, countries, cards, …).
function subLists(row) {
  return Object.keys(row).filter((k) => Array.isArray(row[k]) && row[k].length && typeof row[k][0] === "object" && !Array.isArray(row[k][0]));
}
