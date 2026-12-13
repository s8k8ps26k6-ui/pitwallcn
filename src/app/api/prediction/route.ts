import { readFile } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { privatePreview } from "@/lib/prediction-access";
import {
  predictionView,
  readStage,
  stages,
  type Classification,
} from "@/lib/atlas/prediction";
import { getRaceByEventId } from "@/lib/atlas/race-detail";
import {
  eventSource,
  belongsToEvent,
  type SourceSession,
} from "@/lib/event-source";
import { fetchOpenF1 } from "@/lib/openf1-client";
import { getResultsBySession } from "@/lib/results-service";

export const dynamic = "force-dynamic";
async function optional(path: string) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

// evaluation.json contains aggregate scores only. Join the site's Race
// classification by event-scoped driver code, never by predicted position.
async function classification(
  event: string,
  meeting: number,
  start: string,
  now: number,
): Promise<Classification> {
  const drivers: Classification = new Map();
  const sessions = await fetchOpenF1<(SourceSession & { date_end: string })[]>(
    "/sessions",
    { meeting_key: meeting },
  );
  const race = sessions.find(
    (s) =>
      belongsToEvent(s, event) &&
      s.session_name === "Race" &&
      Date.parse(s.date_start) === Date.parse(start),
  );
  if (!race) return drivers;
  const entries = await fetchOpenF1<
    {
      meeting_key: number;
      name_acronym: string;
      team_name: string;
      team_colour: string;
    }[]
  >("/drivers", { session_key: race.session_key });
  for (const d of entries) {
    if (
      d.meeting_key !== meeting ||
      typeof d.team_name !== "string" ||
      !/^[A-Z]{3}$/.test(d.name_acronym) ||
      drivers.has(d.name_acronym)
    )
      return new Map();
    drivers.set(d.name_acronym, {
      team: d.team_name,
      color: /^[a-f0-9]{6}$/i.test(d.team_colour)
        ? "#" + d.team_colour
        : undefined,
    });
  }
  if (Date.parse(race.date_end) <= now) {
    const { rows } = await getResultsBySession(race.session_key);
    for (const r of rows) {
      const d = drivers.get(r.driverName);
      if (
        d &&
        /^P[1-9]\d*$/.test(r.position) &&
        r.status !== "取消成绩" &&
        r.status !== "未起步"
      )
        d.actual = Number(r.position.slice(1));
    }
  }
  return drivers;
}

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const event = new URL(request.url).searchParams.get("event") ?? "";
  if (!privatePreview(request.headers))
    return new Response(null, { status: 404, headers });
  const race = getRaceByEventId(event),
    source = eventSource(event);
  const start = race?.sessions.find((s) => s.name === "正赛")?.startTime;
  if (!race || !source || !start || race.race.status === "cancelled")
    return new Response(null, { status: 404, headers });
  try {
    const dir = process.env.PREDICTION_DIR,
      mode = process.env.PREDICTION_MODE;
    if (!dir || !isAbsolute(dir) || (mode !== "ledger" && mode !== "replay"))
      throw Error();
    const ctx = {
      meeting: source.meetingKey,
      eventId: event,
      start,
      now: Date.now(),
      replay: mode === "replay",
    };
    const year = join(dir, String(source.year)),
      meeting = String(ctx.meeting);
    const state = ctx.replay
      ? undefined
      : await optional(join(year, "state.json"));
    const history = await Promise.all(
      stages.map(async (stage, i) => {
        if (race.race.isSprint && (i === 1 || i === 2))
          return { state: "absent" };
        try {
          const file = await optional(join(year, meeting, stage + ".json"));
          const status = state?.[meeting + "/" + stage]?.status;
          if (status === "frozen_schedule_changed") return { state: "error" };
          if (file === undefined)
            return {
              state:
                status === "expired" || status === "abstained"
                  ? status
                  : status === "frozen"
                    ? "error"
                    : "missing",
            };
          const calendar = state?.calendar?.[meeting];
          const session =
            calendar &&
            Object.keys(calendar).find(
              (key) =>
                calendar[key][0] ===
                ["Practice 1", "Practice 2", "Practice 3", "Qualifying"][i],
            );
          return readStage(
            file,
            stage,
            ctx,
            calendar ? Number(session) : undefined,
          );
        } catch {
          return { state: "error" };
        }
      }),
    );
    const unavailable: Classification = new Map();
    const drivers = history.some((h) => "rows" in h && h.rows)
      ? await classification(event, ctx.meeting, start, ctx.now).catch(
          () => unavailable,
        )
      : unavailable;
    return Response.json(predictionView(history, ctx, drivers), { headers });
  } catch {
    return new Response(null, { headers, status: 503 });
  }
}
