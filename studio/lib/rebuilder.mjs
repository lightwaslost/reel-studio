// Debounced, coalesced rebuilds after manual edits: a burst of drags becomes one rebuild at the deepest level needed.
import { EventEmitter } from "node:events";
import { rebuild } from "./agents/tools.mjs";
import { openProject } from "./store.mjs";

const RANK = { build: 1, assets: 2, roughcut: 3 };

export function createRebuilder({ delayMs = 600 } = {}) {
  const bus = new EventEmitter();
  bus.setMaxListeners(0);
  const state = new Map(); // key -> { level, timer, running }
  const key = (userId, slug) => `${userId}/${slug}`;

  function schedule(userId, slug, level) {
    if (!level) return;
    const k = key(userId, slug);
    const s = state.get(k) || {};
    if (!s.level || RANK[level] > RANK[s.level]) s.level = level;
    clearTimeout(s.timer);
    s.timer = setTimeout(() => run(userId, slug), delayMs);
    state.set(k, s);
    bus.emit(k, { type: "rebuild", state: "queued", level: s.level });
  }

  async function run(userId, slug) {
    const k = key(userId, slug);
    const s = state.get(k);
    if (!s?.level || s.running) return;
    const level = s.level;
    s.level = null;
    s.running = true;
    bus.emit(k, { type: "rebuild", state: "running", level });
    let r;
    try {
      r = await rebuild(await openProject(userId, slug), level);
    } catch (e) {
      r = { ok: false, output: String(e.message || e) };
    }
    s.running = false;
    bus.emit(k, { type: "rebuild", state: r.ok ? "done" : "failed", level, output: r.ok ? "" : r.output.slice(-1500) });
    if (s.level) run(userId, slug);
  }

  return {
    schedule,
    busy: (userId, slug) => {
      const s = state.get(key(userId, slug));
      return Boolean(s && (s.running || s.level));
    },
    subscribe: (userId, slug, cb) => {
      bus.on(key(userId, slug), cb);
      return () => bus.off(key(userId, slug), cb);
    },
  };
}
