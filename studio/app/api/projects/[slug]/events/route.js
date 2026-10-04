import { route, sse } from "@/lib/server";

export const dynamic = "force-dynamic";

// Everything an open editor needs to stay current: file changes (user or agent), rebuild progress, job status.
export const GET = route(async ({ req, params, user, eng }) => {
  const p = await eng.openProject(user.id, params.slug);
  return sse(req, (send) => {
    const offs = [
      p.onChange((e) => send({ type: "change", ...e })),
      eng.rebuilder.subscribe(user.id, params.slug, send),
      eng.thread.subscribe(user.id, (e) => {
        if (e.type === "status" || e.type === "reels") send({ type: "job", job: eng.activeJob(user.id, params.slug) });
      }),
    ];
    return () => offs.forEach((off) => off());
  });
});
