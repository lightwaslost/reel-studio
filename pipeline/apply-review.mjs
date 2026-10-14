// Apply creator feedback read from the review artifact's db (via ArtifactData) to the project.
// usage: node pipeline/apply-review.mjs <slug> <g1|g2|g3> <feedback.json>
//   feedback.json = { "gate": {…the gates/<g> doc…}, "comments": [ …comments docs… ] }
// Prints a summary of what changed and what Claude still has to do by hand.
import fs from "node:fs";
import path from "node:path";
import { loadState, parseArgs, projectDir, readJson, saveState, writeJson } from "./lib/util.mjs";

const args = parseArgs();
const [slug, gate, file] = args._;
const state = loadState(slug);
const dir = projectDir(slug);
const fb = readJson(file);
const doc = fb.gate || {};
const round = state.review?.rounds?.[gate] ?? 1;
const approved = doc.approvedRound === round;
const todo = [];

if (gate === "g0") {
  // The creator's pick sets the pack for the rest of the edit; moments and the note steer the storyboard.
  if (doc.pick) saveState(slug, { pack: doc.pick, direction: { pick: doc.pick, moments: doc.moments || [], note: doc.note || "" } });
  else todo.push("no direction picked yet");
  if (doc.pick) todo.push(`write the storyboard in ${doc.pick}; reuse direction/plan.json's chapters for its hero beats`);
  for (const m of doc.moments || []) todo.push(`moment: ${m}`);
  if (doc.note) todo.push(`creator note: ${doc.note}`);
}

if (gate === "g1") {
  const a = doc.answers || {};
  const patch = {};
  if (a.targetLength) patch.targetLength = a.targetLength === "keep" ? null : Number(a.targetLength);
  if (a.pack) patch.pack = a.pack;
  if (a.graphicsMode) patch.graphicsMode = a.graphicsMode;
  if (a.enrich) patch.enrich = a.enrich === "yes";
  patch.interview = { mode: doc.mode || "quick", ...a };
  saveState(slug, patch);

  // Word toggles flip the cut decision for each word relative to the cut the creator saw.
  const cuts = readJson(path.join(dir, "cuts.json"));
  const wasRemoved = new Set(cuts.removed.map((r) => r.i));
  const editsFile = path.join(dir, "edits.json");
  const edits = fs.existsSync(editsFile) ? readJson(editsFile) : { remove: [], restore: [], fix: {} };
  edits.remove ||= [];
  edits.restore ||= [];
  let restored = 0;
  let cut = 0;
  for (const i of doc.toggled || []) {
    if (wasRemoved.has(i)) {
      edits.restore.push(i);
      edits.remove = edits.remove.filter(([a2, b2]) => !(a2 === i && b2 === i));
      restored++;
    } else {
      edits.remove.push([i, i, "creator"]);
      cut++;
    }
  }
  edits.restore = [...new Set(edits.restore)].sort((x, y) => x - y);
  writeJson(editsFile, edits);

  const notesFile = path.join(dir, "notes.json");
  if (fs.existsSync(notesFile)) {
    const notes = readJson(notesFile).map((n) => ({ ...n, decision: doc.notes?.[n.id] || n.decision || null }));
    writeJson(notesFile, notes);
    for (const n of notes.filter((x) => x.decision === "accept")) todo.push(`script note accepted: ${n.text}${n.suggestion ? ` → ${n.suggestion}` : ""}`);
  }
  if (restored || cut) todo.push(`re-run roughcut (${restored} words restored, ${cut} words cut by the creator)`);
  if (a.ctaKeyword) todo.push(`CTA keyword: ${a.ctaKeyword}`);
  if (a.emphasis) todo.push(`caption emphasis: ${a.emphasis}`);
  if (a.mustShow) todo.push(`must show: ${a.mustShow}`);
  if (a.avoid) todo.push(`avoid: ${a.avoid}`);
  if (a.energy) todo.push(`energy: ${a.energy}; hook: ${a.hook || "fullface"}; music: ${a.music || "none"}`);
}

if (gate === "g2") {
  for (const [id, b] of Object.entries(doc.beats || {})) if (b.status === "change") todo.push(`beat ${id}: ${b.comment || "(flagged, no comment)"}`);
}

if (gate === "g3") {
  for (const c of (fb.comments || []).filter((x) => x.round === round && !x.resolved).sort((x, y) => x.t - y.t)) {
    todo.push(`@${c.t}s (comment ${c.id}): ${c.text}`);
  }
}

saveState(slug, { review: { ...(loadState(slug).review || {}), [`${gate}Approved`]: approved } });
console.log(JSON.stringify({ gate, round, approved, todo }, null, 2));
