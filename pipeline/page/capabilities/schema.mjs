// Validates pages/<handle>/page.json against the capability registry.
// Returns an array of plain-language errors; empty means valid. Never throws on bad input.
import fs from "node:fs";
import path from "node:path";
import { CREATORS, PACKS, readJson } from "../../lib/util.mjs";
import { SLOTS, descriptorFor, kindsFor } from "./index.mjs";

const defaultCreatorExists = (handle) => fs.existsSync(path.join(CREATORS, handle, "brand.json"));

export function validatePage(page, { packsDir = PACKS, creatorExists = defaultCreatorExists } = {}) {
  const errors = [];
  if (!page || typeof page !== "object") return ["page.json is not an object"];
  const who = page.handle ? `page "${page.handle}"` : "page";

  for (const field of ["handle", "name", "creator"]) {
    if (!page[field]) errors.push(`${who}: "${field}" is required`);
  }
  if (page.creator && !creatorExists(page.creator)) {
    errors.push(`${who}: creators/${page.creator}/brand.json does not exist — create it or point "creator" at one that does`);
  }

  const caps = page.capabilities || {};
  for (const slot of SLOTS) {
    const cap = caps[slot];
    if (!cap || !cap.kind) {
      errors.push(`${who}: capability "${slot}" is required — one of: ${kindsFor(slot).join(", ")}`);
      continue;
    }
    if (!descriptorFor(slot, cap.kind)) {
      errors.push(`${who}: "${slot}" has unknown kind "${cap.kind}" — one of: ${kindsFor(slot).join(", ")}`);
    }
  }

  const packs = caps.style?.packs;
  if (caps.style?.kind === "packs") {
    if (!Array.isArray(packs) || packs.length === 0) {
      errors.push(`${who}: "style" must name at least one pack`);
    } else {
      const missing = packs.filter((p) => !fs.existsSync(path.join(packsDir, p, "pack.json")));
      if (missing.length) errors.push(`${who}: unknown pack(s): ${missing.join(", ")}`);
    }
  }

  // cross-slot: a faceless presenter may only use packs that render without a face
  const presenter = caps.presenter?.kind && descriptorFor("presenter", caps.presenter.kind);
  if (presenter?.requiresFacelessPacks && Array.isArray(packs)) {
    const notReady = packs.filter((p) => {
      const file = path.join(packsDir, p, "pack.json");
      return fs.existsSync(file) && readJson(file).facelessReady !== true;
    });
    if (notReady.length) {
      errors.push(
        `${who}: presenter is "none" (faceless) but these packs still render a face: ${notReady.join(", ")}. ` +
        `Use a pack whose pack.json sets facelessReady true, or give the page a presenter.`
      );
    }
  }

  return errors;
}

// Convenience for callers that want it loaded or a clear failure.
export function loadPage(handle, pagesDir, opts) {
  const file = path.join(pagesDir, handle, "page.json");
  if (!fs.existsSync(file)) throw new Error(`no page "${handle}" — expected ${file}`);
  const page = readJson(file);
  const errors = validatePage(page, opts);
  if (errors.length) throw new Error(`page "${handle}" is not valid:\n  - ${errors.join("\n  - ")}`);
  return page;
}
