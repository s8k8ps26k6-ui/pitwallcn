export const OPENF1_ENDPOINTS = [
  "sessions",
  "race_control",
  "session_result",
  "drivers",
  "laps",
  "stints",
  "position",
  "intervals",
  "weather",
] as const;

export function validKey(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,7}$/.test(value);
}

export function validRequest(
  path: string,
  params: Record<string, string | number>,
) {
  if (!OPENF1_ENDPOINTS.some((name) => path === "/" + name)) return false;
  const keys = Object.keys(params);
  if (keys.length !== 1) return false;
  const key = keys[0];
  const value = String(params[key]);
  if (!validKey(value)) return false;
  if (path === "/sessions" && key === "year")
    return +value >= 2023 && +value <= new Date().getUTCFullYear();
  return (
    key === "session_key" || (path === "/sessions" && key === "meeting_key")
  );
}

// Budget is shared only inside one warm server instance.
export function instanceBudget(limit: number, periodMs: number) {
  let start = 0,
    count = 0;
  return (now: number) => {
    if (now - start >= periodMs) {
      start = now;
      count = 0;
    }
    return ++count <= limit;
  };
}
