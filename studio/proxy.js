import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

// Refreshes the Supabase session cookie and gates every page and API route behind sign-in.
export async function proxy(request) {
  if (process.env.STUDIO_DEV_USER) return NextResponse.next();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const p = request.nextUrl.pathname;
  if (!data.user && !p.startsWith("/login")) {
    if (p.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return response;
}

// Uploads skip the proxy: it buffers request bodies, and videos are large. The upload route checks auth itself.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/uploads).*)"],
};
