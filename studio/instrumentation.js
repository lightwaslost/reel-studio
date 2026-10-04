// Boot the engine when the server starts, so jobs interrupted by a restart resume without waiting for a request.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const path = await import("node:path");
  const { pathToFileURL } = await import("node:url");
  const url = pathToFileURL(path.join(process.cwd(), "lib", "engine.mjs")).href;
  const { getEngine } = await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ url);
  getEngine();
}
