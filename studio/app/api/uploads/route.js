import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { route } from "@/lib/server";

const MAX = 2 * 1024 ** 3;
const EXT = /\.(mp4|mov|m4v|webm|mkv)$/i;

// Raw body upload (not multipart): the browser sends the file as the request body with its name in a header.
export const POST = route(async ({ req, user, eng }) => {
  const name = decodeURIComponent(req.headers.get("x-filename") || "video.mp4");
  if (!EXT.test(name)) return Response.json({ error: "send a video file (mp4, mov, m4v, webm, mkv)" }, { status: 400 });
  if (Number(req.headers.get("content-length") || 0) > MAX) return Response.json({ error: "video is over 2 GB" }, { status: 413 });
  const base = name.toLowerCase().replace(EXT, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "video";
  const id = `${Date.now().toString(36)}-${base}${path.extname(name).toLowerCase()}`;
  const file = path.join(eng.uploadsDir(user.id), id);
  await pipeline(Readable.fromWeb(req.body), fs.createWriteStream(file));
  if (fs.statSync(file).size > MAX) {
    fs.rmSync(file);
    return Response.json({ error: "video is over 2 GB" }, { status: 413 });
  }
  return Response.json({ uploadId: id, name });
});
