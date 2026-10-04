import { route } from "@/lib/server";

export const dynamic = "force-dynamic";

export const GET = route(async ({ params, user, eng }) => {
  const p = await eng.openProject(user.id, params.slug);
  const read = (n) => p.read(n);
  return Response.json({
    slug: params.slug,
    state: read("state"),
    words: read("words"),
    wordsCut: read("words_cut"),
    cuts: read("cuts"),
    storyboard: read("storyboard"),
    audio: read("audio"),
    edits: read("edits"),
    history: p.history(15),
    job: eng.activeJob(user.id, params.slug),
    rebuilding: eng.rebuilder.busy(user.id, params.slug),
  });
});
