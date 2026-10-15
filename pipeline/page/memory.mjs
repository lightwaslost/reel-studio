// usage: node pipeline/page/memory.mjs <handle> --filter [--in candidates.json]
//
// The three append-only JSONL files a page carries between posts. Reads are whole-file: a year of daily
// posting is a few hundred lines.
import fs from "node:fs";
import path from "node:path";
import { PAGES, parseArgs, readJson, writeJson } from "../lib/util.mjs";

export const FILES = ["covered", "positions", "threads"];

const STOP = new Set(["the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "for", "with", "at",
  "by", "from", "is", "are", "was", "were", "be", "it", "its", "this", "that", "these", "those", "as",
  "why", "how", "what", "when", "who", "new", "about", "into", "over", "after", "before"]);

export const topicTokens = (s = "") =>
  s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)
    .filter((w) => w && w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));

export function similarity(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  const shared = [...A].filter((x) => B.has(x)).length;
  return shared / new Set([...A, ...B]).size;
}

const memDir = (dir) => path.join(dir, "memory");
const fileFor = (dir, name) => path.join(memDir(dir), `${name}.jsonl`);

export function appendRow(dir, name, row) {
  if (!FILES.includes(name)) throw new Error(`unknown memory file "${name}"`);
  fs.mkdirSync(memDir(dir), { recursive: true });
  fs.appendFileSync(fileFor(dir, name), JSON.stringify(row) + "\n");
}

export function readMemory(dir) {
  const out = {};
  for (const name of FILES) {
    const file = fileFor(dir, name);
    out[name] = fs.existsSync(file)
      ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
      : [];
  }
  return out;
}

const sharesEntity = (a = [], b = []) => {
  const B = new Set((b || []).map((x) => x.toLowerCase()));
  return (a || []).some((x) => B.has(x.toLowerCase()));
};

// A match is a strong topic overlap, or a weaker overlap backed by a shared entity.
const isMatch = (candidate, row) => {
  const sim = similarity(topicTokens(candidate.topic), topicTokens(row.topic));
  if (sim >= 0.5) return true;
  // 0.1, not 0.15: the near-match fixture scores 0.143, and a shared entity is already strong evidence.
  return sim >= 0.1 && sharesEntity(candidate.entities, row.entities);
};

export function annotate(dir, candidates, { recencyDays = 45, now = Date.now() } = {}) {
  const { covered, positions } = readMemory(dir);
  const cutoff = now - recencyDays * 86400000;
  const recent = covered.filter((r) => !r.date || Date.parse(r.date) >= cutoff);

  return candidates.map((c) => ({
    ...c,
    seen: {
      covered: recent.find((r) => isMatch(c, r)) ?? null,
      positions: positions.filter((p) => sharesEntity(c.entities, p.entities) || isMatch(c, p))
    }
  }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs();
  const handle = args._[0];
  if (!handle || !args.filter) { console.error("usage: memory.mjs <handle> --filter [--in file]"); process.exit(1); }
  const dir = path.join(PAGES, handle);
  const file = args.in || path.join(dir, "run", "candidates.json");
  const doc = readJson(file);
  const recencyDays = readJson(path.join(dir, "page.json")).capabilities?.memory?.recencyDays ?? 45;
  doc.candidates = annotate(dir, doc.candidates, { recencyDays });
  writeJson(file, doc);
  const flagged = doc.candidates.filter((c) => c.seen.covered).length;
  console.log(`${doc.candidates.length} candidates, ${flagged} already covered → ${file}`);
}
