// Asset library for engine packs (collage worlds): backgrounds, textures, cut-out objects, hands, shapes and
// green-screen clips, sourced from Pinterest (search / pin / board), local files or image generation.
//
//   library/assets/index.json            one record per asset (kind, tags, source, licence, size, alpha, …)
//   library/assets/<kind>/<id>.<ext>      the processed file: cut-outs are trimmed RGBA PNGs, clips are
//                                         VP9 WebM with alpha, backgrounds are 1080-wide cover crops
//   library/assets/_src/<id>.<ext>        the original download (kept so processing can be redone)
//
// Every record keeps its provenance. Pinterest assets are `licence: "unverified"`: re-uploads whose owner is
// unknown; fine for drafts and review, check before publishing (`find(..., {licensed: true})` skips them).
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { LIB, ffprobeJson, readJson, run, writeJson } from "./util.mjs";

export const ASSETS = path.join(LIB, "assets");
const INDEX = path.join(ASSETS, "index.json");
const PY = path.join(LIB, ".venv-cutout", "bin", "python");
const CUTOUT_PY = path.join(path.dirname(new URL(import.meta.url).pathname), "cutout.py");
export const KINDS = ["background", "texture", "object", "hand", "figure", "shape", "clip"];
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36";

// ---------- index ----------
// One sidecar JSON per asset (<kind>/<id>.json) so parallel imports never clobber each other;
// index.json is a snapshot written by `library.mjs index` / `stats` for git and quick reading.
export function loadIndex() {
  const items = [];
  for (const k of KINDS) {
    const dir = path.join(ASSETS, k);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) if (f.endsWith(".json")) items.push(readJson(path.join(dir, f)));
  }
  return { items };
}
export function saveRecord(rec) {
  writeJson(path.join(ASSETS, rec.kind, `${rec.id}.json`), rec);
}
export function saveIndex(idx = loadIndex()) {
  idx.items.sort((a, b) => a.id.localeCompare(b.id));
  writeJson(INDEX, { updatedAt: new Date().toISOString(), items: idx.items });
}
export const assetPath = (rec) => path.join(ASSETS, rec.file);

// Words worth keeping as tags (from a query, pin title, description). Lower-case, de-duplicated.
const STOP = new Set("a an and the of on in for to with by from at is are this that your you my our it its png jpg free download green screen background footage video stock hd 4k isolated transparent".split(" "));
export function tagWords(...texts) {
  const out = new Set();
  for (const t of texts) {
    for (const w of String(t || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/\s+/)) {
      if (w.length > 2 && w.length < 24 && !STOP.has(w) && !/^\d+$/.test(w)) out.add(w);
    }
  }
  return [...out];
}

// Score one asset's tags against query words. A word hits on an exact tag, or a prefix match when both are 4+
// letters ("vintage" ~ "vintag…", never "pose" ~ every "pose-*" tag). Each hit is weighted by how rare the word
// is in the library (idf), so "lithography" outranks "vintage machine". Relevant = the head noun (last word)
// hits, or at least half the words do ("white ceramic toilet" is not answered by a white cap).
export function scoreTags(tags, q, idf = () => 1) {
  const hit = (w) => tags.has(w) || (w.length >= 4 && [...tags].some((t) => t.length >= 4 && !t.includes("-") && (t.startsWith(w) || w.startsWith(t))));
  let s = 0, hits = 0;
  for (const w of q) if (tags.has(w)) { s += 2 * idf(w); hits++; } else if (hit(w)) { s += idf(w); hits++; }
  const relevant = !q.length || hit(q[q.length - 1]) || hits / q.length >= 0.5;
  return { s, hits, relevant };
}
export const relevanceOf = (tags, query) => scoreTags(new Set(tags), tagWords(query)).relevant;

