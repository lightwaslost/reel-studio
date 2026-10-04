// Download reference reels for a new style pack.
// usage: node pipeline/fetch-refs.mjs <name> <url> [url …]
// YouTube / X / TikTok go through yt-dlp; Instagram goes through fastdl.app in a headless browser
// (agent-browser), because Instagram refuses anonymous yt-dlp. Files land in references/<name>/
// (gitignored) with refs.json describing each one.
import fs from "node:fs";
import path from "node:path";
import { ROOT, parseArgs, run, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const [name, ...urls] = args._;
if (!name || !urls.length) {
  console.error("usage: fetch-refs.mjs <name> <url> [url …]");
  process.exit(1);
}
const dir = path.join(ROOT, "references", name);
fs.mkdirSync(dir, { recursive: true });
const refsFile = path.join(dir, "refs.json");
const refs = fs.existsSync(refsFile) ? JSON.parse(fs.readFileSync(refsFile, "utf8")) : [];

// Links pasted back to back ("…/p/A/https://…/p/B/") are split apart.
const list = urls.flatMap((u) => u.split(/(?=https?:\/\/)/)).map((u) => u.trim()).filter(Boolean);

for (const url of list) {
  const platform = /instagram\.com/.test(url) ? "instagram" : /youtu/.test(url) ? "youtube" : /x\.com|twitter\.com/.test(url) ? "x" : /tiktok/.test(url) ? "tiktok" : "web";
  const id = (url.match(/(?:\/p\/|\/reel\/|\/shorts\/|v=|\/status\/|\/video\/)([\w-]+)/) || [])[1] || url.replace(/\W+/g, "").slice(-16);
  const file = path.join(dir, `${id}.mp4`);
  if (refs.some((r) => r.id === id) && fs.existsSync(file)) {
    console.log(`= ${id} (cached)`);
    continue;
  }
  const meta = { url, platform, id, file: path.relative(ROOT, file) };
  try {
    if (platform === "instagram") viaFastdl(url, file);
    else {
      run("yt-dlp", ["-q", "--no-warnings", "-f", "bv*[height<=1920]+ba/b", "--merge-output-format", "mp4", "-o", file, "--write-info-json", url]);
      const info = file.replace(/\.mp4$/, ".info.json");
      if (fs.existsSync(info)) {
        const j = JSON.parse(fs.readFileSync(info, "utf8"));
        Object.assign(meta, { title: j.title, creator: j.uploader || j.channel });
      }
    }
    meta.duration = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).trim());
    refs.push(meta);
    console.log(`✓ ${id} ${platform} ${meta.duration.toFixed(1)}s`);
  } catch (e) {
    console.warn(`✗ ${id}: ${e.message.split("\n")[0]}`);
  }
}
writeJson(refsFile, refs);
if (list.some((u) => /instagram\.com/.test(u))) {
  try {
    run("agent-browser", ["--session", "refs", "close"], { stdio: ["ignore", "pipe", "pipe"] });
  } catch {}
}
console.log(`${refs.length} references → ${path.relative(ROOT, dir)}/`);

function viaFastdl(url, file) {
  const ab = (...a) => run("agent-browser", ["--session", "refs", ...a], { stdio: ["ignore", "pipe", "pipe"] });
  ab("open", "https://fastdl.app/en");
  ab("wait", "--load", "networkidle");
  ab("fill", "input", url);
  ab("find", "role", "button", "click", "--name", "Download");
  ab("wait", "--fn", "Array.from(document.querySelectorAll('a[href]')).some(a=>a.href.includes('media.fastdl.app/get'))");
  const out = ab("eval", "Array.from(document.querySelectorAll('a[href]')).map(a=>a.href).find(h=>h.includes('media.fastdl.app/get'))||''");
  const link = (out.match(/https:\/\/media\.fastdl\.app[^\s"\\]*/) || [])[0];
  if (!link) throw new Error("fastdl returned no video link (private post or carousel without video?)");
  run("curl", ["-sL", "-A", "Mozilla/5.0", link, "-o", file]);
}
