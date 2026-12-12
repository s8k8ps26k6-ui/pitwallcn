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
  context: ReturnType<typeof resolveSession>;
  submitLabel: string;
}) {
  const {
    meetings,
    selectedSessionKey,
    selectedMeeting,
    meetingName,
    sessionName,
  } = context;
  const external = selectedSessionKey && !selectedMeeting;
  const unavailable = !meetings.length && !external;

  return (
    <section
      className={styles.sessionDock}
      id={anchor}
      aria-labelledby={`${anchor}-title`}
    >
      <div>
        <h2 className={styles.sessionTitle} id={`${anchor}-title`}>
          {meetingName ?? (external ? "历史赛段" : "选择赛段")}
        </h2>
        <p className={styles.sessionCurrent}>
          {sessionName ??
            (external ? "赛段 " + selectedSessionKey : "暂无可选赛段")}
          {!unavailable && <span className={styles.sessionId}>北京时间</span>}
        </p>
      </div>

      <form
        action={`${action}#${anchor}`}
        className={styles.selectorForm}
        method="get"
      >
        <label className={styles.fieldLabel}>
          赛段 · 北京时间
          <select
            aria-label="赛段 · 北京时间"
            autoComplete="off"
            className={styles.select}
            defaultValue={selectedSessionKey ?? ""}
            name="session"
            disabled={unavailable}
          >
            {external && (
              <option value={selectedSessionKey}>
                赛段 {selectedSessionKey}
              </option>
            )}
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
                  query: { session: session.sessionKey },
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
