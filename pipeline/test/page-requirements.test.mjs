import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRequirements } from "../page/requirements.mjs";

const page = (caps) => ({
  handle: "t", name: "T", creator: "default",
  capabilities: {
    research: { kind: "none" }, voice: { kind: "elevenlabs" }, presenter: { kind: "none" },
    style: { kind: "packs", packs: ["x"] }, publisher: { kind: "folder" },
    policy: { kind: "draft-queue" }, memory: { kind: "standard" }, ...caps
  }
});
const opts = (env = {}, bins = []) => ({ env, hasBin: (b) => bins.includes(b) });

test("a page whose keys are present is ready, and costs the sum of its capabilities", () => {
  const r = resolveRequirements(page(), opts({ ELEVENLABS_API_KEY: "k" }));
  assert.equal(r.ready, true);
  assert.equal(r.costPerPost, 0.10);
  assert.deepEqual(r.missing, []);
});

test("a missing env key makes the page not ready and carries its setup anchor", () => {
  const r = resolveRequirements(page(), opts({}));
  assert.equal(r.ready, false);
  const voice = r.capabilities.find((c) => c.slot === "voice");
  assert.equal(voice.met, false);
  assert.deepEqual(voice.missing.env, ["ELEVENLABS_API_KEY"]);
  assert.match(voice.setup, /#elevenlabs/);
});

test("the cheapest satisfied path wins, and its runner and cost are reported", () => {
  const r = resolveRequirements(
    page({ presenter: { kind: "heygen" } }),
    opts({ HEYGEN_API_KEY: "k", HEYGEN_AVATAR_ID: "a", ELEVENLABS_API_KEY: "k" }, ["heygen"])
  );
  const p = r.capabilities.find((c) => c.slot === "presenter");
  assert.equal(p.met, true);
  assert.equal(p.path, "api");
  assert.equal(p.runner, "script");
  assert.equal(p.cost.usd, 1.73);
  assert.equal(r.costPerPost, 1.83);
});

test("an mcp leg is reported as agent-checked and is not met on its own", () => {
  const r = resolveRequirements(page({ research: { kind: "twitter" } }), opts({ ELEVENLABS_API_KEY: "k" }));
  const research = r.capabilities.find((c) => c.slot === "research");
  assert.equal(research.met, false);
  assert.deepEqual(research.agentChecked, ["tweetapi"]);
  assert.deepEqual(research.missing.mcp, ["tweetapi"]);
  assert.equal(r.ready, false);
});

test("confirming an mcp server satisfies that leg", () => {
  const r = resolveRequirements(
    page({ research: { kind: "twitter" } }),
    { ...opts({ ELEVENLABS_API_KEY: "k" }), mcpConfirmed: ["tweetapi"] }
  );
  assert.equal(r.capabilities.find((c) => c.slot === "research").met, true);
  assert.equal(r.ready, true);
});

test("when no path is satisfied, the first path's gaps are the reported ones", () => {
  const r = resolveRequirements(page({ presenter: { kind: "heygen" } }), opts({ ELEVENLABS_API_KEY: "k" }));
  const p = r.capabilities.find((c) => c.slot === "presenter");
  assert.equal(p.met, false);
  assert.equal(p.path, "api");
  assert.deepEqual(p.missing.bins, ["heygen"]);
  assert.deepEqual(p.missing.env, ["HEYGEN_API_KEY", "HEYGEN_AVATAR_ID"]);
});

test("per-run costs are summed separately from per-post costs", () => {
  const r = resolveRequirements(page(), opts({ ELEVENLABS_API_KEY: "k" }));
  assert.equal(r.costPerRun, 0);
});
