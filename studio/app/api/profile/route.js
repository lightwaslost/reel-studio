import fs from "node:fs";
import { route } from "@/lib/server";

export const GET = route(async ({ user, eng }) => Response.json({ text: fs.readFileSync(eng.profilePath(user.id), "utf8") }));

export const PUT = route(async ({ req, user, eng }) => {
  const { text } = await req.json();
  fs.writeFileSync(eng.profilePath(user.id), String(text ?? "").slice(0, 20000));
  return Response.json({ ok: true });
});
