"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircuitOutline } from "../race-shared/circuit-outline";
import { raceCopy, RaceFlag, statusLabels } from "../race-shared/race-format";
import { Icon } from "../icon";
import {
  getCalendarDisplayStatus,
  type UnifiedRace,
} from "@/lib/atlas/race-detail";
import type { SeasonSelectionPhase } from "@/lib/atlas/season-2026";
import s from "./season-calendar.module.css";

type Props = {
  races: readonly UnifiedRace[];
  currentEventId: string;
  phase: SeasonSelectionPhase;
};

export function SeasonCalendar({ races, currentEventId, phase }: Props) {
  const event = useSearchParams().get("event");
  const [sprint, setSprint] = useState(false);
  useEffect(() => {
    if (event)
      document
        .getElementById("race-" + event)
        ?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [event]);

  const featured =
    phase === "off-season"
      ? "收官站"
      : phase === "current"
        ? "当前站"
        : "下一站";
  const sprintCount = races.filter((row) => row.race.isSprint).length;
  const months = new Map<string, string>();
  for (const { race, eventId } of races) {
    if (sprint && !race.isSprint) continue;
    const month = race.startDate.slice(5, 7);
    if (!months.has(month)) months.set(month, eventId);
  }
  return (
    <main className={s.page}>
      <header className={s.intro}>
        <div>
          <h1>
            赛季赛历 <span>2026</span>
          </h1>
          <p>
            {races.length} 站大奖赛，含 {sprintCount} 个冲刺周末
          </p>
        </div>
        <Link href="/atlas-v2">
          <Icon name="globe" size={18} />
          探索 Atlas
          <Icon name="arrow" size={16} />
        </Link>
      </header>
      <div className={s.tools}>
        <div role="group" aria-label="筛选赛制">
          <button aria-pressed={!sprint} onClick={() => setSprint(false)}>
            全部赛站
          </button>
          <button aria-pressed={sprint} onClick={() => setSprint(true)}>
            冲刺周末
          </button>
        </div>
        <div>
          <a
            onClick={() => setSprint(false)}
            href={"#race-" + races[0].eventId}
          >
            揭幕站
          </a>
          <a onClick={() => setSprint(false)} href={"#race-" + currentEventId}>
            {featured}
            <Icon name="down" size={14} />
          </a>
        </div>
      </div>
      <nav aria-label="按月份定位" className={s.months}>
        {Array.from(months, ([month, id]) => (
          <a href={"#race-" + id} key={month}>
            {Number(month)}月
          </a>
        ))}
      </nav>
      <div>
        {races.map((row) => {
          const { race, eventId } = row;
          const info = raceCopy(race);
          const status = getCalendarDisplayStatus(row, phase, currentEventId);
          return (
            <Link
              className={s.row}
              id={"race-" + eventId}
              key={eventId}
              href={("/races/" + row.season + "/" + eventId) as Route}
              hidden={sprint && !race.isSprint}
              data-calendar-status={status}
              data-highlight={event === eventId}
              aria-label={
                info.name +
                " · " +
                info.dates +
                (race.isSprint ? " · 冲刺周末" : "") +
                " · " +
                statusLabels[status]
              }
            >
              <span className={s.round}>R{info.round}</span>
              <RaceFlag country={race.country} />
              <span className={s.venue}>
                <strong>{info.name}</strong>
                <span>{info.circuit}</span>
              </span>
              <span className={s.format}>
                {race.isSprint ? "冲刺周末" : ""}
              </span>
              <CircuitOutline
                outline={row.circuit?.outline}
                className={s.trace}
                title={info.circuit + "轮廓"}
              />
              <span className={s.date}>{info.dates}</span>
              <span className={s.status}>{statusLabels[status]}</span>
              <Icon name="next" size={17} />
            </Link>
          );
        })}
      </div>
      <footer>
        <span>{sprint ? sprintCount : races.length} 站</span>
        <a href="#main-content">
          回到顶部
          <Icon name="up" size={16} />
        </a>
      </footer>
    </main>
  );
}
