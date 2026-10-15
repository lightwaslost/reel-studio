import { test } from "node:test";
import assert from "node:assert/strict";
import { SLOTS, descriptorFor, kindsFor, allDescriptors } from "../page/capabilities/index.mjs";

test("every slot in the spec is registered", () => {
  assert.deepEqual(SLOTS, ["research", "voice", "presenter", "style", "publisher", "policy", "memory"]);
});

test("each descriptor declares its slot, id and at least one path", () => {
  for (const d of allDescriptors()) {
    assert.ok(SLOTS.includes(d.slot), `${d.id} has an unknown slot ${d.slot}`);
    assert.ok(d.label, `${d.id} has no label`);
    assert.ok(Array.isArray(d.paths) && d.paths.length > 0, `${d.id} has no paths`);
    for (const p of d.paths) {
      assert.ok(["script", "agent"].includes(p.runner), `${d.id}.${p.id} has a bad runner`);
      for (const key of ["bins", "env", "mcp"]) {
        assert.ok(Array.isArray(p.requires[key]), `${d.id}.${p.id} requires.${key} must be an array`);
      }
    }
  }
});

test("the MCP-satisfied HeyGen path runs as agent, the CLI path as script", () => {
  const d = descriptorFor("presenter", "heygen");
  const api = d.paths.find((p) => p.id === "api");
  const plan = d.paths.find((p) => p.id === "plan");
  assert.equal(api.runner, "script");
  assert.ok(api.requires.bins.includes("heygen"));
  assert.equal(plan.runner, "agent");
  assert.ok(plan.requires.mcp.includes("heygen"));
});

test("twitter research is agent-run and needs the tweetapi MCP server", () => {
  const d = descriptorFor("research", "twitter");
  assert.equal(d.paths[0].runner, "agent");
  assert.deepEqual(d.paths[0].requires.mcp, ["tweetapi"]);
});

test("kindsFor lists what a slot accepts, and voice:none is not a kind", () => {
  assert.deepEqual(kindsFor("research").sort(), ["none", "rss", "twitter"]);
  assert.deepEqual(kindsFor("voice").sort(), ["elevenlabs", "tts"]);
  assert.deepEqual(kindsFor("presenter").sort(), ["heygen", "none"]);
});

test("descriptorFor returns undefined for an unknown kind", () => {
  assert.equal(descriptorFor("research", "carrier-pigeon"), undefined);
});

test("implementations are stubs in M1", async () => {
  const d = await import("../page/capabilities/research/rss.mjs");
  await assert.rejects(() => d.run({}), /not implemented in M1/);
});
