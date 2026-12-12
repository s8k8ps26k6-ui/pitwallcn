import Link from "next/link";
import type { Route } from "next";
import { useEffect, useState, type CSSProperties } from "react";
import type { UnifiedRace } from "@/lib/atlas/race-detail";
import { getVenueLight } from "@/lib/event-theme";
import { Icon } from "../icon";
import { CircuitOutline } from "../race-shared/circuit-outline";
import { raceCopy, RaceFlag } from "../race-shared/race-format";
import type { useRaceSheet } from "./use-race-sheet";
import {
  WeekendSchedule,
  formatTime,
  scheduleFor,
  CircuitFacts,
} from "./weekend-schedule";
import styles from "./race-panel.module.css";

type Props = {
  entry: UnifiedRace;
  events: UnifiedRace[];
  now: Date | null;
  compact: boolean;
  panelOpen: boolean;
  phase: string;
  sheet: ReturnType<typeof useRaceSheet>;
  onSelect: (id: string) => void;
};

export function RacePanel({
  entry,
  events,
  now,
  compact,
  panelOpen,
  phase,
  sheet,
  onSelect,
}: Props) {
  const { race, circuit } = entry;
  const { sheetRef, zoneRef, bodyRef, peekRef, stop, settle, toggle } = sheet;
  const expanded = stop === "expanded";
  const [beijingTime, setBeijingTime] = useState(false);
  const schedule = scheduleFor(entry, now, beijingTime);
  const { nextSession, displayZone } = schedule;
  const remaining =
    now && nextSession
      ? Math.max(
          0,
          Math.ceil(
            (Date.parse(nextSession.startTime) - now.getTime()) / 60_000,
          ),
        )
      : 0;
  const info = raceCopy(race);
  const index = events.indexOf(entry);
  const href = `/races/${entry.season}/${entry.eventId}` as Route;
  useEffect(() => {
    if (stop !== "expanded") return;
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        sheetRef.current?.contains(event.target as Node)
      )
        settle("collapsed");
    };
    document.addEventListener("keydown", escape);

    if (compact && !sheetRef.current?.contains(document.activeElement))
      zoneRef.current
        ?.querySelector<HTMLButtonElement>("[data-sheet-handle]")
        ?.focus({ preventScroll: true });
    return () => document.removeEventListener("keydown", escape);
  }, [stop, compact, sheetRef, zoneRef, settle]);
  return (
    <aside
      id="home-race-panel"
      ref={sheetRef}
      style={{ "--venue-light": getVenueLight(race.id) } as CSSProperties}
      inert={!compact && !panelOpen}
      className={styles.sheet}
      data-testid="race-sheet"
      data-stop={stop}
      aria-label="比赛周控制面板"
    >
      <div
        ref={zoneRef}
        className={styles.gestureZone}
        data-testid="sheet-gesture-zone"
      >
        <span ref={peekRef} className={styles.peekMeasure} aria-hidden="true" />
        <div className={styles.edition}>
          {now && <RaceFlag country={race.country} />}
          <label className={styles.round}>
            ROUND {now ? info.round : "—"} ▾
            <select
              aria-label="导航选择赛事"
              value={race.id}
              onChange={(e) => onSelect(e.target.value)}
            >
              {events.map(({ race: r }) => (
                <option key={r.id} value={r.id}>
                  {raceCopy(r).round} · {raceCopy(r).name}
                </option>
              ))}
            </select>
          </label>
          <i />
          {now ? phase : "读取赛历"}
          <div className={styles.arrows}>
            <button
              aria-label="上一站"
              disabled={!index}
              onClick={() => onSelect(events[index - 1].race.id)}
            >
              <Icon name="prev" size={17} />
            </button>
            <button
              aria-label="下一站"
              disabled={index === events.length - 1}
              onClick={() => onSelect(events[index + 1].race.id)}
            >
              <Icon name="next" size={17} />
            </button>
          </div>
        </div>
        <div className={styles.raceTitle}>
          <h1 aria-live="polite">{now ? info.name : "全球赛事"}</h1>
          {now && (
            <CircuitOutline
              className={styles.track}
              outline={circuit?.outline}
              title={info.circuit}
            />
          )}
        </div>
        <p className={styles.english} lang="en">
          {now ? race.name : "Formula 1"}
        </p>
        <div className={styles.meta}>
          <span>
            <Icon name="calendar" size={17} />
            {now && "2026年" + info.dates}
          </span>
          <span>
            <Icon name="pin" size={17} />
            {now && info.circuit}
          </span>
        </div>
        {now && nextSession && (
          <p className={styles.next}>
            {remaining >= 1440
              ? "还有 " + Math.floor(remaining / 1440) + " 天"
              : "还有 " + remaining + " 分钟"}{" "}
            · {nextSession.name}　
            {formatTime(nextSession.startTime, displayZone)}（
            {beijingTime
              ? "北京时间"
              : displayZone === "UTC"
                ? "UTC"
                : "当地时间"}
            ）
          </p>
        )}
        {now && (
          <div className={styles.specs}>
            <CircuitOutline
              className={styles.blueprint}
              outline={circuit?.outline}
              title={info.circuit}
            />
            <CircuitFacts entry={entry} />
          </div>
        )}
        <div className={styles.actions}>
          <Link href={href} className={styles.detail} aria-label="打开赛事详情">
            赛事详情
            <Icon name="arrow" size={18} />
          </Link>
          <button
            data-sheet-handle
            className={styles.expand}
            aria-expanded={expanded}
            aria-controls="home-race-week-content"
            onClick={toggle}
            onKeyDown={(event) => {
              if (event.key === "ArrowUp") {
                event.preventDefault();
                settle("expanded");
              }
              if (event.key === "ArrowDown") {
                event.preventDefault();
                settle("collapsed");
              }
            }}
          >
            {expanded ? (compact ? "返回地球" : "收起赛程") : "周末赛程"}
            <Icon name={expanded ? "down" : "up"} size={16} />
          </button>
        </div>
      </div>
      <div
        ref={bodyRef}
        id="home-race-week-content"
        data-sheet-scroll
        className={styles.sheetBody}
        inert={!expanded}
      >
        <WeekendSchedule
          entry={entry}
          now={now}
          beijingTime={beijingTime}
          schedule={schedule}
          toggleTime={() => setBeijingTime((value) => !value)}
        />
      </div>
    </aside>
  );
}
