type Lap = {
  driver_number: number;
  lap_number: number;
  lap_duration?: number | null;
  duration_sector_1?: number | null;
  duration_sector_2?: number | null;
  duration_sector_3?: number | null;
};

type Stint = {
  driver_number: number;
  compound?: string;
  lap_start?: number;
  lap_end?: number;
};

type Driver = {
  driver_number: number;
  broadcast_name?: string;
  full_name?: string;
  name_acronym?: string;
};

function time(seconds?: number | null) {
  if (!seconds || seconds < 0 || !Number.isFinite(seconds)) return "—";
  const ms = Math.round(seconds * 1000);
  return `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(3).padStart(6, "0")}`;
}

function sector(seconds?: number | null) {
  return seconds && seconds > 0 && Number.isFinite(seconds)
    ? seconds.toFixed(3)
    : "—";
}

/** Compare recorded lap times, independently of race positions and live intervals. */
export function compareLaps(laps: Lap[], stints: Stint[], drivers: Driver[]) {
  const names = new Map(
    drivers.map((row) => [
      row.driver_number,
      row.name_acronym || row.broadcast_name || row.full_name,
    ]),
  );
  const tyres = new Map<number, Stint>();
  for (const stint of stints) {
    const previous = tyres.get(stint.driver_number);
    if (!previous || (stint.lap_start ?? 0) > (previous.lap_start ?? 0))
      tyres.set(stint.driver_number, stint);
  }
  const times = new Map<number, { latest: Lap; best: number }>();
  for (const lap of laps) {
    const row = times.get(lap.driver_number) ?? { latest: lap, best: Infinity };
    if (lap.lap_number > row.latest.lap_number) row.latest = lap;
    if (lap.lap_duration && lap.lap_duration > 0)
      row.best = Math.min(row.best, lap.lap_duration);
    times.set(lap.driver_number, row);
  }
  const sorted = [...times.values()].sort(
    (a, b) =>
      a.best - b.best || a.latest.driver_number - b.latest.driver_number,
  );
  let rank = 0;
  return sorted.map(({ latest, best }, index) => {
    if (best !== sorted[index - 1]?.best) rank = index + 1;
    const driverNumber = latest.driver_number;
    const name = names.get(driverNumber);
    const stint = tyres.get(driverNumber);
    const range =
      stint?.lap_start && stint.lap_end
        ? ` ${stint.lap_start}–${stint.lap_end}`
        : "";
    const timed = Number.isFinite(best);
    return {
      driver: name ? `${driverNumber} ${name}` : String(driverNumber),
      bestLap: time(best),
      latestLap: time(latest.lap_duration),
      laps: latest.lap_number,
      position: timed ? String(rank).padStart(2, "0") : "—",
      gap: timed && rank > 1 ? `+${(best - sorted[0].best).toFixed(3)}` : "—",
      stint: stint?.compound ? stint.compound + range : "—",
      s1: sector(latest.duration_sector_1),
      s2: sector(latest.duration_sector_2),
      s3: sector(latest.duration_sector_3),
    };
  });
}
