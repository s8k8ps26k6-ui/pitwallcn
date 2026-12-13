import test from "node:test";
import assert from "node:assert/strict";
import {
  readStage,
  predictionView,
  stages,
} from "../src/lib/atlas/prediction.ts";

const context = {
  meeting: 1302,
  eventId: "abu-dhabi-gp-2026",
  start: "2026-12-06T13:00:00Z",
  now: Date.parse("2026-12-13T00:00:00Z"),
  replay: true,
};
// Contract-only empty response. No driver forecasts or replay data in source control.
const empty = {
  reader_version: "1.0",
  publication_status: "research_only",
  data_kind: "historical",
  event_id: "openf1:1302",
  stage: "post_qualifying",
  race_start_at: context.start,
  as_of: "2026-12-05T16:00:00Z",
  generated_at: "2026-12-12T00:00:00Z",
  status: "insufficient_data",
  drivers: [],
};
test("historical generation can follow the race but cutoff cannot", () => {
  const stage = readStage(empty, empty.stage, context);
  assert.equal(stage.state, "insufficient");
  for (const patch of [
    { as_of: context.start },
    { generated_at: "invalid" },
    { event_id: "openf1:1299" },
    { stage: "post_fp2" },
    { data_kind: "current" },
    { publication_status: "public" },
    { reader_version: "2.0" },
    { status: "available" },
    { race_start_at: empty.as_of },
  ]) {
    assert.throws(() =>
      readStage({ ...empty, ...patch }, empty.stage, context),
    );
  }
});
test("ledger never accepts verification records, reader replays or annual as default", () => {
  const live = { ...context, replay: false };
  for (const input of [
    empty,
    { simulation: true, models: { "v0.4": empty } },
    { default: "annual", models: { annual: empty } },
    {
      default: "v0.4",
      publication_status: "research_only",
      simulation: false,
      session_key: 1,
      models: { annual: empty },
    },
  ]) {
    assert.throws(() => readStage(input, empty.stage, live));
  }
});
test("absent or abstained stages never supply a forecast", () => {
  const history = stages.map(() => ({ state: "missing" }));
  history[2] = { state: "abstained" };
  const view = predictionView(history, context, new Map());
  assert.equal(view.latest, -1);
  assert.equal(view.current, 2);
  assert.equal(view.replay, true);
  assert(!view.history.some((stage) => stage.rows));
});
