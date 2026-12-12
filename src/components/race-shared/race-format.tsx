import type { SeasonRace } from "@/lib/atlas/season-2026";
import {
  getCountryCode,
  type CalendarDisplayStatus,
} from "@/lib/atlas/race-detail";
import { getLocalCalendarEntry } from "@/lib/atlas/events-2026";
import s from "./race-format.module.css";

export const statusLabels: Record<CalendarDisplayStatus, string> = {
  completed: "已结束",
  live: "比赛周",
  next: "下一站",
  future: "未开始",
  cancelled: "已取消",
  replacement: "替补站",
  rescheduled: "已改期",
};
export function raceCopy(race: SeasonRace) {
  const entry = getLocalCalendarEntry(race);
  const [, month, day] = race.startDate.split("-").map(Number);
  const [, endMonth, endDay] = race.endDate.split("-").map(Number);
  return {
    name: entry?.raceName ?? race.name,
    circuit: entry?.circuitName ?? race.circuitName,
    location: entry?.location ?? race.city,
    country: entry?.country ?? race.country,
    round: String(race.round).padStart(2, "0"),
    dates:
      month +
      "月" +
      day +
      "日 – " +
      (month === endMonth ? "" : endMonth + "月") +
      endDay +
      "日",
  };
}
export function RaceFlag({ country }: { country: string }) {
  return (
    <span
      className={s.flag}
      data-country={getCountryCode(country)}
      role="img"
      aria-label={country}
    />
  );
}
