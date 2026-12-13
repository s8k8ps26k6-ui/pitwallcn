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
type Entry = { name: string; team: string; color: string };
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
type Window = {
  opens: string;
  closes: string;
  status:
    | "frozen"
    | "collecting"
    | "abstained"
    | "insufficient"
    | "expired"
    | "error"
    | "missing";
  frozen_at?: string;
  forecast?: Snapshot;
};
export type Delivery = {
  version: 1;
  event_id: string;
  race_start_at: string;
  model: "v0.4";
  publication_status: "research_only";
  roster: Record<string, Entry>;
  windows: Partial<Record<(typeof stages)[number], Window>>;
  classification?: {
    event_id: string;
    official: boolean;
    published_at: string;
    positions: Record<string, number>;
  };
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
export function predictionView(
  input: Delivery,
  event: string,
  start: string,
  now: number,
  synthetic: boolean,
  sprint: boolean,
) {
  const race = time(start);
  check(
    input.version === 1 &&
      input.event_id === event &&
      time(input.race_start_at) === race &&
      input.model === "v0.4" &&
      input.publication_status === "research_only",
  );
  check(Object.keys(input.windows).every((k) => stages.some((s) => s === k)));
  const ids = Object.keys(input.roster);
  for (const id of ids) {
    const d = input.roster[id];
    check(
      /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,99}$/.test(id) &&
        typeof d.name === "string" &&
        typeof d.team === "string" &&
        d.name.trim() &&
        d.team.trim() &&
        typeof d.color === "string" &&
        /^#[0-9a-f]{6}$/i.test(d.color),
    );
  }
  const results = input.classification;
  if (results) {
    const ranks = Object.values(results.positions);
    check(
      results.event_id === event &&
        results.official === true &&
        race < time(results.published_at) &&
        time(results.published_at) <= now &&
        ranks.length > 0 &&
        new Set(ranks).size === ranks.length,
    );
    for (const [id, n] of Object.entries(results.positions))
      check(
        ids.includes(id) && Number.isInteger(n) && n > 0 && n <= ids.length,
      );
  }
  let previous = race - 7 * 86400000;
  let latest = -1,
    current = -1;
  const history = stages.map((stage, i) => {
    const w = input.windows[stage];
    if (sprint && (i === 1 || i === 2)) {
      check(!w);
      return { state: "absent" };
    }
    if (!w) return { state: "missing" };
    const open = time(w.opens),
      close = time(w.closes);
    check(previous <= open && open < close && close <= race);
    previous = close;
    if (open > now) return { state: "future" };
    current = i;
    const f = w.forecast;
    if (!f) {
      check(
        [
          "collecting",
          "abstained",
          "insufficient",
          "expired",
          "error",
          "missing",
        ].includes(w.status),
      );
      return {
        state: w.status === "collecting" && now >= close ? "expired" : w.status,
      };
    }
    check(
      w.status === "frozen" &&
        f.reader_version === "1.0" &&
        f.event_id === event &&
        f.stage === stage &&
        f.status === "available" &&
        f.publication_status === "research_only" &&
        f.data_kind === (synthetic ? "synthetic" : "current") &&
        time(f.race_start_at) === race &&
        w.frozen_at,
    );
    const generated = time(f.generated_at),
      frozen = time(w.frozen_at);
    check(
      open <= time(f.as_of) &&
        time(f.as_of) <= generated &&
        generated <= frozen &&
        frozen < close &&
        frozen <= now,
    );
    const drivers = f.drivers;
    check(
      Array.isArray(drivers) &&
        ids.length >= 3 &&
        drivers.length === ids.length &&
        new Set(drivers.map((d) => d.driver_id)).size === ids.length,
    );
    sum(
      drivers.map((d) => d.win_probability),
      1,
    );
    sum(
      drivers.map((d) => d.podium_probability),
      3,
    );
    latest = i;
    const rows = drivers.map((d, j) => {
      const id = d.driver_id,
        dist = d.rank_probabilities;
      check(
        ids.includes(id) &&
          d.predicted_rank === j + 1 &&
          d.win_probability <= d.podium_probability &&
          (!j || drivers[j - 1].win_probability >= d.win_probability),
      );
      if (dist !== undefined) {
        check(Array.isArray(dist) && dist.length === ids.length);
        sum(dist, 1);
      }
      const { name, team, color } = input.roster[id];
      return {
        id,
        name,
        team,
        color,
        rank: j + 1,
        win: d.win_probability,
        podium: d.podium_probability,
        dist,
        actual: results?.positions[id],
      };
    });
    return { state: "frozen", generated, rows };
  });
  return {
    history,
    latest,
    current,
    synthetic,
    finished: !!results,
    started: now >= race,
  };
}
export type Prediction = ReturnType<typeof predictionView>;
