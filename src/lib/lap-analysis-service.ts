import { fetchOpenF1 } from "@/lib/openf1-client";
import { compareLaps } from "./lap-comparison";

type SessionInputs = Parameters<typeof compareLaps>;

export async function getLapAnalysisBySession(sessionKey: number) {
  const query = { session_key: sessionKey };
  try {
    const [laps, stints, drivers] = await Promise.all([
      fetchOpenF1<SessionInputs[0]>("/laps", query),
      fetchOpenF1<SessionInputs[1]>("/stints", query).catch(() => []),
      fetchOpenF1<SessionInputs[2]>("/drivers", query).catch(() => []),
    ]);
    return {
      rows: compareLaps(laps, stints, drivers),
      source: laps.length ? "openf1" : "openf1-waiting",
    };
  } catch {
    return { rows: [], source: "openf1-error" };
  }
}