// find("hand", "punch fist") → best records, relevant ones first. Options: licensed (skip unverified), n, seed.
export function find(kind, query, { n = 1, licensed = false, exclude = [], seed = 0 } = {}) {
  const q = tagWords(query);
  const all = loadIndex().items.filter((r) => r.kind === kind && !r.rejected);
  const df = (w) => all.filter((r) => (r.tags || []).some((t) => t === w || (w.length >= 4 && t.startsWith(w)))).length;
  const idfs = Object.fromEntries(q.map((w) => [w, Math.log(1 + all.length / (1 + df(w)))]));
  const items = all.filter((r) => !exclude.includes(r.id) && (!licensed || r.licence !== "unverified"));
  // Photo cut-outs suit the collage worlds; drawings (icons, cartoons, line art) only when asked for.
  const wantsDrawing = q.some((w) => ["drawing", "icon", "doodle", "cartoon", "line", "sketch", "illustration"].includes(w));
  const scored = items
    .map((r) => {
      const { s, hits, relevant } = scoreTags(new Set([...(r.tags || []), ...(r.poses || [])]), q, (w) => idfs[w]);
      // A stable tie-break so different seeds pick different, equally good assets.
      const h = parseInt(crypto.createHash("md5").update(`${seed}:${r.id}`).digest("hex").slice(0, 6), 16) / 0xffffff;
      const drawn = r.look === "drawing" || (r.tags || []).some((t) => ["emoji", "clipart", "vector", "icon", "cartoon", "illustration", "doodle"].includes(t));
      const lookAdj = drawn && !wantsDrawing && ["object", "hand", "figure"].includes(kind) ? -3 : 0;
      return { r, hits, relevant, s: s + lookAdj + (r.rating || 0) * 0.5 + h * 0.01 };
    })
    .filter((x) => !q.length || x.hits >= 1)
    .sort((a, b) => b.relevant - a.relevant || b.s - a.s);
  return scored.slice(0, n).map((x) => Object.defineProperty(x.r, "relevant", { value: x.relevant, enumerable: false }));
}

// ---------- Pinterest ----------
async function pinterestJson(resource, options, sourceUrl = "/") {
  const url = `https://www.pinterest.com/resource/${resource}/get/?source_url=${encodeURIComponent(sourceUrl)}&data=${encodeURIComponent(JSON.stringify({ options, context: {} }))}`;
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json", "X-Pinterest-PWS-Handler": "www/search/[scope].js" } });
  if (!res.ok) throw new Error(`Pinterest ${resource} ${res.status}`);
  return (await res.json()).resource_response;
}

// A pin JSON → {id, title, description, image, video, link, pinner}
export function pinMedia(p) {
  const hls = [];
  const vl = p.videos?.video_list;
  if (vl) hls.push(...Object.values(vl).map((v) => v.url));
  for (const pg of p.story_pin_data?.pages || []) for (const b of pg.blocks || []) if (b.video?.video_list) hls.push(...Object.values(b.video.video_list).map((v) => v.url));
  const mp4 = hls.find((u) => u?.endsWith(".mp4"));
  const m3u8 = hls.find((u) => u?.endsWith(".m3u8"));
  return {
    id: String(p.id),
    title: p.title || p.grid_title || "",
    description: (p.description || p.auto_alt_text || p.seo_alt_text || "").slice(0, 300),
    image: p.images?.orig?.url || null,
    // The 720p MP4 sits next to the HLS playlist: …/hls/ab/cd/<hash>.m3u8 → …/720p/ab/cd/<hash>.mp4
    video: mp4 || (m3u8 ? { mp4: m3u8.replace("/hls/", "/720p/").replace(/\.m3u8$/, ".mp4"), hls: m3u8 } : null),
    link: p.link || null,
    pinner: p.pinner?.username || null,
  };
}

export async function pinterestSearch(query, { n = 50 } = {}) {
  const out = [];
  let bookmark;
  while (out.length < n) {
    const r = await pinterestJson("BaseSearchResource", { query, scope: "pins", page_size: 50, ...(bookmark ? { bookmarks: [bookmark] } : {}) }, `/search/pins/?q=${encodeURIComponent(query)}`);
    const res = r.data?.results || [];
    out.push(...res.filter((p) => p.type === "pin").map(pinMedia));
    bookmark = r.bookmark;
    if (!res.length || !bookmark || bookmark === "-end-") break;
  }
  return out.slice(0, n);
}

