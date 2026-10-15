import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { readJson } from "../lib/util.mjs";
import { validatePage } from "../page/capabilities/schema.mjs";

const root = new URL("..", import.meta.url).pathname;
const packsDir = path.join(root, "test/fixtures/packs-faceless");
const good = () => readJson(path.join(root, "test/fixtures/pages/good/page.json"));
const check = (p) => validatePage(p, { packsDir, creatorExists: () => true });

test("a valid manifest produces no errors", () => {
  assert.deepEqual(check(good()), []);
});

test("every slot is required", () => {
  const p = good();
  delete p.capabilities.publisher;
  const errs = check(p);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /publisher/);
  assert.match(errs[0], /required/i);
});

test("an unknown kind is rejected and the message lists what is allowed", () => {
  const p = good();
  p.capabilities.research = { kind: "carrier-pigeon" };
  const errs = check(p);
  assert.match(errs[0], /carrier-pigeon/);
  assert.match(errs[0], /twitter/);
});

test("creator is required and must exist", () => {
  const p = good();
  delete p.creator;
  assert.match(check(p)[0], /creator/);

  const q = good();
  assert.match(validatePage(q, { packsDir, creatorExists: () => false })[0], /creators\/default/);
});

test("faceless rule: presenter none with a non-faceless pack is rejected, naming the pack", () => {
  const p = good();
  p.capabilities.style.packs = ["faceful", "faceless"];
  const errs = check(p);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /faceful/);
});

test("faceless rule does not apply when a presenter is present", () => {
  const p = good();
  p.capabilities.presenter = { kind: "heygen" };
  p.capabilities.style.packs = ["faceful"];
  assert.deepEqual(check(p), []);
});

test("style must name at least one pack", () => {
  const p = good();
  p.capabilities.style.packs = [];
  assert.match(check(p)[0], /at least one pack/);
});

test("a pack that does not exist is reported", () => {
  const p = good();
  p.capabilities.style.packs = ["ghost"];
  assert.match(check(p)[0], /ghost/);
});

test("errors accumulate rather than throwing on the first", () => {
  const p = good();
  delete p.creator;
  delete p.capabilities.memory;
  assert.equal(check(p).length, 2);
});
