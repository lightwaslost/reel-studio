// One ongoing conversation per user, stored as JSON lines next to their projects.
// Live listeners (SSE) subscribe per user; job status is ephemeral and never written.
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { userDir } from "./users.mjs";

const bus = new EventEmitter();
bus.setMaxListeners(0);
const lastStatus = new Map();
const file = (userId) => path.join(userDir(userId), "thread.jsonl");

export function append(userId, msg) {
  const m = { id: randomUUID(), at: new Date().toISOString(), ...msg };
  fs.appendFileSync(file(userId), JSON.stringify(m) + "\n");
  bus.emit(userId, { type: "message", message: m });
  return m;
}

export function read(userId, limit = 200) {
  if (!fs.existsSync(file(userId))) return [];
  return fs.readFileSync(file(userId), "utf8").split("\n").filter(Boolean).slice(-limit).map((l) => JSON.parse(l));
}

export function setStatus(userId, status) {
  if (status) lastStatus.set(userId, status);
  else lastStatus.delete(userId);
  bus.emit(userId, { type: "status", status: status || null });
}

export const status = (userId) => lastStatus.get(userId) || null;

export function subscribe(userId, cb) {
  bus.on(userId, cb);
  return () => bus.off(userId, cb);
}

// Anything else that wants to reach a user's open pages (reel list changes, rebuild progress).
export const notify = (userId, event) => bus.emit(userId, event);