export async function pinterestPin(idOrUrl) {
  const id = String(idOrUrl).match(/(\d{6,})/)?.[1];
  if (!id) throw new Error(`not a pin: ${idOrUrl}`);
  const r = await pinterestJson("PinResource", { id, field_set_key: "detailed" }, `/pin/${id}/`);
  return pinMedia(r.data);
}

// https://www.pinterest.com/<user>/<board>/ → pins (paged)
export async function pinterestBoard(url, { n = 200 } = {}) {
  const m = new URL(url).pathname.split("/").filter(Boolean);
  const [user, slug] = m;
  const b = await pinterestJson("BoardResource", { username: user, slug, field_set_key: "detailed" }, `/${user}/${slug}/`);
  const out = [];
  let bookmark;
  while (out.length < n) {
    const r = await pinterestJson("BoardFeedResource", { board_id: b.data.id, page_size: 50, ...(bookmark ? { bookmarks: [bookmark] } : {}) }, `/${user}/${slug}/`);
    const res = r.data || [];
    out.push(...res.filter((p) => p.type === "pin").map(pinMedia));
    bookmark = r.bookmark;
    if (!res.length || !bookmark || bookmark === "-end-") break;
  }
  return out.slice(0, n);
}

// ---------- processing ----------
async function download(url, file) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`download ${res.status} ${url}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

function probe(file) {
  const s = ffprobeJson(file).streams.find((x) => x.codec_type === "video");
  const dur = Number(ffprobeJson(file).format.duration) || 0;
  return { w: s.width, h: s.height, duration: dur, pix: s.pix_fmt };
}

// Python helper (rembg / green key / trim / stats), kept running so the rembg model loads once per process.
// Requests are JSON lines [cmd, ...args] → one JSON line back. The child is unref'd while idle so it never
// keeps node alive on its own.
let worker = null;
function cutout(cmd, ...args) {
  if (!fs.existsSync(PY)) throw new Error("cut-out venv missing: python3 -m venv library/.venv-cutout && library/.venv-cutout/bin/pip install 'rembg[cpu]' pillow numpy");
  if (!worker) {
    const child = spawn(PY, [CUTOUT_PY, "serve"], { stdio: ["pipe", "pipe", "inherit"] });
    worker = { child, queue: [], buf: "" };
    child.stdout.on("data", (d) => {
      worker.buf += d;
      let i;
      while ((i = worker.buf.indexOf("\n")) >= 0) {
        const line = worker.buf.slice(0, i);
        worker.buf = worker.buf.slice(i + 1);
        const job = worker.queue.shift();
        if (!worker.queue.length) idle(true);
        const msg = JSON.parse(line);
        msg.error ? job.reject(new Error(msg.error)) : job.resolve(msg);
      }
    });
    child.on("exit", () => { for (const j of worker?.queue || []) j.reject(new Error("cut-out worker exited")); worker = null; });
  }
  idle(false);
  return new Promise((resolve, reject) => {
    worker.queue.push({ resolve, reject });
    worker.child.stdin.write(JSON.stringify([cmd, ...args]) + "\n");
  });
}
function idle(on) {
  const c = worker?.child;
  if (!c) return;
  for (const x of [c, c.stdin, c.stdout]) on ? x.unref?.() : x.ref?.();
}

// src (downloaded original) → processed file for its kind. Returns {file, w, h, alpha, duration?, stats}
export async function processAsset(kind, src, id) {
  const isVideo = /\.(mp4|mov|webm|m3u8)$/i.test(src);
  const dir = path.join(ASSETS, kind);
  fs.mkdirSync(dir, { recursive: true });
  if (isVideo) {
    // Green-screen clips → VP9 WebM with alpha; anything else (a moving paper / grid loop) → H.264.
    const stats = await cutout("frame-stats", src);
    const p = probe(src);
    const dur = Math.min(p.duration, 20);
    if (stats.green > 0.25) {
      const out = path.join(dir, `${id}.webm`);
      const key = stats.keyHex || "0x00ff00";
      run("ffmpeg", ["-v", "error", "-y", "-t", String(dur), "-i", src, "-vf", `chromakey=${key}:0.13:0.06,despill=type=green,scale='min(1080,iw)':-2,format=yuva420p`, "-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "34", "-row-mt", "1", "-auto-alt-ref", "0", out]);
      run("ffmpeg", ["-v", "error", "-y", "-ss", String(dur * 0.4), "-c:v", "libvpx-vp9", "-i", out, "-frames:v", "1", path.join(dir, `${id}.poster.png`)]);
      return { file: path.relative(ASSETS, out), ...probe(src), duration: dur, alpha: true, keyed: true, bw: stats.bw };
    }
    const out = path.join(dir, `${id}.mp4`);
    run("ffmpeg", ["-v", "error", "-y", "-t", String(dur), "-i", src, "-vf", "scale='min(1080,iw)':-2", "-an", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]);
    return { file: path.relative(ASSETS, out), ...probe(out), duration: dur, alpha: false, bw: stats.bw };
  }
  // Overlay textures shipped as PNG with transparency (tape, torn edges, halftone dots) keep it.
  if (kind === "texture" && /\.png$/i.test(src)) {
    const out = path.join(dir, `${id}.png`);
    const r = await cutout("cut", src, out, "keep");
    return { file: path.relative(ASSETS, out), ...r };
  }
  if (kind === "background" || kind === "texture") {
    const out = path.join(dir, `${id}.jpg`);
    const r = await cutout("flat", src, out, kind === "background" ? "1080" : "1600");
    return { file: path.relative(ASSETS, out), ...r };
  }
  // object / hand / shape → RGBA PNG trimmed to content (existing alpha kept, green keyed, else rembg).
  const out = path.join(dir, `${id}.png`);
  const r = await cutout("cut", src, out);
  return { file: path.relative(ASSETS, out), ...r };
}

// Add one pin / file to the library. Skips ids already present unless force.
export async function addAsset({ kind, pin = null, file = null, tags = [], query = "", licence = null, source = null, force = false, prefer = "auto" }) {
  if (!KINDS.includes(kind)) throw new Error(`kind must be one of ${KINDS.join(", ")}`);
  const base = pin ? `pin${pin.id}` : `f${crypto.createHash("sha1").update(path.resolve(file)).digest("hex").slice(0, 10)}`;
  const id = `${kind}-${base}`;
  const recFile = path.join(ASSETS, kind, `${id}.json`);
  if (fs.existsSync(recFile) && !force) return { rec: readJson(recFile), skipped: true };

  let src;
  if (pin) {
    const wantVideo = pin.video && (prefer === "video" || (prefer === "auto" && kind === "clip"));
    if (kind === "clip" && !pin.video) throw new Error(`pin ${pin.id} has no video`);
    if (wantVideo) {
      src = path.join(ASSETS, "_src", `${id}.mp4`);
      try { await download(pin.video.mp4, src); } catch { run("ffmpeg", ["-v", "error", "-y", "-i", pin.video.hls, "-c", "copy", src]); }
    } else {
      if (!pin.image) throw new Error(`pin ${pin.id} has no image`);
      src = path.join(ASSETS, "_src", `${id}${path.extname(new URL(pin.image).pathname) || ".jpg"}`);
      await download(pin.image, src);
    }
  } else {
    src = path.join(ASSETS, "_src", `${id}${path.extname(file)}`);
    fs.mkdirSync(path.dirname(src), { recursive: true });
    fs.copyFileSync(file, src);
  }

  const proc = await processAsset(kind, src, id);
  // Too small to hold a 9:16 frame (cut-outs fill up to ~60% of 1080 wide; backgrounds need the full width).
  const minSide = { background: 700, texture: 600, clip: 360 }[kind] ?? 420;
  if (Math.max(proc.w, proc.h) < minSide) {
    fs.rmSync(assetPath(proc), { force: true });
    throw new Error(`too small (${proc.w}x${proc.h})`);
  }
  const rec = {
    id,
    kind,
    ...proc,
    tags: [...new Set([...tags, ...tagWords(query, pin?.title, pin?.description)])].slice(0, 24),
    source: source || (pin ? { provider: "pinterest", pin: pin.id, url: `https://www.pinterest.com/pin/${pin.id}/`, title: pin.title, link: pin.link, pinner: pin.pinner } : { provider: "file", path: file }),
    licence: licence || (pin ? "unverified" : "own"),
    addedAt: new Date().toISOString(),
  };
  // rembg on a busy photo either keeps everything or almost nothing: hide those from find().
  if (proc.method === "rembg" && (proc.cover > 0.93 || proc.cover < 0.04)) Object.assign(rec, { rejected: true, why: `cut-out cover ${proc.cover}` });
  // Trademarked characters never enter the library; figures are photo cut-outs (no silhouettes, icons, cartoons).
  if (/spider|marvel|disney|mickey|pokemon|batman|superman|mario|minion/i.test(`${rec.tags.join(" ")} ${pin?.title || ""}`)) Object.assign(rec, { rejected: true, why: "trademarked character" });
  else if ((kind === "figure" || kind === "hand") && proc.look === "drawing" && !rec.tags.includes("halftone")) Object.assign(rec, { rejected: true, why: `${kind}: silhouette / icon / cartoon` });
  saveRecord(rec);
  return { rec };
}

