import { route } from "@/lib/server";

// Manual edits from the editor. Rejected while a job is working on this reel (the editor is read-only then).
export const POST = route(async ({ req, params, user, eng }) => {
  const { type, op } = await req.json();
  const { slug } = params;
  const p = await eng.openProject(user.id, slug);
  if (type === "final") {
    eng.runner.enqueue({ userId: user.id, slug, kind: "final" });
    return Response.json({ ok: true });
  }
  if (eng.activeJob(user.id, slug)) return Response.json({ error: "your editor is working on this reel" }, { status: 409 });
  let r;
  if (type === "patch") r = await p.patch(op, "user");
  else if (type === "undo") r = await p.undo();
  else if (type === "redo") r = await p.redo();
  else return Response.json({ error: `unknown action ${type}` }, { status: 400 });
  if (r?.rebuild) eng.rebuilder.schedule(user.id, slug, r.rebuild);
  return Response.json(r || { nothing: true });
});
