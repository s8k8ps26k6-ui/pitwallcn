import Link from "next/link";
import styles from "@/app/data-pages.module.css";
import {
  formatSessionTime,
  translateMeetingName,
  translateSessionName,
} from "@/lib/f1-labels";

import type { resolveSession } from "@/lib/session-selection";

export function DataSessionSelector({
  action,
  anchor,
  context,
  submitLabel,
}: {
  action: string;
  anchor: string;
  context: Awaited<ReturnType<typeof resolveSession>>;
  submitLabel: string;
}) {
  const {
    meetings,
    selectedSessionKey,
    selectedMeeting,
    meetingName,
    sessionName,
  } = context;
  const event = context.scoped ? context.eventId : undefined;
  const unavailable = !meetings.length;

  return (
    <section
      className={styles.sessionDock}
      id={anchor}
      aria-labelledby={`${anchor}-title`}
    >
      <div>
        <h2 className={styles.sessionTitle} id={`${anchor}-title`}>
          {meetingName ?? "选择赛段"}
        </h2>
        <p className={styles.sessionCurrent}>
          {sessionName ?? context.reason}
          {!unavailable && <span className={styles.sessionZone}>北京时间</span>}
        </p>
      </div>

      <form
        action={`${action}#${anchor}`}
        className={styles.selectorForm}
        method="get"
      >
        {event && <input type="hidden" name="event" value={event} />}
        <label className={styles.fieldLabel}>
          <select
            key={selectedSessionKey}
            aria-label="赛段 · 北京时间"
            autoComplete="off"
            className={styles.select}
            defaultValue={selectedSessionKey ?? ""}
            name="session"
            disabled={unavailable}
          >
            {!selectedSessionKey ? (
              <option value="">暂无可选赛段</option>
            ) : null}
            {meetings.map((meeting) => (
              <optgroup
                key={meeting.meetingKey}
                label={`${translateMeetingName(meeting.meetingName)} · ${meeting.country} · ${meeting.location}`}
              >
                {meeting.sessions.map((session) => (
                  <option key={session.sessionKey} value={session.sessionKey}>
                    {translateSessionName(session.sessionName)} ·{" "}
                    {formatSessionTime(session.sessionStart)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <button className={styles.submit} type="submit" disabled={unavailable}>
          {submitLabel}
        </button>
      </form>

      <nav className={styles.eventNav} aria-label="本站数据">
        {context.eventId && (
          <Link href={`/races/2026/${context.eventId}`}>赛事详情</Link>
        )}
        {selectedSessionKey &&
          (
            [
              ["/results", "成绩"],
              ["/race-control", "赛控"],
              ["/lap-analysis", "圈速"],
              ["/weather", "天气"],
            ] as const
          ).map(([pathname, label]) => (
            <Link
              key={pathname}
              prefetch={false}
              aria-current={pathname === action ? "page" : undefined}
              href={{
                pathname,
                query: { event: context.eventId, session: selectedSessionKey },
              }}
            >
              {label}
            </Link>
          ))}
        <Link href="/schedule">换站</Link>
      </nav>
      {selectedMeeting?.sessions.length ? (
        <nav
          className={styles.quickNav}
          aria-label="当前比赛周末赛段"
          data-session-shortcuts
        >
          {selectedMeeting.sessions.map((session) => {
            const active = session.sessionKey === selectedSessionKey;
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={`${styles.quickLink} ${active ? styles.quickLinkActive : ""}`}
                href={{
                  pathname: action,
                  query: { event, session: session.sessionKey },
                  hash: anchor,
                }}
                key={session.sessionKey}
              >
                {translateSessionName(session.sessionName)}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </section>
  );
}
