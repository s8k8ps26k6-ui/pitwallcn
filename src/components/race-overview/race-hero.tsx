"use client";

import Image from "next/image";
import Link from "next/link";

import { useEffect, useState } from "react";
import { Icon } from "../icon";
import { CircuitOutline } from "../race-shared/circuit-outline";
import { TechnicalCircuitMap } from "../race-shared/technical-circuit-map";
import { RaceFlag, raceCopy } from "../race-shared/race-format";
import {
  formatLocalDateTime,
  getPrimaryRaceMoment,
  type UnifiedRace,
} from "@/lib/atlas/race-detail";
import { getLocalCalendarEntry } from "@/lib/atlas/events-2026";
import { translateSessionName } from "@/lib/f1-labels";
import s from "./race-hero.module.css";

function Session({ race }: { race: UnifiedRace }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const sync = () => {
      if (!document.hidden) setNow(new Date());
    };
    sync();
    const timer = window.setInterval(sync, 60000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  if (!now) return null;
  const moment = getPrimaryRaceMoment(race, now);
  const minutes = Math.floor(
    (Date.parse(moment.startTime) - now.getTime()) / 60000,
  );
  if (minutes < 0) return null;
  return (
    <p className={s.countdown}>
      {moment.isTimeConfirmed
        ? translateSessionName(moment.label) +
          " · " +
          formatLocalDateTime(
            moment.startTime,
            getLocalCalendarEntry(race.race)?.timeZone ??
              race.circuit?.timeZone,
            "zh-CN",
          ) +
          " 当地时间"
        : "距离比赛周开始"}
      <strong>
        {Math.floor(minutes / 1440)} 天 {Math.floor(minutes / 60) % 24} 时{" "}
        {minutes % 60} 分
      </strong>
    </p>
  );
}

export function RaceHero({
  race,
  phase,
  compact,
}: {
  compact?: boolean;
  race: UnifiedRace;
  phase: string;
}) {
  const [technical, setTechnical] = useState(false);
  const info = raceCopy(race.race);
  if (compact) {
    return (
      <header className={s.compact}>
        <div className={s.identity}>
          <div className={s.edition}>
            <RaceFlag country={race.race.country} />
            <span>ROUND {info.round}</span>
            <i />
            {race.season}年{info.dates}
          </div>
          <h1>{info.name}</h1>
        </div>
        {race.circuit?.outline && (
          <CircuitOutline
            outline={race.circuit.outline}
            className={s.trace}
            title={info.circuit}
          />
        )}
      </header>
    );
  }
  return (
    <section className={s.hero} aria-labelledby="race-title">
      <div className={s.identity}>
        <div className={s.edition}>
          <RaceFlag country={race.race.country} />
          <span>ROUND {info.round}</span>
          <i />
          {phase}
        </div>
        <h1 id="race-title">{info.name}</h1>
        <p className={s.english} lang="en">
          {race.race.name}
        </p>
        <div className={s.meta}>
          <p>
            <Icon name="calendar" size={18} />
            {race.season}年{info.dates}
          </p>
          <p>
            <Icon name="pin" size={18} />
            {info.circuit}
          </p>
        </div>
        {race.race.status !== "completed" && <Session race={race} />}
      </div>
      <div className={s.scene}>
        {technical ? (
          <TechnicalCircuitMap
            circuitId={race.circuitId}
            outline={race.circuit?.outline}
            title={info.circuit + "技术图"}
          />
        ) : race.circuit?.outline ? (
          <Image
            src={"/circuits/" + race.circuitId + ".webp"}
            alt={info.circuit + "立体线路图"}
            width={1440}
            height={990}
            unoptimized
            priority
          />
        ) : (
          <span>赛道线路待更新</span>
        )}
      </div>
      <div className={s.actions}>
        <button
          type="button"
          onClick={() => setTechnical((value) => !value)}
          aria-pressed={technical}
        >
          <Icon name="swap" size={17} />
          {technical ? "查看立体图" : "查看赛道技术图"}
        </button>
        <Link href={{ pathname: "/schedule", query: { event: race.eventId } }}>
          在赛历中查看 <Icon name="arrow" size={16} />
        </Link>
      </div>
    </section>
  );
}
