import { test } from "node:test";
import assert from "node:assert/strict";
import { calendar2027, previewRace } from "../src/lib/atlas/season-2027.ts";
import { eventSource } from "../src/lib/event-source.ts";

test("24 official rounds, 10 sprints and no inherited data IDs", () => {
  assert.equal(new Set(calendar2027.map((r) => r.eventId)).size, 24);
  assert.deepEqual(calendar2027.filter((r) => r.isSprint).map((r) => r.round),
    [1, 3, 4, 7, 8, 10, 14, 21, 23, 24]);
  assert.deepEqual(calendar2027.filter((r) => r.needsHomologation).map((r) => r.eventId),
    ["turkey-gp-2027"]);
  for (const row of calendar2027) {
    assert.equal(eventSource(row.eventId), undefined);
    assert.equal(previewRace(row.eventId), row);
    assert.match(row.eventId, /-gp-2027$/);
    assert.equal(row.sessions.length, 5);
    assert.equal(row.sessions[2].label, row.isSprint ? "冲刺赛" : "三练");
  }
  assert.equal(previewRace("japan-gp-2026"), undefined);
  assert.equal(previewRace("netherlands-gp-2027"), undefined);
  assert.equal(eventSource("japan-gp-2026").meetingKey, 1281);
});

test("F1 race dates and local starts round-trip in each circuit's IANA zone", () => {
  const starts = calendar2027.map(({ race }) => race.date.slice(5) + " " + race.time);
  assert.deepEqual(starts, [
    "03-14 18:00", "03-21 21:00", "04-04 15:00", "04-11 15:00",
    "04-18 15:00", "05-02 16:00", "05-23 15:00", "06-06 15:00",
    "06-20 15:00", "07-04 15:00", "07-11 15:00", "07-25 15:00",
    "08-01 15:00", "09-05 15:00", "09-12 15:00", "09-26 15:00",
    "10-03 15:00", "10-10 20:00", "10-24 15:00", "10-31 14:00",
    "11-07 14:00", "11-20 20:00", "12-05 19:00", "12-12 17:00",
  ]);
  for (const { timeZone, sessions } of calendar2027) {
    const local = new Intl.DateTimeFormat("sv-SE", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
    for (const item of sessions) {
      assert.equal(local.format(new Date(item.startTime)), item.date + " " + item.time);
    }
  }
});

test("Melbourne DST, cross-month dates, Saturday in Vegas and midnight in Beijing", () => {
  const australia = previewRace("australia-gp-2027");
  assert.equal(australia.sessions[3].beijingTime, "13:00");
  assert.equal(australia.race.beijingTime, "13:00");
  assert.equal(previewRace("miami-gp-2027").dates, "04/30 – 05/02");
  assert.equal(previewRace("hungary-gp-2027").dates, "07/30 – 08/01");
  const vegas = previewRace("las-vegas-gp-2027");
  assert.equal(vegas.sessions[0].date, "2027-11-18");
  assert.equal(vegas.race.beijingDate, "11/21");
  assert.equal(vegas.race.beijingTime, "12:00");
  assert.equal(previewRace("mexico-gp-2027").race.beijingDate, "11/01");
  assert.equal(previewRace("qatar-gp-2027").race.beijingTime, "00:00");
});
