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
// Empty reader response for contract validation.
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

// In-memory contract fixture only. Never write this to a season archive.
function ledgerFixture(stage, sessionKey, ids, generated) {
  const drivers = ids.map((driver_id, i) => {
    const probabilities = [0.4, 0.3, 0.2, 0.1].map(
      (_, j, weights) => weights[(i - j + 4) % 4],
    );
    return {
      driver_id,
      predicted_rank: i + 1,
      win_probability: probabilities[0],
      podium_probability: 1 - probabilities[3],
      rank_probabilities: probabilities,
      expected_rank: probabilities.reduce((sum, p, k) => sum + (k + 1) * p, 0),
    };
  });
  const model = {
    ...empty,
    stage,
    data_kind: "current",
    status: "available",
    as_of: generated,
    generated_at: generated,
    schema_version: "0.2.0",
    distribution: { method: "plackett_luce_gumbel", trials: 20000, seed: 1 },
    drivers,
  };
  return {
    default: "v0.4",
    simulation: false,
    session_key: sessionKey,
    publication_status: "research_only",
    frozen_at: generated,
    models: { "v0.4": model },
  };
}

test("native ledger selects the default, preserves stages and joins results by code", () => {
  const live = { ...context, replay: false };
  const ids = ["TAA", "TBB", "TCC", "TDD"];
  const fp1 = ledgerFixture(stages[0], 1, ids, "2026-12-04T11:00:00Z");
  const qualifying = ledgerFixture(
    stages[3],
    4,
    ids.toReversed(),
    "2026-12-05T16:00:00Z",
  );
  qualifying.models.annual = {
    ...qualifying.models["v0.4"],
    drivers: fp1.models["v0.4"].drivers,
  };
  const before = structuredClone(qualifying);
  const history = [
    readStage(fp1, stages[0], live, 1),
    { state: "missing" },
    { state: "abstained" },
    readStage(qualifying, stages[3], live, 4),
  ];
  const view = predictionView(
    history,
    live,
    new Map([["TDD", { team: "Test", actual: 2 }]]),
  );
  assert.equal(view.latest, 3);
  assert.equal(view.history[0].rows[0].id, "TAA");
  assert.equal(view.history[3].rows[0].id, "TDD");
  assert.deepEqual(view.history[3].rows[0].dist, [0.4, 0.1, 0.2, 0.3]);
  assert.equal(view.history[3].rows[0].actual, 2);
  assert.equal(view.history[0].rows[3].actual, 2);
  assert.equal(view.history[3].rows[1].actual, undefined);
  assert.equal(view.history[3].rows[0].rank, 1);
  assert(!/annual|distribution|seed|models/.test(JSON.stringify(view)));
  assert.deepEqual(qualifying, before);
  assert.throws(() => readStage(qualifying, stages[3], live, 1));
  assert.throws(() =>
    readStage({ ...qualifying, frozen_at: context.start }, stages[3], live),
  );
  for (const patch of [
    { win_probability: 1.2 },
    { driver_id: "TCC" },
    { rank_probabilities: [1] },
    { predicted_rank: 4 },
  ]) {
    const invalid = structuredClone(qualifying);
    Object.assign(invalid.models["v0.4"].drivers[0], patch);
    assert.throws(() => readStage(invalid, stages[3], live));
  }
});
