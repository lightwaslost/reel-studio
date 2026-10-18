import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const LIB = path.join(ROOT, "library");
export const PACKS = process.env.REEL_PACKS_DIR || path.join(ROOT, "packs");
export const CREATORS = process.env.REEL_CREATORS_DIR || path.join(ROOT, "creators");
export const PAGES = process.env.REEL_PAGES_DIR || path.join(ROOT, "pages");

// CLIs installed by vendor scripts (heygen) land in ~/.local/bin, which non-login shells may not have.
const localBin = path.join(process.env.HOME || "", ".local", "bin");
if (!(process.env.PATH || "").split(":").includes(localBin)) process.env.PATH = `${localBin}:${process.env.PATH}`;

// Keys (OPENROUTER_API_KEY, ELEVENLABS_API_KEY, …) can live in the repo's gitignored .env.
const envFile = path.join(ROOT, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

export function projectDir(slug) {
  return path.join(process.env.REEL_PROJECTS_DIR || path.join(ROOT, "projects"), slug);
}

export function parseArgs(argv = process.argv.slice(2)) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=");
      if (v !== undefined) args[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith("--")) args[k] = argv[++i];
      else args[k] = true;
    } else args._.push(a);
  }
  return args;
}

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed (${r.status}):\n${(r.stderr || "").slice(-2000)}`);
  }
  return r.stdout;
}

export function ffprobeJson(file) {
  return JSON.parse(
    execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], {
      encoding: "utf8",
    }),
  );
}

export const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
export const writeJson = (f, d) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(d, null, 2) + "\n");
};

export function loadState(slug) {
  const f = path.join(projectDir(slug), "state.json");
  if (!fs.existsSync(f)) throw new Error(`No project "${slug}". Run ingest first.`);
  return readJson(f);
}

export function saveState(slug, patch) {
  const f = path.join(projectDir(slug), "state.json");
  const state = fs.existsSync(f) ? readJson(f) : {};
  const next = { ...state, ...patch, updatedAt: new Date().toISOString() };
  writeJson(f, next);
  return next;
}

export function markStage(slug, stage, extra = {}) {
  const state = loadState(slug);
  const stages = { ...(state.stages || {}), [stage]: { done: true, at: new Date().toISOString(), ...extra } };
  return saveState(slug, { stages });
}

export function loadBrand(handle = "default") {
  const f = path.join(CREATORS, handle, "brand.json");
  if (!fs.existsSync(f)) throw new Error(`No brand kit for creator "${handle}" (${f}).`);
  return readJson(f);
}

export function loadPack(name) {
  const f = path.join(PACKS, name, "pack.json");
  if (!fs.existsSync(f)) throw new Error(`Unknown style pack "${name}".`);
  return readJson(f);
}

export function slugify(s) {
  return s
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

// The demo render of pack `name` for demo reel `demo`: projects/<demo>-<name>, projects/<demo>, or a shadow
// project projects/<demo>--<variant> (style tests) — whichever has out/final.mp4 and state.pack === name.
export function demoProject(demo, name) {
  const dirs = [path.join(ROOT, "projects", `${demo}-${name}`), path.join(ROOT, "projects", demo)];
  const projects = path.join(ROOT, "projects");
  if (fs.existsSync(projects))
    for (const d of fs.readdirSync(projects).sort()) if (d.startsWith(`${demo}--`)) dirs.push(path.join(projects, d));
  return dirs.find((d) => {
    const st = path.join(d, "state.json");
    return fs.existsSync(path.join(d, "out", "final.mp4")) && fs.existsSync(st) && (readJson(st).pack || "infographic-build") === name;
  });
}
