import { getSeasonRaces } from "./atlas/race-detail";
import { getLocalCalendarEntry } from "./atlas/events-2026";
import {
  belongsToEvent,
  eventSource,
  type SourceSession,
} from "./event-source";
import { fetchOpenF1 } from "./openf1-client";
import { validKey } from "./openf1-validation";
import { translateSessionName } from "./f1-labels";
import { sessionOptions, type MeetingOption } from "./session-options";

export type SessionQuery = {
  season?: string | string[];
  event?: string | string[];
  session?: string | string[];
};

export async function resolveSession(query: SessionQuery, resultsOnly = false) {
  const now = Date.now();
  const events = getSeasonRaces(new Date(now));
  const target = events.find((e) => e.eventId === query.event);
  const scoped = query.event !== undefined;
  const explicit = query.session !== undefined;
  const key = validKey(query.session) ? Number(query.session) : null;
  const invalid = (scoped && !target) || (explicit && !key);
  const meetings: MeetingOption[] = [];
  let failed = false;
  const title = (entry: (typeof events)[number]) =>
    getLocalCalendarEntry(entry.race)?.raceName ?? entry.race.name;

  if (!invalid) {
    try {
      const source = target && eventSource(target.eventId);
      // One catalogue call per view. A legacy session link can predate the local calendar.
      const rows = await fetchOpenF1<SourceSession[]>(
        "/sessions",
        source
          ? { meeting_key: source.meetingKey }
          : key
            ? { session_key: key }
            : { year: 2026 },
      );
      for (const entry of target ? [target] : events.reverse()) {
        const matching = rows.filter((row) =>
          belongsToEvent(row, entry.eventId),
        );
        const sessions = sessionOptions(
          matching,
          now,
          resultsOnly && !explicit,
        );
        if (!sessions.length) continue;
        meetings.push({
          eventId: entry.eventId,
          meetingKey: matching[0].meeting_key,
          meetingName: title(entry),
          location: entry.race.city,
          country: entry.race.country,
          sessions,
        });
      }
      if (!scoped && key && rows.length === 1 && !meetings.length) {
        const row = rows[0];
        const sessions = sessionOptions(rows, now, false);
        if (
          row.year >= 2023 &&
          row.year < 2026 &&
          !row.is_cancelled &&
          sessions.length
        ) {
          meetings.push({
            meetingKey: row.meeting_key,
            meetingName: row.year + " · " + row.location,
            location: row.location,
            country: row.country_name,
            sessions,
          });
        }
      }
    } catch {
      failed = true;
    }
  }
  const wanted = explicit ? key : meetings[0]?.sessions[0]?.sessionKey;
  const selectedMeeting = meetings.find((m) =>
    m.sessions.some((s) => s.sessionKey === wanted),
  );
  const session = selectedMeeting?.sessions.find(
    (s) => s.sessionKey === wanted,
  );
  return {
    meetings,
    selectedMeeting,
    selectedSessionKey: session?.sessionKey ?? null,
    eventId: target?.eventId ?? selectedMeeting?.eventId,
    scoped: scoped || explicit,
    meetingName: target ? title(target) : selectedMeeting?.meetingName,
    sessionName: session ? translateSessionName(session.sessionName) : null,
    failed,
    reason: invalid
      ? "无效赛事或赛段链接"
      : failed
        ? "暂时无法获取 OpenF1 赛段"
        : explicit && !session
          ? "本站没有可用的对应赛段"
          : "暂无可选赛段",
  };
}
