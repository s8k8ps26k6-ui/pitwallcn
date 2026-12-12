export type SessionOption = {
  sessionKey: number;
  sessionName: string;
  sessionStart: string;
};

export type MeetingOption = {
  eventId?: string;
  meetingKey: number;
  meetingName: string;
  location: string;
  country: string;
  sessions: SessionOption[];
};

export type SessionRecord = {
  session_key?: number;
  session_name?: string;
  date_start: string;
};

const resultOrder = ["race", "sprint", "qualifying"];

/** Results prioritise the race. Other tools show the most recent session first. */
export function sessionOptions(
  rows: SessionRecord[],
  now: number,
  resultsOnly: boolean,
) {
  const options: SessionOption[] = [];
  for (const row of rows) {
    const key = Number(row.session_key);
    const start = Date.parse(row.date_start);
    const name = row.session_name?.trim();
    if (
      !Number.isSafeInteger(key) ||
      key <= 0 ||
      !name ||
      !Number.isFinite(start) ||
      start > now
    )
      continue;
    if (resultsOnly && !resultOrder.includes(name.toLowerCase())) continue;
    options.push({
      sessionKey: key,
      sessionName: name,
      sessionStart: row.date_start,
    });
  }
  return options.sort((a, b) => {
    if (resultsOnly) {
      const diff =
        resultOrder.indexOf(a.sessionName.toLowerCase()) -
        resultOrder.indexOf(b.sessionName.toLowerCase());
      if (diff) return diff;
    }
    return Date.parse(b.sessionStart) - Date.parse(a.sessionStart);
  });
}
