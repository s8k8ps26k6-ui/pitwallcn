"use client";

import Link from "next/link";
import { useState } from "react";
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
  records: "纪录",
  history: "历史",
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
}: {
  race: UnifiedRace;
  outlook: RaceOutlookReport | null;
}) {
  const [section, setSection] = useState<Section>("overview");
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
        fallbackHref="/schedule"
        fallbackLabel="返回赛历"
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
                <h2>赛道天气</h2>
                <p>本站尚无关联天气记录。</p>
                <Link href="/weather">
                  按赛段查天气
                  <Icon name="arrow" size={16} />
                </Link>
              </article>
              <RaceOutlookPanel report={outlook} />
            </div>
          </>
        )}
        {section === "sessions" && <SessionTimeline race={race} zone={zone} />}
        {section === "records" && (
          <>
            <h2>最快圈、杆位与胜场</h2>
            <p>暂无经过核验的赛道纪录。</p>
          </>
        )}
        {section === "history" && (
          <>
            <h2>历届冠军与经典比赛</h2>
            <p>本站的历史资料尚未收录。</p>
          </>
        )}
      </section>
    </main>
  );
}
