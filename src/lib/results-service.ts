import { loadSessionSelection } from "./session-selection";
import { fetchOpenF1 } from "@/lib/openf1-client";

type OpenF1SessionResult = {
  dnf?: boolean;
  dns?: boolean;
  dsq?: boolean;
  driver_number: number;
  duration?: number | Array<number | null> | null;
  gap_to_leader?: number | string | Array<number | string | null> | null;
  number_of_laps?: number | null;
  meeting_key?: number;
  position?: number | null;
  session_key?: number;
};

type OpenF1Driver = {
  driver_number: number;
  broadcast_name?: string;
  full_name?: string;
  name_acronym?: string;
  team_name?: string;
};

export type ResultsRow = {
  position: string;
  driverNumber: number;
  driver: string;
  driverName: string;
  team: string;
  timeOrGap: string;
  completedLaps: string;
  status: "完赛" | "退赛" | "未起步" | "取消成绩";
};

const fallbackDriverNames: Record<number, string> = {
  1: "VER",
  4: "NOR",
  5: "BOR",
  6: "HAD",
  7: "DOO",
  10: "GAS",
  12: "ANT",
  14: "ALO",
  16: "LEC",
  18: "STR",
  22: "TSU",
  23: "ALB",
  27: "HUL",
  30: "LAW",
  31: "OCO",
  44: "HAM",
  55: "SAI",
  63: "RUS",
  81: "PIA",
  87: "BEA"
};

function pickLastValue<T>(value?: T | T[] | null) {
  if (Array.isArray(value)) {
    const filtered = value.filter((item): item is T => item !== null && item !== undefined);
    return filtered.at(-1);
  }

  return value ?? undefined;
}

function formatSeconds(seconds?: number | null) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "--";

  if (seconds >= 3600) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, "0");
    const remaining = (seconds % 60).toFixed(3).padStart(6, "0");
    return `${hours}:${minutes}:${remaining}`;
  }

  if (seconds >= 60) {
    const minutes = Math.floor(seconds / 60);
    const remaining = (seconds % 60).toFixed(3).padStart(6, "0");
    return `${minutes}:${remaining}`;
  }

  return seconds.toFixed(3);
}

function formatGap(value?: number | string | null) {
  if (value === null || value === undefined) return "--";

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed || trimmed === "0") return "0";
    if (trimmed.startsWith("+") || trimmed.toLowerCase().includes("lap")) return trimmed;
    return `+${trimmed}`;
  }

  if (!Number.isFinite(value)) return "--";
  if (value === 0) return "0";
  return `+${value.toFixed(3)}`;
}

function hasNonZeroGap(value?: number | string | null) {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim() !== "" && value.trim() !== "0";
  return Number.isFinite(value) && value !== 0;
}

function formatTimeOrGap(result: OpenF1SessionResult) {
  const gap = pickLastValue(result.gap_to_leader);
  const duration = pickLastValue(result.duration);

  if (hasNonZeroGap(gap)) return formatGap(gap);

  if (typeof duration === "number") return formatSeconds(duration);
  return "领先者";
}

function buildDriverInfoMap(drivers: OpenF1Driver[]) {
  const map = new Map<number, { name: string; team: string }>();

  for (const driver of drivers) {
    const name = driver.name_acronym || driver.broadcast_name || driver.full_name || fallbackDriverNames[driver.driver_number] || "DRIVER";
    map.set(driver.driver_number, {
      name,
      team: driver.team_name || "车队暂无"
    });
  }

  return map;
}

function getDriverInfo(driverNumber: number, driverInfo: Map<number, { name: string; team: string }>) {
  return driverInfo.get(driverNumber) ?? { name: fallbackDriverNames[driverNumber] ?? "DRIVER", team: "车队暂无" };
}

function getStatus(result: OpenF1SessionResult): ResultsRow["status"] {
  if (result.dsq) return "取消成绩";
  if (result.dns) return "未起步";
  if (result.dnf) return "退赛";
  return "完赛";
}

function sortResultsRows(a: ResultsRow, b: ResultsRow) {
  const aPosition = Number(a.position.replace("P", ""));
  const bPosition = Number(b.position.replace("P", ""));
  const positionDiff = (Number.isFinite(aPosition) ? aPosition : Number.POSITIVE_INFINITY) - (Number.isFinite(bPosition) ? bPosition : Number.POSITIVE_INFINITY);

  if (positionDiff !== 0) return positionDiff;
  return a.driverNumber - b.driverNumber;
}

export function getResultsSelectionData() {
  return loadSessionSelection({ limit: 5, resultsOnly: true });
}

export async function getResultsBySession(sessionKey: number) {
  try {
    const [results, drivers] = await Promise.all([
      fetchOpenF1<OpenF1SessionResult[]>("/session_result", { session_key: sessionKey }),
      fetchOpenF1<OpenF1Driver[]>("/drivers", { session_key: sessionKey }).catch(() => [])
    ]);

    if (!results.length) return { rows: [], source: "openf1-waiting" as const };

    const driverInfo = buildDriverInfoMap(drivers);
    const rows = results.map((result) => {
      const driver = getDriverInfo(result.driver_number, driverInfo);
      return {
        position: result.position ? `P${result.position}` : "--",
        driverNumber: result.driver_number,
        driver: `${result.driver_number} ${driver.name}`,
        driverName: driver.name,
        team: driver.team,
        timeOrGap: formatTimeOrGap(result),
        completedLaps: result.number_of_laps === null || result.number_of_laps === undefined ? "--" : String(result.number_of_laps),
        status: getStatus(result)
      } satisfies ResultsRow;
    });

    return {
      rows: rows.sort(sortResultsRows),
      source: "openf1" as const
    };
  } catch {
    return { rows: [], source: "openf1-error" as const };
  }
}
