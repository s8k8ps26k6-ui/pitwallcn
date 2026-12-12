import { fetchOpenF1 } from "./openf1-client";
import { translateMeetingName, translateSessionName } from "./f1-labels";
import {
  sessionOptions,
  type MeetingOption,
  type SessionRecord,
} from "./session-options";

type MeetingRecord = {
  meeting_key: number;
  meeting_name: string;
  location: string;
  country_name: string;
  date_start: string;
};

type Policy = { limit: number; resultsOnly?: boolean };

export async function loadSessionSelection({
  limit,
  resultsOnly = false,
}: Policy) {
  const now = Date.now();
  const currentYear = new Date(now).getUTCFullYear();
  const options = resultsOnly ? { timeoutMs: 12000 } : undefined;
  const meetings: MeetingOption[] = [];

  async function loadMeeting(
    row: MeetingRecord,
  ): Promise<MeetingOption | null> {
    try {
      const records = await fetchOpenF1<SessionRecord[]>(
        "/sessions",
        { meeting_key: row.meeting_key },
        options,
      );
      const sessions = sessionOptions(records, now, resultsOnly);
      if (!sessions.length) return null;
      return {
        meetingKey: row.meeting_key,
        meetingName: row.meeting_name,
        location: row.location,
        country: row.country_name,
        sessions,
      };
    } catch {
      // One unavailable event must not discard other usable meetings.
      return null;
    }
  }

  // OpenF1 coverage starts in 2023. Bound the number of parallel requests per year.
  for (
    let year = currentYear;
    year >= Math.max(2023, currentYear - 2) && meetings.length < limit;
    year--
  ) {
    try {
      const rows = await fetchOpenF1<MeetingRecord[]>(
        "/meetings",
        { year },
        options,
      );
      const recent = rows
        .filter((row) => Date.parse(row.date_start) <= now)
        .sort((a, b) => Date.parse(b.date_start) - Date.parse(a.date_start))
        .slice(0, limit - meetings.length);
      for (const meeting of await Promise.all(recent.map(loadMeeting))) {
        if (meeting) meetings.push(meeting);
      }
    } catch {
      // Keep earlier seasons accessible if one year cannot be fetched.
      continue;
    }
  }
  return {
    meetings,
    defaultSessionKey: meetings[0]?.sessions[0]?.sessionKey ?? null,
  };
}

/** A deep link can target a session older than the selector's recent window. */
export function resolveSession(
  selection: Awaited<ReturnType<typeof loadSessionSelection>>,
  query?: string,
) {
  const key = Number(query);
  const selectedSessionKey =
    Number.isSafeInteger(key) && key > 0 ? key : selection.defaultSessionKey;
  const selectedMeeting = selection.meetings.find((meeting) =>
    meeting.sessions.some((s) => s.sessionKey === selectedSessionKey),
  );
  const session = selectedMeeting?.sessions.find(
    (s) => s.sessionKey === selectedSessionKey,
  );
  return {
    meetings: selection.meetings,
    selectedSessionKey,
    selectedMeeting,
    meetingName: selectedMeeting
      ? translateMeetingName(selectedMeeting.meetingName)
      : null,
    sessionName: session ? translateSessionName(session.sessionName) : null,
  };
}