export function updateAsset(id, patch) {
  const r = loadIndex().items.find((x) => x.id === id);
  if (!r) throw new Error(`no asset ${id}`);
  Object.assign(r, patch);
  saveRecord(r);
  return r;
}

// ---------- resolve for a reel ----------
// Prompts for kinds the library can generate when nothing matches. Generated assets are added to the library
// (licence "generated"), so the next reel that needs a money bag finds it.
const GEN = {
  object: (q) => `A real photograph of ${q}: one single object, the whole object in frame, centred, isolated on a plain pure white background, soft studio light, sharp, no shadow on the floor.`,
  hand: (q) => `A black-and-white photograph of one human hand ${q}, the forearm entering from the left edge, isolated on a plain pure white background, studio light, realistic skin texture, no jewellery.`,
  figure: (q) => `A black-and-white vintage photograph of ${q}, full figure or head as described, isolated on a plain pure white background, halftone print look, realistic.`,
  shape: (q) => `A flat ${q} graphic, single colour, bold, isolated on a plain pure white background, centred.`,
  texture: (q) => `A seamless high-resolution ${q} texture, flat scan, even light, no objects.`,
  background: (q) => `A flat ${q}, vertical 9:16, even light, empty, no objects, no text.`,
};

// Pick an asset for (kind, query) for this reel. `used` (Set of ids) spreads repeats across different assets;
// generate(prompt, opts) is media.mjs's generateImage. Returns the library record or null.
export async function resolveAsset(kind, query, { used = new Set(), seed = 0, licensed = false, generate = null, project = "unknown" } = {}) {
  // Relevant matches only; prefer one this reel hasn't used, else reuse one before generating anything new.
  const rel = find(kind, query, { n: 8, licensed, seed }).filter((r) => r.relevant);
  const pick = rel.find((r) => !used.has(r.id)) || rel[0];
  if (pick) { used.add(pick.id); return pick; }
  if (!generate || !GEN[kind]) return null;
  const aspect = kind === "background" ? "9:16" : "1:1";
  const img = await generate(GEN[kind](query), { aspect, project });
  const { rec } = await addAsset({ kind, file: img.path, tags: tagWords(query), licence: "generated", source: { provider: img.provider, prompt: GEN[kind](query) } });
  used.add(rec.id);
  return rec;
}
