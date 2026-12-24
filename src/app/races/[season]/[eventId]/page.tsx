import { RacePreview } from "@/components/season-calendar/preview";
import { previewRace } from "@/lib/atlas/season-2027";
import { Suspense } from "react";
import { RaceData } from "@/components/race-data/race-data";
import { DataLoading } from "@/components/race-data/data-feedback";
import { raceDataView } from "@/lib/race-data";
import { notFound } from "next/navigation";
import { RaceDetailView } from "@/components/race-detail/race-detail-view";
import { getRaceByEventId } from "@/lib/atlas/race-detail";
import { readRaceOutlook } from "@/lib/race-outlook";

type RaceDetailPageProps = {
  searchParams: Promise<{
    section?: string;
    view?: string | string[];
    session?: string | string[];
  }>;
  params: Promise<{ season: string; eventId: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RaceDetailPageProps) {
  const { season, eventId } = await params;
  if (season === "2027") {
    const preview = previewRace(eventId);
    return { title: preview ? `${preview.name} · 2027 预告` : "赛事详情" };
  }
  const race = season === "2026" ? getRaceByEventId(eventId) : null;
  return {
    title: race ? `${race.race.name} · ${race.season}` : "赛事详情",
  };
}

export default async function RaceDetailPage({
  params,
  searchParams,
}: RaceDetailPageProps) {
  const { season, eventId } = await params;
  // A copied section, session or view must never opt a preview into historical data.
  if (season === "2027") {
    const preview = previewRace(eventId);
    if (!preview) notFound();
    return <RacePreview race={preview} />;
  }
  if (season !== "2026") notFound();
  const race = getRaceByEventId(eventId);
  if (!race) notFound();

  const { section, session, view } = await searchParams;
  const data = section === "data" || section === "recap";
  const outlook = data
    ? null
    : (readRaceOutlook(race.eventId, "qualifying") ??
      readRaceOutlook(race.eventId, "fp3") ??
      readRaceOutlook(race.eventId, "fp2") ??
      readRaceOutlook(race.eventId, "fp1"));

  return (
    <RaceDetailView
      race={race}
      outlook={outlook}
      tab={data ? "data" : section}
      raceData={
        data ? (
          <Suspense fallback={<DataLoading />}>
            <RaceData
              query={{ event: race.eventId, session }}
              view={raceDataView(view)}
            />
          </Suspense>
        ) : null
      }
    />
  );
}
