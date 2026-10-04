import { route, sse } from "@/lib/server";

export const dynamic = "force-dynamic";

export const GET = route(async ({ req, user, eng }) =>
  sse(req, (send) => {
    send({ type: "status", status: eng.thread.status(user.id) });
    return eng.thread.subscribe(user.id, (e) => send(e.type === "reels" ? { type: "reels", reels: eng.listReels(user.id) } : e));
  }),
);
