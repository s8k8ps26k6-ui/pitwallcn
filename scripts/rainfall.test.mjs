import assert from "node:assert/strict";
import { test } from "node:test";
import { readRainfall, summarizeRainfall } from "../src/lib/rainfall.ts";

test("only explicit zero or false means dry", () => {
  for (const value of [undefined, null, "", "0", -1, NaN, Infinity]) {
    assert.equal(readRainfall(value), null);
  }
  for (const value of [0, false]) assert.equal(readRainfall(value), false);
  for (const value of [1, 0.5, true]) assert.equal(readRainfall(value), true);
});

test("rain frequency excludes gaps and distinguishes no readings from zero rain", () => {
  const summary = (...values) =>
    summarizeRainfall(values.map((value) => ({ rainfall: readRainfall(value) })));
  assert.equal(summary(), null);
  assert.equal(summary(undefined, null), null);
  assert.deepEqual(summary(0, null), { observed: 1, rainy: 0 });
  assert.deepEqual(summary(null, true, 0, 1, undefined), { observed: 3, rainy: 2 });
});
