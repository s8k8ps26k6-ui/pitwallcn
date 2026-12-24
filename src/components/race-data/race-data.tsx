import { Suspense } from "react";
import { previewRace } from "@/lib/atlas/season-2027";
import { redirect } from "next/navigation";
import { getRaceByEventId } from "@/lib/atlas/race-detail";
import { resolveSession, type SessionQuery } from "@/lib/session-selection";
import {
  raceDataHref,
  raceDataViews,
  type RaceDataView,
} from "@/lib/race-data";
import styles from "@/app/data-pages.module.css";
import { DataControls } from "./data-controls";
import { DataLoading, DataUnavailable } from "./data-feedback";
import { Classification } from "./results";
import { ControlLog } from "./race-control";
import { LapMatrix } from "./lap-analysis";
import { WeatherReadings } from "./weather";
import s from "./race-data.module.css";

const panels = {
  results: Classification,
  "race-control": ControlLog,
  "lap-analysis": LapMatrix,
  weather: WeatherReadings,
};

type Props = { query: SessionQuery; view: RaceDataView };

/** The session catalogue is shared. Only the selected server component fetches data. */
export async function RaceData({
  query,
  view,
  embedded = true,
}: Props & { embedded?: boolean }) {
  const context = await resolveSession(query, !embedded && view === "results");
  const { selectedSessionKey, meetings } = context;
  const Panel = panels[view];
  const title = raceDataViews.find((item) => item.key === view)?.title;
  return (
    <>
      {!embedded && context.meetingName && (
        <h2 className={s.meeting}>{context.meetingName}</h2>
      )}
      <DataControls
        view={view}
        eventId={context.eventId}
        meetings={meetings}
        session={query.session}
        selected={selectedSessionKey}
        embedded={embedded}
      >
        {selectedSessionKey ? (
          <Suspense
            key={`${selectedSessionKey}:${view}`}
            fallback={<DataLoading label={title} />}
          >
            <Panel sessionKey={selectedSessionKey} />
          </Suspense>
        ) : context.failed ? (
          <DataUnavailable label="赛段" failed />
        ) : (
          <p role="status" className={s.feedback}>
            {context.reason}
          </p>
        )}
      </DataControls>
      {selectedSessionKey && <p className={s.source}>数据来源 · OpenF1</p>}
    </>
  );
}

/** Keep the cross-season selector for unscoped and historical links. */
export function StandaloneData({
  query,
  view,
  recap,
}: Props & { recap?: boolean }) {
  const preview = typeof query.event === "string" && previewRace(query.event);
  if (preview) redirect(`/races/2027/${preview.eventId}`);
  if (query.season === "2027") redirect("/schedule?season=2027");
  const event =
    typeof query.event === "string" && getRaceByEventId(query.event);
  if (event) {
    redirect(raceDataHref(event.eventId, view, query.session));
  }
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>
        {recap
          ? "单站复盘"
          : raceDataViews.find((item) => item.key === view)?.title}
      </h1>
      {query.event !== undefined ? (
        <p role="status" className={s.feedback}>
          无效赛事或赛段链接
        </p>
      ) : (
        <Suspense fallback={<DataLoading />}>
          <RaceData query={query} view={view} embedded={false} />
        </Suspense>
      )}
    </main>
  );
}
