import test from "node:test";
import assert from "node:assert/strict";
import { predictionView } from "../src/lib/atlas/prediction.ts";
const event = "fixture",
  start = "2026-03-08T04:00:00Z";
const at = (h) => "2026-03-07T" + h + ":00:00Z";
const ids = ["a", "b", "c"];
function fixture() {
  const base = {
    event_id: event,
    race_start_at: start,
    publication_status: "research_only",
  };
  return {
    ...base,
    model: "v0.4",
    version: 1,
    roster: Object.fromEntries(
      ids.map((id) => [id, { name: id, team: "T", color: "#123456" }]),
    ),
    windows: {
      post_fp1: {
        status: "frozen",
        opens: at(10),
        closes: at(12),
        frozen_at: at(11),
        forecast: {
          ...base,
          reader_version: "1.0",
          status: "available",
          stage: "post_fp1",
          data_kind: "synthetic",
          as_of: at(10),
          generated_at: at(11),
          drivers: ids.map((driver_id, i) => ({
            driver_id,
            predicted_rank: i + 1,
            win_probability: [0.5, 0.3, 0.2][i],
            podium_probability: 1,
          })),
        },
      },
      post_fp2: { opens: at(12), closes: at(14), status: "collecting" },
    },
  };
}
const read = (input, now = at(13), synthetic = true) =>
  predictionView(input, event, start, Date.parse(now), synthetic, false);
test("latest frozen history remains separate from pending and expired stages", () => {
  const d = fixture(),
    result = read(d);
  assert.equal(result.latest, 0);
  assert.equal(result.current, 1);
  assert.equal(result.history[1].state, "collecting");
  assert.equal(read(d, at(15)).history[1].state, "expired");
  assert.equal(read(d, at("09")).latest, -1);
  assert.equal(result.history[0].rows[0].dist, undefined);
  assert.throws(() => read(d, at(13), false));
});
test("reject mismatched snapshots, clocks, probabilities and model", () => {
  for (const patch of [
    { event_id: "other" },
    { reader_version: "2" },
    { stage: "post_fp2" },
    { generated_at: at(14) },
    { publication_status: "public" },
    { race_start_at: at(14) },
  ]) {
    const d = fixture();
    Object.assign(d.windows.post_fp1.forecast, patch);
    assert.throws(() => read(d));
  }
  for (const patch of [
    { driver_id: "b" },
    { predicted_rank: 2 },
    { win_probability: 0 },
    { podium_probability: null },
    { rank_probabilities: [1, 1, 1] },
  ]) {
    const d = fixture();
    Object.assign(d.windows.post_fp1.forecast.drivers[0], patch);
    assert.throws(() => read(d));
  }
  assert.throws(() => read({ ...fixture(), model: "v0.5 annual" }));
});
test("official results join by ID without changing the snapshot or leaking fields", () => {
  const d = fixture();
  d.classification = {
    event_id: event,
    official: true,
    published_at: "2026-03-08T07:00:00Z",
    positions: { c: 1, a: 2, b: 3 },
  };
  d.roster.a.internal = "secret";
  const before = structuredClone(d);
  assert.throws(() => read(d));
  const view = read(d, "2026-03-08T08:00:00Z");
  assert.equal(view.history[0].rows[0].actual, 2);
  assert(!JSON.stringify(view).includes("secret"));
  assert.deepEqual(d, before);
});
