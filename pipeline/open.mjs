// Open a reel to play with it — optional, nothing else depends on it.
// usage: node pipeline/open.mjs <slug> [--browser] [--stop]
//
// With the HyperFrames Mac app installed: opens the reel's build in the app (timeline, scrubbing, its own chat).
// Without the app, or with --browser: starts the HyperFrames preview studio in the browser.
// Without a build: plays out/final.mp4 (or the preview) instead.
// The build's real folder is projects/<slug>/hyperframes/<slug> (build.mjs; `build` links to it), so HyperFrames
// shows the reel's name. The Mac app adds it as a LINK in ~/.hyperframes-studio/<name> → this folder, so edits made
// in the app change the build itself, and the next build.mjs wipes them. Carry changes into storyboard.json first.
import fs from "node:fs";
import path from "node:path";
import { parseArgs, projectDir, run } from "./lib/util.mjs";

const HF = "hyperframes@0.8.124";
const args = parseArgs();
const slug = args._[0];
if (!slug) throw new Error("usage: node pipeline/open.mjs <slug> [--browser] [--stop]");
const dir = projectDir(slug);
const build = path.join(dir, "build");
const link = path.join(dir, "hyperframes", slug);   // the real build folder (older builds: a link to ../build)

if (!fs.existsSync(path.join(build, "index.html"))) {
  const video = ["final.mp4", "preview.mp4"].map((f) => path.join(dir, "out", f)).find((f) => fs.existsSync(f));
  if (!video) throw new Error(`${slug}: no build and no render yet — run build.mjs first`);
  console.log(`no build; playing ${path.relative(dir, video)}`);
  run("open", [video]);
  process.exit(0);
}
if (!fs.existsSync(link) || fs.lstatSync(link).isSymbolicLink()) {
  throw new Error(`${slug}: built before the named-folder layout — re-run: node pipeline/build.mjs ${slug}`);
}

if (args.stop) {
  run("npx", ["--yes", HF, "preview", "--stop", link]);
  process.exit(0);
}

const app = ["/Applications/HyperFrames.app", path.join(process.env.HOME, "Applications/HyperFrames.app")].some((p) => fs.existsSync(p));
if (app && !args.browser) {
  run("npx", ["--yes", HF, "open", link]);
  console.log(`opened ${slug} in the HyperFrames app`);
} else {
  run("npx", ["--yes", HF, "preview", "--background", link]);
  console.log(`${slug} is in the HyperFrames studio in your browser; stop it with: node pipeline/open.mjs ${slug} --stop`);
}
console.log("Edits in HyperFrames change this build directly and the next rebuild wipes them; tell Claude which to keep so they go into storyboard.json.");
