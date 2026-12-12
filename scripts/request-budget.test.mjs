import { test } from "node:test";
import assert from "node:assert/strict";
import { validRequest, instanceBudget } from "../src/lib/openf1-validation.ts";

test("only single scoped provider requests", () => {
  assert.ok(validRequest("/weather", { session_key: 11253 }));
  assert.ok(validRequest("/sessions", { meeting_key: 1281 }));
  for (const path of ["/weather", "/laps", "/sessions"]) {
    for (const key of ["latest", "1e3", "-1", " 4", "0", "123456789"]) {
      assert.equal(validRequest(path, { session_key: key }), false);
    }
    assert.equal(validRequest(path, {}), false);
    assert.equal(validRequest(path, { session_key: 1, extra: 3 }), false);
  }
  assert.equal(validRequest("/car_data", { session_key: 11253 }), false);
});
test("instance budget resets at the boundary", () => {
  const check = instanceBudget(2, 1000);
  assert.deepEqual([1000, 1200, 1999, 2000].map(check), [
    true,
    true,
    false,
    true,
  ]);
});
