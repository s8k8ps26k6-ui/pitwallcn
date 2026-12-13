import { test } from "node:test";
import assert from "node:assert/strict";
import { compareLaps } from "../src/lib/lap-comparison.ts";

test("rank by fastest recorded lap, keep the last lap and tyres in sequence", () => {
  const rows = compareLaps(
    [
      {
        driver_number: 2,
        lap_number: 5,
        lap_duration: 66.234,
        duration_sector_1: 22.3,
      },
      { driver_number: 4, lap_number: 4, lap_duration: 65.004 },
      { driver_number: 5, lap_number: 8, lap_duration: null },
      { driver_number: 2, lap_number: 3, lap_duration: 64.501 },
      { driver_number: 7, lap_number: 1, lap_duration: 64.501 },
      { driver_number: 2, lap_number: 1, lap_duration: 0 },
    ],
    [
      { driver_number: 2, lap_start: 5, lap_end: 5, compound: "HARD" },
      { driver_number: 2, lap_start: 1, lap_end: 4, compound: "SOFT" },
    ],
    [{ driver_number: 2, name_acronym: "ABC" }],
  );
  assert.deepEqual(
    rows.map((r) => [r.driver, r.position, r.bestLap, r.gap]),
    [
      ["2 ABC", "01", "1:04.501", "—"],
      ["7", "01", "1:04.501", "—"],
      ["4", "03", "1:05.004", "+0.503"],
      ["5", "—", "—", "—"],
    ],
  );
  assert.equal(rows[0].latestLap, "1:06.234");
  assert.equal(rows[0].s1, "22.300");
  assert.equal(rows[0].stint, "HARD 5–5");
  assert.deepEqual(compareLaps([], [], []), []);
});
