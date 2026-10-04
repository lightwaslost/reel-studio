// PatchOp → changes to input files (edits.json, storyboard.json, brief.json). Pure: callers write the result.
// Shared by the editor API and the agents, so manual and agent edits can never drift apart.
import { anchor, backfill, r3, subLists, walk } from "./anchors.mjs";

const SOUND = new Set(["setVolume", "setMusic"]);

export function applyPatch(input, op, { words, audio } = {}) {
  const files = structuredClone(input);
  const sb = files.storyboard;
  const changed = new Set();
  let rebuild = "assets";

  const find = (id) => {
    for (const [o, list] of walk(sb)) if (o.id === id) return [o, list];
    throw new Error(`no item ${id}`);
  };
  const needsSound = SOUND.has(op.op) || String(op.id ?? op.target ?? "").startsWith("sfx-") || op.list === "sfx";
  if (sb && needsSound && sb.audio?.autoSfx !== false) materialiseSound(sb, audio, words);

  switch (op.op) {
    case "cutWords":
    case "restoreWords": {
      const e = files.edits;
      const removed = expand(e.remove);
      const restore = new Set(e.restore || []);
      for (const id of op.ids) {
        if (op.op === "cutWords") removed.set(id, "user"), restore.delete(id);
        else removed.delete(id), restore.add(id);
      }
      e.remove = compress(removed);
      e.restore = [...restore].sort((a, b) => a - b);
      changed.add("edits");
      rebuild = "roughcut";
      break;
    }
    case "fixWord":
      files.edits.fix = { ...(files.edits.fix || {}), [op.id]: op.text };
      changed.add("edits");
      rebuild = "roughcut";
      break;
    case "moveItem": {
      const [o] = find(op.id);
      o.at = r3(op.at);
      Object.assign(o, anchor(o.at, words));
      changed.add("storyboard");
      break;
    }
    case "shiftItem": {
      // Moves a row and every timed thing inside it (e.g. a map's countries) by dt seconds.
      const [o] = find(op.id);
      const all = [o, ...subLists(o).flatMap((k) => o[k])];
      for (const x of all) {
        if (x.at !== undefined) Object.assign(x, { at: r3(Math.max(0, x.at + op.dt)) }, anchor(Math.max(0, x.at + op.dt), words));
        if (x.out !== undefined) x.out = r3(x.out + op.dt);
      }
      changed.add("storyboard");
      break;
    }
    case "resizeItem": {
      const [o] = find(op.id);
      o.out = r3(o.at + op.duration);
      changed.add("storyboard");
      break;
    }
    case "setItemProps": {
      const [o] = find(op.id);
      const { id, w, off, ...props } = op.props;
      Object.assign(o, props);
      if (props.at !== undefined) Object.assign(o, anchor(o.at, words));
      changed.add("storyboard");
      break;
    }
    case "addItem": {
      const list = op.chapterId
        ? sb.chapters.find((c) => c.id === op.chapterId)?.rows
        : op.list === "sfx" ? (sb.audio.sfx ||= []) : op.list === "camera" ? (sb.camera ||= []) : op.list === "actions" ? (sb.actions ||= []) : null;
      if (!list) throw new Error(`no list for addItem (${op.chapterId || op.list})`);
      const item = { ...op.item, id: `${op.chapterId || op.list}-n${Date.now().toString(36)}` };
      if (item.at !== undefined) Object.assign(item, anchor(item.at, words));
      list.push(item);
      changed.add("storyboard");
      break;
    }
    case "removeItem": {
      const [o, list] = find(op.id);
      list.splice(list.indexOf(o), 1);
      changed.add("storyboard");
      break;
    }
    case "setEmphasis":
      sb.emphasis = op.words;
      changed.add("storyboard");
      rebuild = "build";
      break;
    case "setVolume": {
      if (op.target === "music") {
        if (!sb.audio.music) throw new Error("no music to set volume on");
        sb.audio.music.gainDb = op.db;
      } else find(op.target)[0].gainDb = op.db;
      changed.add("storyboard");
      break;
    }
    case "setMusic":
      sb.audio.music = op.intent ? { ...(sb.audio.music || {}), intent: op.intent } : null;
      changed.add("storyboard");
      break;
    case "setProject": {
      files.brief = { ...(files.brief || {}), ...op.fields };
      changed.add("brief");
      if (sb && (op.fields.title || op.fields.pack)) {
        if (op.fields.title) sb.title = op.fields.title;
        if (op.fields.pack) sb.pack = op.fields.pack;
        changed.add("storyboard");
      }
      break;
    }
    default:
      throw new Error(`unknown op ${op.op}`);
  }
  if (sb) backfill(sb, words);
  return { files, changed: [...changed], rebuild };
}

function materialiseSound(sb, audio, words) {
  sb.audio = {
    autoSfx: false,
    music: audio?.music ? { intent: audio.music.intent, gainDb: audio.music.gainDb } : null,
    sfx: (audio?.sfx || []).map((c, k) => ({ id: `sfx-${k + 1}`, at: c.at, key: c.key, gainDb: c.gainDb, ...anchor(c.at, words) })),
  };
}

function expand(ranges) {
  const m = new Map();
  for (const [a, b, why] of ranges || []) for (let k = a; k <= b; k++) m.set(k, why || "edit");
  return m;
}

function compress(m) {
  const out = [];
  for (const k of [...m.keys()].sort((a, b) => a - b)) {
    const last = out.at(-1);
    if (last && last[1] === k - 1 && last[2] === m.get(k)) last[1] = k;
    else out.push([k, k, m.get(k)]);
  }
  return out;
}
