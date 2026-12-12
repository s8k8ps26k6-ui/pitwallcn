import test from "node:test";
import assert from "node:assert/strict";
import { eventSource, belongsToEvent } from "../src/lib/event-source.ts";
import { getSeason2026 } from "../src/lib/atlas/season-2026.ts";

test("one meeting per local race, with distinct US and Spanish events", () => {
  const races = getSeason2026();
  const ids = races.map((r) => eventSource(r.eventId).meetingKey);
  assert.equal(new Set(ids).size, races.length);
  assert.deepEqual(
    [1284, 1297, 1300, 1287, 1294],
    [
      "miami",
      "united-states",
      "las-vegas",
      "barcelona-catalunya",
      "madrid",
    ].map((id) => eventSource(id + "-gp-2026").meetingKey),
  );
});
test("reject wrong season, circuit, meeting and cancellation", () => {
  const row = { year: 2026, meeting_key: 1281, circuit_key: 46 };
  assert.ok(belongsToEvent(row, "japan-gp-2026"));
  for (const change of [
    { year: 2025 },
    { meeting_key: 1280 },
    { circuit_key: 49 },
    { is_cancelled: true },
  ]) {
    assert.equal(belongsToEvent({ ...row, ...change }, "japan-gp-2026"), false);
  }
});
test("weekend boundaries follow the circuit local date", () => {
  const status = (time, id) =>
    getSeason2026(new Date(time)).find((r) => r.id === id).status;
  assert.equal(status("2026-11-22T06:59Z", "las-vegas"), "current");
  assert.equal(status("2026-11-22T08:00Z", "las-vegas"), "completed");
  assert.equal(status("2026-03-29T15:00Z", "japan"), "completed");
});
