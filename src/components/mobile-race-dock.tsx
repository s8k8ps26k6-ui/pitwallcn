"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  getRaceByEventId,
  getPrimaryRaceMoment,
} from "@/lib/atlas/race-detail";
import { hasRaceOutlook } from "@/lib/race-outlook-availability";
import { Icon } from "./icon";
import { raceCopy } from "./race-shared/race-format";
import { translateSessionName } from "@/lib/f1-labels";
import styles from "./mobile-race-dock.module.css";

function countdown(iso: string, now: Date) {
  const ms = Math.max(0, Date.parse(iso) - now.getTime());
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms / 3_600_000) % 24);
  const minutes = Math.floor((ms / 60_000) % 60);
  return `${days}天 ${String(hours).padStart(2, "0")}时 ${String(minutes).padStart(2, "0")}分`;
}

export function MobileRaceDock({ eventId }: { eventId: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const race = useMemo(() => getRaceByEventId(eventId, now)!, [eventId, now]);
  const moment = useMemo(
    () => getPrimaryRaceMoment(race, now),
    [race, now],
  );
  const showOutlook = hasRaceOutlook(race);

  useEffect(() => {
    let timer: number | undefined;
    const sync = () => {
      if (timer) window.clearInterval(timer);
      setNow(new Date());
      if (!document.hidden)
        timer = window.setInterval(() => setNow(new Date()), 60_000);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      if (timer) window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const ended = race.race.status === "completed";
  const future = Date.parse(moment.startTime) > now.getTime();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!dock.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={dock} className={styles.dock} data-open={open}>
      {open ? (
        <section className={styles.pulseSheet} aria-label="赛事脉搏">
          <div className={styles.sheetHeader}>
            <div>
              <p>赛事脉搏</p>
              <strong>{raceCopy(race.race).name}</strong>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
              aria-label="关闭赛事脉搏"
            >
              <Icon name="close" />
            </button>
          </div>
          <div className={styles.pulseGrid}>
            <div>
              <span>{future ? "下一场" : "比赛周"}</span>
              <strong>
                {ended
                  ? "已结束"
                  : moment.isTimeConfirmed
                    ? translateSessionName(moment.label)
                    : future
                      ? "比赛周开始"
                      : "赛程待确认"}
              </strong>
            </div>
            <div>
              <span>{future ? "倒计时" : "比赛日期"}</span>
              <strong>
                {future
                  ? countdown(moment.startTime, now)
                  : raceCopy(race.race).dates}
              </strong>
            </div>
            <div>
              <span>赛道天气</span>
              <strong>暂无数据</strong>
            </div>
          </div>
          <Link href={ended ? "/results" : "/live"}>
            {ended ? "查看近期比赛结果" : "实时计时"}{" "}
            <Icon name="arrow" size={18} />
          </Link>
        </section>
      ) : null}
      <nav className={styles.bar} aria-label="赛事快捷坞">
        <button
          ref={trigger}
          type="button"
          className={styles.dockItem}
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          <Icon name="pulse" />
          <small>赛事脉搏</small>
        </button>
        <Link className={styles.dockItem} href={"/news" as Route}>
          <Icon name="news" />
          <small>F1 资讯</small>
        </Link>
        {showOutlook ? (
          <Link
            className={styles.dockItem}
            href={
              `/races/${race.season}/${race.eventId}/outlook` as Route
            }
          >
            <Icon name="chart" />
            <small>AI 推演</small>
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
