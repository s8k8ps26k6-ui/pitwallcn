import Link from "next/link";
import { getSessionLabel, type UnifiedRace } from "@/lib/atlas/race-detail";
import { getLocalCalendarEntry } from "@/lib/atlas/events-2026";
import { getHomepageSessionSummary } from "@/lib/atlas/homepage-state";
import { sessionScheduleState } from "@/lib/atlas/prototype-state";
import { Icon } from "../icon";
import { CircuitOutline } from "../race-shared/circuit-outline";
import { raceCopy } from "../race-shared/race-format";
import styles from "./race-panel.module.css";

type Props = {
  entry: UnifiedRace;
  now: Date | null;
  beijingTime: boolean;
  schedule: ReturnType<typeof scheduleFor>;
  toggleTime: () => void;
};

export const formatTime = (iso: string, zone: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: zone,
  }).format(new Date(iso));

export function scheduleFor(
  entry: UnifiedRace,
  now: Date | null,
  beijingTime: boolean,
) {
  const local = getLocalCalendarEntry(entry.race);
  const displayZone = beijingTime
    ? "Asia/Shanghai"
    : (local?.timeZone ?? entry.circuit?.timeZone ?? "UTC");
  const sessionSummary = getHomepageSessionSummary(
    entry.sessions,
    now?.getTime() ?? 0,
  );
  return {
    displayZone,
    sessionSummary,
    nextSession: sessionSummary.next?.session,
  };
}
export function WeekendSchedule({
  entry,
  now,
  beijingTime,
  schedule,
  toggleTime,
}: Props) {
  const { race, circuit } = entry;
  const info = raceCopy(race);
  const { displayZone, sessionSummary, nextSession } = schedule;
  return (
    <>
      <div className={styles.sectionHeading}>
        <h2>周末赛程</h2>
        {sessionSummary.confirmedCount === 0 && entry.sessions.length > 0 && (
          <span>本站未收录开赛时间</span>
        )}
        {sessionSummary.confirmedCount > 0 && (
          <button
            aria-label="使用北京时间"
            aria-pressed={beijingTime}
            onClick={toggleTime}
          >
            {beijingTime
              ? "北京时间"
              : displayZone === "UTC"
                ? "UTC"
                : "赛道当地"}
            <Icon name="swap" size={16} />
          </button>
        )}
      </div>
      <ol className={styles.timeline}>
        {entry.sessions.map((session, index) => {
          const state = sessionScheduleState(session, now?.getTime() ?? 0);
          return (
            <li key={session.name} data-next={nextSession === session}>
              <strong>{session.name}</strong>
              {state === "unconfirmed" ? (
                <span>
                  {sessionSummary.confirmedCount
                    ? "待公布"
                    : getSessionLabel(session, index, race.isSprint)}
                </span>
              ) : (
                <time dateTime={session.startTime}>
                  {formatTime(session.startTime, displayZone)}
                </time>
              )}
            </li>
          );
        })}
      </ol>
      {!entry.sessions.length && <p className={styles.note}>本站赛程待公布</p>}
      {sessionSummary.confirmedCount > 0 && (
        <p className={styles.note}>以上为计划开赛时间。</p>
      )}
      <div className={styles.venue}>
        <CircuitOutline
          className={styles.track}
          outline={circuit?.outline}
          title={info.circuit}
        />
        <div>
          <h2>{info.circuit}</h2>
          <p className={styles.note}>
            {info.location} · {race.circuitName}
          </p>
        </div>
      </div>
      <CircuitFacts entry={entry} />
      <nav className={styles.dataLinks} aria-label="赛事数据入口">
        <Link
          prefetch={false}
          href={{ pathname: "/weather", query: { event: entry.eventId } }}
        >
          赛道天气
        </Link>
        <Link
          prefetch={false}
          href={{ pathname: "/results", query: { event: entry.eventId } }}
        >
          本站成绩
        </Link>
        <Link
          prefetch={false}
          href={{ pathname: "/race-control", query: { event: entry.eventId } }}
        >
          赛会控制
        </Link>
      </nav>
    </>
  );
}
export function CircuitFacts({
  entry: { race, circuit },
}: {
  entry: UnifiedRace;
}) {
  return (
    <dl className={styles.facts}>
      <div>
        <dt>赛道长度</dt>
        <dd>
          {circuit?.lengthKm?.toFixed(3) ?? "—"} <small>km</small>
        </dd>
      </div>
      <div>
        <dt>正赛圈数</dt>
        <dd>
          {circuit?.laps ?? "—"} <small>圈</small>
        </dd>
      </div>
      <div>
        <dt>周末赛制</dt>
        <dd>{race.isSprint ? "冲刺" : "常规"}</dd>
      </div>
    </dl>
  );
}
