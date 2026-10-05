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

// Free web downloaders, tried in order (they come and go: fastdl.app started 404ing in Oct 2026).
// Both return a signed media.<host>/get link; their ad scripts open popup tabs, so every tab is searched.
function igSites() { return [
  { home: "https://sssinstagram.com/en", host: "media.sssinstagram.com/get" },
  { home: "https://fastdl.app/en", host: "media.fastdl.app/get" },
]; }

function viaFastdl(url, file) {
  const ab = (...a) => run("agent-browser", ["--session", "refs", ...a], { stdio: ["ignore", "pipe", "pipe"] });
  const errors = [];
  for (const site of igSites()) {
    try {
      try { ab("close"); } catch {}
      ab("open", site.home);
      ab("wait", "--load", "networkidle");
      ab("fill", "input", url);
      ab("press", "Enter");
      ab("wait", "10000");
      const tabs = [...ab("tab", "list").matchAll(/\[(t\d+)\]/g)].map((m) => m[1]);
      for (const t of tabs) {
        ab("tab", t);
        const out = ab("eval", `Array.from(document.querySelectorAll('a[href]')).map(a=>a.href).find(h=>h.includes('${site.host}'))||''`);
        const link = (out.match(/https:\/\/media\.[a-z.]+\/get[^\s"\\]*/) || [])[0];
        if (link) {
          run("curl", ["-sL", "-A", "Mozilla/5.0", link, "-o", file]);
          return;
        }
      }
      errors.push(`${site.home}: no video link`);
    } catch (e) {
      errors.push(`${site.home}: ${e.message.split("\n")[0]}`);
    }
  }
  throw new Error(`no downloader worked (private post or carousel without video?) — ${errors.join("; ")}`);
}
