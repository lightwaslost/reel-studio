// Server-only helpers for route handlers and pages: auth and the (unbundled) engine.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function engine() {
  const url = pathToFileURL(path.join(process.cwd(), "lib", "engine.mjs")).href;
  const mod = await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ url);
  return mod.getEngine();
}

export async function supabase() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {} // called from a Server Component: the proxy refreshes the session instead
      },
    },
  });
}

// STUDIO_DEV_USER skips auth for local development only — never set it in production.
export async function currentUser() {
  if (process.env.STUDIO_DEV_USER) return { id: process.env.STUDIO_DEV_USER, email: "dev@local" };
  const { data } = await (await supabase()).auth.getUser();
  return data.user || null;
}

// Wraps a route handler: resolves the user and the engine, turns thrown errors into JSON responses.
export function route(fn) {
  return async (req, ctx) => {
    try {
      const user = await currentUser();
      if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
      const eng = await engine();
      eng.ensureUser(user.id);
      return await fn({ req, params: ctx?.params ? await ctx.params : {}, user, eng });
    } catch (e) {
      if (e instanceof Response) return e;
      const status = /no project|bad id/.test(e.message) ? 404 : 500;
      return Response.json({ error: e.message }, { status });
    }
  };
}

// Server-sent events from a subscribe(send) function that returns an unsubscribe.
export function sse(req, subscribe) {
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (data) => {
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {}
      };
      const off = subscribe(send);
      const ping = setInterval(() => send({ type: "ping" }), 25000);
      cleanup = () => {
        clearInterval(ping);
        off();
        try { controller.close(); } catch {}
      };
      req.signal.addEventListener("abort", cleanup);
    },
    cancel: () => cleanup(),
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" } });
}
