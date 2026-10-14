// Asset library CLI (see pipeline/lib/library.mjs).
//
//   node pipeline/library.mjs search <kind> "<query>" [--n 30] [--tags a,b] [--video]   Pinterest search → library
//   node pipeline/library.mjs pin <kind> <pin-url|id>... [--tags a,b] [--video]          specific pins
//   node pipeline/library.mjs board <kind> <board-url> [--n 100] [--tags a,b]            a whole board
//   node pipeline/library.mjs file <kind> <path>... [--tags a,b] [--licence own|cc0|…]   local files
//   node pipeline/library.mjs sheet [kind] [--tag x] [--out f.jpg]                       contact sheet to review
//   node pipeline/library.mjs reject <id>...          hide from find() (kept on disk)
//   node pipeline/library.mjs tag <id> <tags,…> [--poses a,b] [--rating 1]
//   node pipeline/library.mjs find <kind> "<query>" [--n 5]
//   node pipeline/library.mjs stats
//
// kinds: background | texture | object | hand | figure | shape | clip (green-screen video → alpha WebM).
import path from "node:path";
import { KINDS, addAsset, assetPath, find, loadIndex, pinterestBoard, pinterestPin, pinterestSearch, saveIndex, saveRecord, updateAsset } from "./lib/library.mjs";
import { LIB, parseArgs, run } from "./lib/util.mjs";

const args = parseArgs();
const [cmd, ...rest] = args._;
const tags = args.tags ? String(args.tags).split(",").map((s) => s.trim()) : [];
const prefer = args.video ? "video" : "auto";

async function ingest(kind, pins, query = "") {
  let ok = 0, skip = 0, fail = 0;
  for (const pin of pins) {
    if (kind === "clip" && !pin.video) { skip++; continue; }
    try {
      const { rec, skipped } = await addAsset({ kind, pin, tags, query, prefer, force: !!args.force });
      if (skipped) skip++;
      else { ok++; console.log(`+ ${rec.id}  ${rec.w}x${rec.h}${rec.method ? " " + rec.method : ""}${rec.bw ? " bw" : ""}  ${rec.tags.slice(0, 6).join(" ")}`); }
    } catch (e) {
      fail++;
      console.warn(`! ${pin.id}: ${e.message.split("\n")[0]}`);
    }
  }
  console.log(`${kind}: ${ok} added, ${skip} skipped, ${fail} failed`);
}

function needKind(k) {
  if (!KINDS.includes(k)) throw new Error(`kind must be one of ${KINDS.join(", ")}`);
  return k;
}

switch (cmd) {
  case "search": {
    const [kind, query] = rest;
    const pins = await pinterestSearch(query, { n: Number(args.n || 30) });
    await ingest(needKind(kind), pins, query);
    break;
  }
  case "pin": {
    const [kind, ...ids] = rest;
    const pins = [];
    for (const id of ids) pins.push(await pinterestPin(id));
    await ingest(needKind(kind), pins);
    break;
  }
  case "board": {
    const [kind, url] = rest;
    await ingest(needKind(kind), await pinterestBoard(url, { n: Number(args.n || 100) }));
    break;
  }
  case "file": {
    const [kind, ...files] = rest;
    for (const f of files) {
      const { rec } = await addAsset({ kind: needKind(kind), file: path.resolve(f), tags, licence: args.licence || "own", force: !!args.force });
      console.log(`+ ${rec.id}  ${rec.w}x${rec.h}`);
    }
    break;
  }
  case "sheet": {
    const [kind] = rest;
    const items = loadIndex().items.filter((r) => (!kind || r.kind === kind) && (!args.tag || r.tags.includes(args.tag)) && (args.all || !r.rejected));
    const out = path.resolve(args.out || path.join(LIB, "assets", `_sheet-${kind || "all"}.jpg`));
    const py = path.join(LIB, ".venv-cutout", "bin", "python");
    const helper = new URL("./lib/cutout.py", import.meta.url).pathname;
    const files = items.map((r) => `${r.id.replace(/^\w+-pin/, "")}=${r.kind === "clip" ? assetPath(r).replace(/\.webm$/, ".poster.png") : assetPath(r)}`);
    run(py, [helper, "sheet", out, String(args.cols || 8), ...files]);
    console.log(`${items.length} assets → ${out}`);
    break;
  }
  case "reject":
    for (const id of rest) updateAsset(id, { rejected: true });
    console.log(`rejected ${rest.length}`);
    break;
  case "tag": {
    const [id, t] = rest;
    const r = loadIndex().items.find((x) => x.id === id);
    const patch = { tags: [...new Set([...(r?.tags || []), ...(t || "").split(",").filter(Boolean)])] };
    if (args.poses) patch.poses = String(args.poses).split(",");
    if (args.rating) patch.rating = Number(args.rating);
    console.log(updateAsset(id, patch));
    break;
  }
  case "find": {
    const [kind, query] = rest;
    for (const r of find(kind, query, { n: Number(args.n || 5) })) console.log(r.id, r.tags.join(" "), assetPath(r));
    break;
  }
  case "index":
    saveIndex();
    console.log("index.json written");
    break;
  case "stats": {
    const items = loadIndex().items;
    saveIndex({ items: [...items] });
    for (const k of KINDS) {
      const ks = items.filter((r) => r.kind === k);
      console.log(`${k.padEnd(11)} ${String(ks.filter((r) => !r.rejected).length).padStart(4)} ok  ${ks.filter((r) => r.rejected).length} rejected  ${ks.filter((r) => r.licence === "unverified").length} unverified`);
    }
    break;
  }
  default:
    console.log("usage: library.mjs search|pin|board|file|sheet|reject|tag|find|stats (see header)");
}
