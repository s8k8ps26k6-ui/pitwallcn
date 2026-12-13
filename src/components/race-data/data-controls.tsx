"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition, type ReactNode } from "react";
import { formatSessionTime, translateSessionName } from "@/lib/f1-labels";
import {
  raceDataHref,
  raceDataViews,
  type RaceDataView,
} from "@/lib/race-data";
import type { MeetingOption } from "@/lib/session-options";
import { rememberNavigation } from "../navigation-memory";
import { Icon } from "../icon";
import { DataLoading } from "./data-feedback";
import s from "./race-data.module.css";

export function DataControls({
  view,
  eventId,
  meetings,
  session,
  selected,
  embedded,
  children,
}: {
  view: RaceDataView;
  eventId?: string;
  meetings: MeetingOption[];
  session?: string | string[];
  selected: number | null;
  embedded: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [{ active, current }, setActive] = useOptimistic({
    active: view,
    current: selected,
  });

  function change(next: RaceDataView, key: number | null) {
    const scope = embedded
      ? eventId
      : meetings.find((meeting) =>
          meeting.sessions.some((item) => item.sessionKey === key),
        )?.eventId;
    const href = raceDataHref(scope, next, key ?? session);
    rememberNavigation(href);
    start(() => {
      setActive({ active: next, current: key });
      router.push(href, { scroll: false });
    });
  }

  return (
    <div className={s.browser}>
      <div className={s.controls}>
        <div className={s.session}>
          <span>
            赛段 <span className={s.zone}>· 北京时间</span>
          </span>
          <label className={s.picker}>
            <select
              aria-label="赛段 · 北京时间"
              name="session"
              autoComplete="off"
              value={current ?? ""}
              disabled={!meetings.length}
              onChange={(event) => change(active, Number(event.target.value))}
            >
              {!selected && (
                <option value="" disabled>
                  {meetings.length ? "请选择赛段" : "暂无可选赛段"}
                </option>
              )}
              {meetings.map((meeting) => (
                <optgroup key={meeting.meetingKey} label={meeting.meetingName}>
                  {meeting.sessions.map((item) => (
                    <option key={item.sessionKey} value={item.sessionKey}>
                      {translateSessionName(item.sessionName).replace(
                        /^第(.)次自由练习赛$/,
                        "$1练",
                      )}{" "}
                      · {formatSessionTime(item.sessionStart)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <Icon name="down" size={15} />
          </label>
        </div>
        <nav className={s.switcher} aria-label="比赛数据">
          {raceDataViews.map(({ key, title, label, icon }) => (
            <Link
              key={key}
              aria-label={title}
              aria-current={active === key ? "page" : undefined}
              href={raceDataHref(eventId, key, current ?? session)}
              prefetch={false}
              scroll={false}
              onNavigate={(event) => {
                if (!embedded) return;
                event.preventDefault();
                if (active !== key) change(key, current);
              }}
            >
              <Icon name={icon} size={17} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </div>
      <div className={s.panel} aria-busy={pending} data-race-panel={active}>
        {pending ? (
          <DataLoading
            label={raceDataViews.find((item) => item.key === active)?.title}
          />
        ) : (
          children
        )}
      </div>
    </div>
  );
}
