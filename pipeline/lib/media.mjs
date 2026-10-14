// Asset resolution for a project. Wraps HyperFrames media-use (bundled SFX, HeyGen BGM/image catalog)
// and OpenRouter image generation, with the user's own library/ as the first stop.
// Every resolved file is recorded in projects/<slug>/assets.json with its source and licence.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { LIB, PACKS, ROOT, readJson, run, writeJson } from "./util.mjs";

const HF = "hyperframes@0.8.124";

export class AssetLedger {
  constructor(projectDir) {
    this.dir = projectDir;
    this.file = path.join(projectDir, "assets.json");
    this.items = fs.existsSync(this.file) ? readJson(this.file).items || [] : [];
  }
  add(item) {
    const existing = this.items.find((x) => x.id === item.id);
    if (existing) Object.assign(existing, item);
    else this.items.push(item);
    return item;
  }
  save() {
    writeJson(this.file, { updatedAt: new Date().toISOString(), items: this.items });
  }
}

// media-use resolve → absolute path + provenance, or null when no provider could resolve it.
export function mediaUse(projectDir, type, intent, extra = []) {
  const root = path.join(projectDir, "media");
  fs.mkdirSync(root, { recursive: true });
  try {
    const out = run("npx", ["--yes", HF, "media-use", "resolve", "--type", type, "--intent", intent, "--project", root, "--json", ...extra], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    const line = out.trim().split("\n").filter((l) => l.startsWith("{")).pop();
    const r = JSON.parse(line);
    if (!r.ok) return null;
    return { path: path.join(root, r.path), id: r.id, description: r.description, provider: r.provenance?.provider || r.source, duration: r.duration };
  } catch {
    return null;
  }
}

export function heygenAvailable() {
  try {
    run("heygen", ["--version"], { stdio: ["ignore", "pipe", "pipe"] });
    return true;
  } catch {
    return false;
  }
}

// Bundled SFX keys shipped with media-use (no network). Intent text = the key's own name.
export const SFX_KEYS = [
  "chime", "click-soft", "click", "error", "glitch-1", "glitch-2", "glitch-3", "impact-bass-1", "impact-bass-2",
  "key-press", "notification", "ping", "pop", "riser", "sparkle", "typing", "whoosh-cinematic", "whoosh-short", "whoosh",
];

// A pack's own SFX kit (packs/<pack>/sfx/index.json, rendered by its sfx/kit.py) wins over the library.
export function loadKit(pack) {
  const f = pack && path.join(PACKS, pack, "sfx", "index.json");
  return f && fs.existsSync(f) ? readJson(f) : null;
}

export function resolveSfx(projectDir, key, pack = null, { offline = false } = {}) {
  const k = loadKit(pack)?.find((x) => x.key === key);
  if (k)
    return { path: path.join(PACKS, pack, "sfx", k.file), sync: k.sync || 0, gainOffsetDb: k.gainOffsetDb || 0, provider: "pack kit (mgaudio)", description: k.description, kit: pack };
  if (offline) return null;
  const intent = SFX_KEYS.includes(key) ? key.replace(/-\d$/, "").replace("-", " ") : key;
  const hit = mediaUse(projectDir, "sfx", intent, ["--local-only"]) || mediaUse(projectDir, "sfx", intent);
  return hit && { ...hit, sync: 0, gainOffsetDb: 0 };
}

const VENV_PY = path.join(ROOT, "vendor", "mgaudio", ".venv", "bin", "python");
// mgaudio bed for packs with sound.music.generate. {error} (caller falls back to intent lookup) on any failure.
export function generateMusic(slug) {
  if (!fs.existsSync(VENV_PY)) return { error: "mgaudio venv missing — run npm run setup:audio" };
  try {
    const out = run(VENV_PY, [path.join(ROOT, "pipeline", "music-gen.py"), slug], { stdio: ["ignore", "pipe", "pipe"], timeout: 900000 }); // 15 min: beds take minutes when renders share the CPU
    return JSON.parse(out.trim().split("\n").filter((l) => l.startsWith("{")).pop());
  } catch (e) {
    return { error: String(e.message || e).trim().split("\n").pop() }; // last stderr line = the Python error
  }
}

// User library first: library/music/index.json [{ file, title, moods[], bpm?, license, source }]
export function resolveMusic(projectDir, intent) {
  const idxFile = path.join(LIB, "music", "index.json");
  if (fs.existsSync(idxFile)) {
    const words = intent.toLowerCase().split(/\W+/).filter(Boolean);
    const scored = readJson(idxFile)
      .map((t) => ({ t, score: words.filter((w) => [...(t.moods || []), t.title || ""].join(" ").toLowerCase().includes(w)).length }))
      .sort((a, b) => b.score - a.score);
    if (scored[0]?.score > 0) {
      const t = scored[0].t;
      return { path: path.join(LIB, "music", t.file), provider: "library", description: t.title, license: t.license, source: t.source };
    }
  }
  if (!heygenAvailable()) return null;
  return mediaUse(projectDir, "bgm", intent);
}

// OpenRouter image generation. Model via OPENROUTER_IMAGE_MODEL (default Gemini 2.5 Flash Image).
// Cached by prompt+model in library/images/generated/ so re-runs don't re-bill.
// Guardrails (env, see .env.example): OPENROUTER_MAX_IMAGES_PER_VIDEO (default 6) and
// OPENROUTER_MONTHLY_BUDGET_USD (default 5). Every paid call is appended to library/images/usage.jsonl
// with the cost OpenRouter reports, so `node pipeline/usage.mjs` can show spend.
const USAGE = path.join(LIB, "images", "usage.jsonl");
const ASSUMED_COST = 0.05; // used for budget checks when a call's cost is unknown

export function imageUsage() {
  if (!fs.existsSync(USAGE)) return [];
  return fs.readFileSync(USAGE, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

function checkBudget(project) {
  const maxPerVideo = Number(process.env.OPENROUTER_MAX_IMAGES_PER_VIDEO ?? 6);
  const monthly = Number(process.env.OPENROUTER_MONTHLY_BUDGET_USD ?? 5);
  const month = new Date().toISOString().slice(0, 7);
  const log = imageUsage();
  const forVideo = log.filter((u) => u.project === project).length;
  const spent = log.filter((u) => u.at.startsWith(month)).reduce((a, u) => a + (u.cost ?? ASSUMED_COST), 0);
  if (forVideo >= maxPerVideo) throw new Error(`image cap reached for ${project}: ${forVideo}/${maxPerVideo} (raise OPENROUTER_MAX_IMAGES_PER_VIDEO)`);
  if (spent + ASSUMED_COST > monthly) throw new Error(`monthly image budget reached: $${spent.toFixed(2)} of $${monthly} (raise OPENROUTER_MONTHLY_BUDGET_USD)`);
}

export async function generateImage(prompt, { aspect = "16:9", project = "unknown" } = {}) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  const model = process.env.OPENROUTER_IMAGE_MODEL || "google/gemini-2.5-flash-image";
  const hash = crypto.createHash("sha1").update(`${model}\n${aspect}\n${prompt}`).digest("hex").slice(0, 16);
  const dir = path.join(LIB, "images", "generated");
  fs.mkdirSync(dir, { recursive: true });
  const cached = fs.readdirSync(dir).find((f) => f.startsWith(hash));
  if (cached) return { path: path.join(dir, cached), provider: `openrouter:${model}`, cached: true };
  checkBudget(project);

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      modalities: ["image", "text"],
      image_config: { aspect_ratio: aspect },
      usage: { include: true },
      messages: [{ role: "user", content: `${prompt}\n\nAspect ratio ${aspect}. No text, no logos, no watermarks.` }],
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${(await res.text()).slice(0, 400)}`);
  const data = await res.json();
  fs.appendFileSync(USAGE, JSON.stringify({ at: new Date().toISOString(), project, model, hash, cost: data.usage?.cost ?? null }) + "\n");
  const url = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url?.startsWith("data:image/")) throw new Error(`OpenRouter returned no image (model ${model})`);
  const [, ext, b64] = url.match(/^data:image\/(\w+);base64,(.*)$/s);
  const file = path.join(dir, `${hash}.${ext === "jpeg" ? "jpg" : ext}`);
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  fs.writeFileSync(`${file}.json`, JSON.stringify({ prompt, model, aspect, createdAt: new Date().toISOString() }, null, 2));
  return { path: file, provider: `openrouter:${model}` };
}
