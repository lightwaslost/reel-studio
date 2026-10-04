import { route } from "@/lib/server";

export const GET = route(async ({ user, eng }) =>
  Response.json({ messages: eng.thread.read(user.id), status: eng.thread.status(user.id), reels: eng.listReels(user.id) }),
);

export const POST = route(async ({ req, user, eng }) => {
  const { text, upload } = await req.json();
  if (!text?.trim() && !upload) return Response.json({ error: "empty message" }, { status: 400 });
  eng.receive(user.id, { text: text?.trim() || "", upload });
  return Response.json({ ok: true });
});
