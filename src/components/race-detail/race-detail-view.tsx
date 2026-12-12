"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFavorites } from "../race-shared/use-favorites";
import { useState, type ReactNode } from "react";
import { rememberNavigation } from "../navigation-memory";
import { BackNavigation } from "../back-navigation";
import { RaceOutlookPanel } from "../race-outlook/race-outlook-panel";
import { RaceHero } from "../race-overview/race-hero";
import { raceCopy } from "../race-shared/race-format";
import type { RaceOutlookReport } from "@/lib/race-outlook-types";
import { getLocalCalendarEntry } from "@/lib/atlas/events-2026";
import {
  formatLocalDateTime,
  getSessionLabel,
  type UnifiedRace,
} from "@/lib/atlas/race-detail";
import { Icon } from "../icon";
import s from "./race-detail.module.css";

const sections = {
  overview: "概览",
  sessions: "日程",
  track: "赛道",
  data: "比赛数据",
};
type Section = keyof typeof sections;

function SessionTimeline({ race, zone }: { race: UnifiedRace; zone?: string }) {
  const [beijing, setBeijing] = useState(false);
  const timed = race.sessions.some((session) => session.isTimeConfirmed);
  return (
    <section>
      <header className={s.schedule}>
        <h2>周末赛程</h2>
        {timed ? (
          <button aria-pressed={beijing} onClick={() => setBeijing(!beijing)}>
            {beijing ? "北京时间" : "赛道当地时间"}
            <Icon name="swap" size={16} />
          </button>
        ) : (
          <p>{race.sessions.length ? "本站未收录具体开赛时间" : "暂无赛程"}</p>
        )}
      </header>
      <ol className={s.timeline}>
        {race.sessions.map((session, index) => (
          <li key={session.name}>
            <span>0{index + 1}</span>
            <strong>{session.name}</strong>
            <span lang="en">
              {getSessionLabel(session, index, race.race.isSprint)}
            </span>
            {session.isTimeConfirmed ? (
              <time dateTime={session.startTime}>
                {formatLocalDateTime(
                  session.startTime,
                  beijing ? "Asia/Shanghai" : zone,
                  "zh-CN",
                )}
              </time>
            ) : timed ? (
              <span>待确认</span>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function RaceDetailView({
  race,
  outlook,
  tab,
  recap,
}: {
  tab?: string;
  recap: ReactNode;
  race: UnifiedRace;
  outlook: RaceOutlookReport | null;
}) {
  const router = useRouter();
  const { toggle, hasCircuit, hasEvent } = useFavorites();
  const section =
    typeof tab === "string" && Object.hasOwn(sections, tab)
      ? (tab as Section)
      : recap
        ? "data"
        : "overview";
  const path = `/races/2026/${race.eventId}` as const;
  function setSection(next: Section) {
    if (next === section && !recap) return;
    const href =
      next === "overview" ? path : (`${path}?section=${next}` as const);
    rememberNavigation(href);
    router.push(href, { scroll: false });
  }
  const info = raceCopy(race.race);
  const zone =
    getLocalCalendarEntry(race.race)?.timeZone ?? race.circuit?.timeZone;
  const ended = race.race.status === "completed";
  const metrics = [
    ["赛道长度", race.circuit?.lengthKm?.toFixed(3) ?? "—", "km"],
    ["正赛圈数", race.circuit?.laps ?? "—", "圈"],
    ["周末赛制", race.race.isSprint ? "冲刺" : "常规"],
    ["当地时区", zone ?? "—"],
  ] as const;

  return (
    <main className={s.page}>
      <BackNavigation
        className={s.back}
        fallbackHref={
          section === "overview" ? `/?station=${race.race.id}` : (path as Route)
        }
        fallbackLabel={section === "overview" ? "返回赛事地球" : "返回赛事概览"}
      />
      <RaceHero
        race={race}
        phase={
          ended
            ? "比赛周已结束"
            : race.race.status === "current"
              ? "本期比赛周"
              : "赛站档案"
        }
      />
      <div className={s.saved}>
        <button
          aria-pressed={hasEvent(race)}
          onClick={() => toggle(race, "event")}
        >
          {hasEvent(race) ? "★ 已收藏赛事" : "☆ 收藏赛事"}
        </button>
        <button
          aria-pressed={hasCircuit(race)}
          onClick={() => toggle(race, "circuit")}
        >
          {hasCircuit(race) ? "★ 已收藏赛道" : "☆ 收藏赛道"}
        </button>
        <Link href={{ pathname: "/", query: { station: race.race.id } }}>
          地球定位 ↗
        </Link>
      </div>
      <nav className={s.tabs} aria-label="比赛站详情分区">
        {(Object.keys(sections) as Section[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={section === key}
            onClick={() => setSection(key)}
          >
            {sections[key]}
          </button>
        ))}
      </nav>
      <section className={s.content} aria-label={sections[section]}>
        {section === "overview" && (
          <>
            <dl className={s.metrics}>
              {metrics.map(([label, value, unit]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {value} {unit && <small>{unit}</small>}
                  </dd>
                </div>
              ))}
            </dl>
            <div className={s.summary}>
              <article>
                <h2>{info.circuit}</h2>
                <p>
                  {info.country} · {info.location}　{race.race.circuitName}
                </p>
                <button onClick={() => setSection("sessions")}>
                  查看完整日程
                  <Icon name="arrow" size={16} />
                </button>
              </article>
              <article>
                <h2>{ended ? "本站复盘" : "本站数据"}</h2>
                <p>
                  {ended
                    ? "查看各赛段成绩、圈速与赛控记录。"
                    : "赛段开始后，按数据源实际更新展示。"}
                </p>
                <button onClick={() => setSection("data")}>
                  查看比赛数据 <Icon name="arrow" size={16} />
                </button>
              </article>
              {outlook && <RaceOutlookPanel report={outlook} />}
            </div>
          </>
        )}
        {section === "sessions" && <SessionTimeline race={race} zone={zone} />}
        {section === "track" && (
          <article>
            <h2>{info.circuit}</h2>
            <p>
              {race.race.circuitName} · {info.location}
            </p>
            <p>
              {race.race.latitude.toFixed(4)}°, {race.race.longitude.toFixed(4)}
              ° · {zone}
            </p>
            <p>
              上方可切换技术图与立体图。线路按中心线绘制，宽度和厚度为示意，不表示实测高程。
            </p>
          </article>
        )}
        {section === "data" && (
          <>
            <nav className={s.modules} aria-label="比赛数据">
              {ended && (
                <Link
                  prefetch={false}
                  href={{ pathname: path, query: { section: "recap" } }}
                  scroll={false}
                >
                  单站复盘 ↗
                </Link>
              )}
              {(
                [
                  ["/results", "比赛结果"],
                  ["/race-control", "赛会控制"],
                  ["/lap-analysis", "圈速分析"],
                  ["/weather", "赛道天气"],
                ] as const
              ).map(([pathname, label]) => (
                <Link
                  key={pathname}
                  prefetch={false}
                  href={{ pathname, query: { event: race.eventId } }}
                >
                  {label} ↗
                </Link>
              ))}
            </nav>
            {recap}
          </>
        )}
      </section>
    </main>
  );
}
