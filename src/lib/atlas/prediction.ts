export const stages = [
  "post_fp1",
  "post_fp2",
  "post_fp3",
  "post_qualifying",
] as const;
type Driver = {
  driver_id: string;
  predicted_rank: number;
  win_probability: number;
  podium_probability: number;
  rank_probabilities?: number[];
};
type Snapshot = {
  reader_version: string;
  stage: string;
  event_id: string;
  publication_status: string;
  data_kind: string;
  as_of: string;
  generated_at: string;
  race_start_at: string;
  status: string;
  drivers: Driver[];
};
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid prediction");
}
function time(s: string) {
  check(
    typeof s === "string" &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s.slice(0, 10)).toISOString().startsWith(s.slice(0, 10)),
  );
  return Date.parse(s);
}
function probability(n: number) {
  check(Number.isFinite(n) && n >= 0 && n <= 1);
  return n;
}
function sum(values: number[], target: number) {
  check(
    Math.abs(values.reduce((a, b) => a + probability(b), 0) - target) < 0.0001,
  );
}

type LedgerRecord = {
  default: string;
  publication_status: string;
  simulation: boolean;
  session_key: number;
  frozen_at: string;
  models: Record<string, Snapshot & { schema_version: string }>;
};
export type EventContext = {
  meeting: number;
  eventId: string;
  start: string;
  now: number;
  replay: boolean;
};
export type Classification = Map<
  string,
  { team: string; color?: string; actual?: number }
>;

// A replay is a trusted v0.4 reader export with OpenF1 driver codes.
// Never infer a replay from the clock or fall back to the challenger.
export function readStage(
  input: unknown,
  stage: (typeof stages)[number],
  ctx: EventContext,
  sessionKey?: number,
) {
  const record = input as LedgerRecord;
  if (!ctx.replay) {
    check(
      record.default === "v0.4" &&
        record.simulation === false &&
        record.publication_status === "research_only" &&
        Number.isSafeInteger(record.session_key) &&
        record.session_key > 0 &&
        (sessionKey === undefined || record.session_key === sessionKey),
    );
  }
  const f = ctx.replay ? (input as Snapshot) : record.models["v0.4"];
  const start = time(ctx.start),
    cutoff = time(f.as_of),
    generated = time(f.generated_at);
  check(
    f.reader_version === "1.0" &&
      f.publication_status === "research_only" &&
      f.data_kind === (ctx.replay ? "historical" : "current") &&
      (f.event_id === "openf1:" + ctx.meeting ||
        (ctx.replay && f.event_id === ctx.eventId)) &&
      f.stage === stage &&
      time(f.race_start_at) === start &&
      cutoff >= start - 7 * 86400000 &&
      cutoff < start &&
      cutoff <= generated &&
      generated <= ctx.now,
  );
  if (!ctx.replay) {
    const frozen = time(record.frozen_at);
    check(
      record.models["v0.4"].schema_version === "0.2.0" &&
        generated <= frozen &&
        frozen < start &&
        frozen <= ctx.now &&
        f.status === "available",
    );
  }
  const drivers = f.drivers;
  check(Array.isArray(drivers));
  if (f.status === "insufficient_data" && !drivers.length)
    return { state: "insufficient", generated };
  check(
    f.status === "available" &&
      drivers.length >= 2 &&
      new Set(drivers.map((d) => d.driver_id)).size === drivers.length,
  );
  sum(
    drivers.map((d) => d.win_probability),
    1,
  );
  sum(
    drivers.map((d) => d.podium_probability),
    Math.min(3, drivers.length),
  );
  const distributed = drivers[0].rank_probabilities !== undefined;
  check(ctx.replay || distributed);
  const rows = drivers.map((d, j) => {
    const id = d.driver_id,
      dist = d.rank_probabilities;
    check(
      typeof id === "string" &&
        /^[A-Z]{3}$/.test(id) &&
        d.predicted_rank === j + 1 &&
        d.win_probability <= d.podium_probability &&
        (!j || drivers[j - 1].win_probability >= d.win_probability),
    );
    check((dist !== undefined) === distributed);
    if (dist !== undefined) {
      check(Array.isArray(dist) && dist.length === drivers.length);
      sum(dist, 1);
    }
    return {
      id,
      rank: d.predicted_rank,
      win: d.win_probability,
      podium: d.podium_probability,
      dist,
    };
  });
  if (distributed)
    drivers.forEach((_, i) =>
      sum(
        drivers.map((d) => d.rank_probabilities![i]),
        1,
      ),
    );
  return { state: ctx.replay ? "replay" : "frozen", generated, rows };
}

export function predictionView(
  history: (
    | ReturnType<typeof readStage>
    | { state: string; rows?: undefined; generated?: undefined }
  )[],
  ctx: EventContext,
  classification: Classification,
) {
  let latest = -1,
    current = -1;
  const result = history.map((entry, i) => {
    if (entry.state !== "missing" && entry.state !== "absent") current = i;
    if (entry.rows) latest = i;
    return {
      ...entry,
      rows: entry.rows?.map((row) => {
        const driver = classification.get(row.id);
        return {
          ...row,
          name: row.id,
          team: driver?.team,
          color: driver?.color,
          actual: driver?.actual,
        };
      }),
    };
  });
  return {
    history: result,
    latest,
    current,
    replay: ctx.replay,
    started: time(ctx.start) <= ctx.now,
    finished: result.some((s) => s.rows?.some((r) => r.actual !== undefined)),
  };
}
export type Prediction = ReturnType<typeof predictionView>;
