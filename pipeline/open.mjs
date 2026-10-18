// Open a reel to play with it — optional, nothing else depends on it.
// usage: node pipeline/open.mjs <slug> [--browser] [--stop]
//
// With the HyperFrames Mac app installed: opens the reel's build in the app (timeline, scrubbing, its own chat).
// Without the app, or with --browser: starts the HyperFrames preview studio in the browser.
// Without a build: plays out/final.mp4 (or the preview) instead.
// The project shows under the reel's name through projects/<slug>/hyperframes/<slug> (made by build.mjs).
// Edits made in HyperFrames change the built page only; the next build.mjs run replaces them, so carry any change
// you want to keep back into storyboard.json.
import fs from "node:fs";
import path from "node:path";
import { parseArgs, projectDir, run } from "./lib/util.mjs";

const HF = "hyperframes@0.8.124";
const args = parseArgs();
const slug = args._[0];
if (!slug) throw new Error("usage: node pipeline/open.mjs <slug> [--browser] [--stop]");
const dir = projectDir(slug);
const build = path.join(dir, "build");
const link = path.join(dir, "hyperframes", slug);

if (!fs.existsSync(path.join(build, "index.html"))) {
  const video = ["final.mp4", "preview.mp4"].map((f) => path.join(dir, "out", f)).find((f) => fs.existsSync(f));
  if (!video) throw new Error(`${slug}: no build and no render yet — run build.mjs first`);
  console.log(`no build; playing ${path.relative(dir, video)}`);
  run("open", [video]);
  process.exit(0);
}
if (!fs.existsSync(link)) {
  fs.mkdirSync(path.dirname(link), { recursive: true });
  fs.symlinkSync("../build", link);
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
console.log("Changes made there are overwritten by the next build.mjs; keep the ones you want in storyboard.json.");
