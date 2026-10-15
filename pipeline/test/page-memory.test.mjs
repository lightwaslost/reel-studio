import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { appendRow, readMemory, topicTokens, similarity, annotate } from "../page/memory.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "page-mem-"));
const DAY = 86400000;
const iso = (daysAgo) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);

test("topicTokens drops stop words, punctuation and case", () => {
  assert.deepEqual(topicTokens("The OpenAI lawsuit, and why it matters!"), ["openai", "lawsuit", "matters"]);
});

test("similarity is 1 for the same topic and 0 for unrelated ones", () => {
  assert.equal(similarity(topicTokens("openai lawsuit"), topicTokens("lawsuit openai")), 1);
  assert.equal(similarity(topicTokens("openai lawsuit"), topicTokens("pasta recipe")), 0);
});

test("append then read round-trips a row", () => {
  const dir = tmp();
  appendRow(dir, "covered", { date: iso(0), topic: "a", slug: "s1", outcome: "queued" });
  const m = readMemory(dir);
  assert.equal(m.covered.length, 1);
  assert.equal(m.covered[0].slug, "s1");
  assert.deepEqual(m.positions, []);
});

test("reading a page with no memory files yields empty lists, not an error", () => {
  assert.deepEqual(readMemory(tmp()), { covered: [], positions: [], threads: [] });
});

test("an exact repeat inside the window is surfaced as covered", () => {
  const dir = tmp();
  appendRow(dir, "covered", { date: iso(3), topic: "The OpenAI lawsuit", angle: "why it matters", slug: "s1" });
  const [c] = annotate(dir, [{ topic: "the openai lawsuit", entities: ["OpenAI"] }], { recencyDays: 45 });
  assert.equal(c.seen.covered.slug, "s1");
  assert.equal(c.seen.covered.angle, "why it matters");
});

test("the same topic outside the window is not flagged", () => {
  const dir = tmp();
  appendRow(dir, "covered", { date: iso(90), topic: "The OpenAI lawsuit", slug: "s1" });
  const [c] = annotate(dir, [{ topic: "the openai lawsuit", entities: [] }], { recencyDays: 45 });
  assert.equal(c.seen.covered, null);
});

test("a shared entity plus partial overlap counts as a near match", () => {
  const dir = tmp();
  appendRow(dir, "covered", { date: iso(2), topic: "OpenAI sued over training data", entities: ["OpenAI"], slug: "s1" });
  const [c] = annotate(dir, [{ topic: "OpenAI court filing unsealed", entities: ["OpenAI"] }], { recencyDays: 45 });
  assert.equal(c.seen.covered.slug, "s1");
});

test("an unrelated topic sharing no entity is not a match", () => {
  const dir = tmp();
  appendRow(dir, "covered", { date: iso(2), topic: "OpenAI sued over training data", entities: ["OpenAI"], slug: "s1" });
  const [c] = annotate(dir, [{ topic: "Figma launches a new editor", entities: ["Figma"] }], { recencyDays: 45 });
  assert.equal(c.seen.covered, null);
});

test("positions on a shared entity are attached so the page cannot contradict itself", () => {
  const dir = tmp();
  appendRow(dir, "positions", { claim: "training on scraped data is fair use", stance: "against", entities: ["OpenAI"], slug: "s1" });
  const [c] = annotate(dir, [{ topic: "OpenAI filing", entities: ["OpenAI"] }], { recencyDays: 45 });
  assert.equal(c.seen.positions.length, 1);
  assert.equal(c.seen.positions[0].stance, "against");
});

test("a rejected topic is still recorded as covered, with its reason", () => {
  const dir = tmp();
  appendRow(dir, "covered", { date: iso(1), topic: "Gemini pricing change", slug: "s1", outcome: "rejected", reason: "too thin" });
  const [c] = annotate(dir, [{ topic: "Gemini pricing change", entities: [] }], { recencyDays: 45 });
  assert.equal(c.seen.covered.outcome, "rejected");
  assert.equal(c.seen.covered.reason, "too thin");
});

test("an unknown memory file is rejected", () => {
  assert.throws(() => appendRow(tmp(), "feelings", {}), /unknown memory file/);
});
