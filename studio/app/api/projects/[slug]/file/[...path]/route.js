import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { route } from "@/lib/server";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".mp4": "video/mp4", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".srt": "text/plain; charset=utf-8" };

// Serves a project's build/ (the live composition) and out/ (renders). Supports Range so video can seek.
export const GET = route(async ({ req, params, user, eng }) => {
  const p = await eng.openProject(user.id, params.slug);
  const rel = params.path.join("/");
  if (!/^(build|out)\//.test(rel)) return new Response("not found", { status: 404 });
  const file = path.resolve(p.dir, rel);
  if (!file.startsWith(p.dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return new Response("not found", { status: 404 });
  // The composition expects the HyperFrames engine to have created window.__timelines; in the browser preview we
  // create it and add the HyperFrames runtime (clip visibility, media sync) so the player can drive it.
  if (rel === "build/index.html") {
    const html = fs.readFileSync(file, "utf8")
      .replace("<head>", "<head>\n<script>window.__timelines = window.__timelines || {};</script>")
      .replace("</body>", '<script src="/hf-runtime.js"></script>\n</body>');
    return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
  const base = { "content-type": type, "cache-control": "no-store", "accept-ranges": "bytes" };
  if (rel.startsWith("out/") && new URL(req.url).searchParams.has("download")) base["content-disposition"] = `attachment; filename="${params.slug}-${path.basename(file)}"`;
  const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), {
      status: 206,
      headers: { ...base, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }
  return new Response(Readable.toWeb(fs.createReadStream(file)), { headers: { ...base, "content-length": String(size) } });
});
