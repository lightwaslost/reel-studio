import assert from "node:assert/strict";
import { test } from "node:test";
import { joinPads, keepFor, pausePreset } from "../lib/pauses.mjs";

const raw = pausePreset("raw");

test("sentence ends keep more air than commas, commas more than word gaps", () => {
  assert.ok(keepFor("him.", raw) > keepFor("room,", raw));
  assert.ok(keepFor("room,", raw) > keepFor("tiny", raw));
  assert.equal(keepFor('"SPY."', raw), raw.sentence);
  assert.equal(keepFor("card?", raw), raw.sentence);
});

test("a joint never keeps more silence than the gap had", () => {
  const { tail, lead } = joinPads("him.", 0.3, raw);
  assert.ok(Math.abs(tail + lead - 0.3) < 1e-9);
  const long = joinPads("him.", 2, raw);
  assert.ok(Math.abs(long.tail + long.lead - raw.sentence) < 1e-9);
  assert.ok(long.lead <= 0.06 && long.lead > 0);
});

test("clean preset only trims long pauses and keeps more", () => {
  const clean = pausePreset("clean");
  assert.ok(clean.maxGap > raw.maxGap);
  assert.ok(clean.sentence >= raw.sentence);
});

test("overrides and unknown presets", () => {
  assert.equal(pausePreset("raw", { sentence: "0.6", comma: undefined }).sentence, 0.6);
  assert.equal(pausePreset("raw", { comma: undefined }).comma, raw.comma);
  assert.throws(() => pausePreset("fast"), /unknown pause preset/);
});
