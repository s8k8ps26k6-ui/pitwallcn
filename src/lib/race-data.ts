import type { Route } from "next";

export const raceDataViews = [
  { key: "results", label: "成绩", title: "比赛结果", icon: "podium" },
  { key: "race-control", label: "赛控", title: "赛会控制", icon: "flag" },
  { key: "lap-analysis", label: "圈速", title: "圈速分析", icon: "stopwatch" },
  { key: "weather", label: "天气", title: "赛道天气", icon: "cloud" },
] as const;

export type RaceDataView = (typeof raceDataViews)[number]["key"];

export function raceDataView(value: unknown): RaceDataView {
  return raceDataViews.find((item) => item.key === value)?.key ?? "results";
}

/** An explicit session must survive every view change, even when invalid. */
export function raceDataHref(
  eventId: string | undefined,
  view: RaceDataView,
  session?: number | string | string[],
): Route {
  const path = eventId
    ? `/races/2026/${encodeURIComponent(eventId)}`
    : `/${view}`;
  const query = new URLSearchParams();
  if (eventId) {
    query.set("section", "data");
    if (view !== "results") query.set("view", view);
  }
  if (session !== undefined) {
    for (const key of Array.isArray(session) ? session : [session]) {
      query.append("session", String(key));
    }
  }
  return (query.size ? `${path}?${query}` : path) as Route;
}
