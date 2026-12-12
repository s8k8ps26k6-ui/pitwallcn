import { test } from "node:test";
import assert from "node:assert/strict";
import { sessionOptions } from "../src/lib/session-options.ts";

const now = Date.parse("2026-11-11T12:00Z");
const record = (session_key, session_name, day) => ({
  session_key,
  session_name,
  date_start: `2026-11-${String(day).padStart(2, "0")}T12:00Z`,
});
const rows = [
  record(1, "Race", 7),
  record(2, "Sprint", 8),
  record(3, "Practice 1", 9),
  record(4, "Qualifying", 10),
  record(5, "Sprint Qualifying", 11),
  record(6, "Race", 12),
  record(0, "Race", 10),
  record(7, "Race", 99),
];
test("results exclude practice, sprint qualifying, invalid and future rows", () => {
  assert.deepEqual(
    sessionOptions(rows, now, true).map((row) => row.sessionKey),
    [1, 2, 4],
  );
});
test("weather, laps and control keep all started sessions, newest first", () => {
  assert.deepEqual(
    sessionOptions(rows, now, false).map((row) => row.sessionKey),
    [5, 4, 3, 2, 1],
  );
});
