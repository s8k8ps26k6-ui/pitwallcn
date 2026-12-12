import SessionRecap from "@/components/race-detail/session-recap";
import { notFound } from "next/navigation";
import { RaceDetailView } from "@/components/race-detail/race-detail-view";
import { getRaceByEventId } from "@/lib/atlas/race-detail";
import { readRaceOutlook } from "@/lib/race-outlook";

type RaceDetailPageProps = {
  searchParams: Promise<{ section?: string; session?: string | string[] }>;
  params: Promise<{ season: string; eventId: string }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RaceDetailPageProps) {
  const { season, eventId } = await params;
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
  if (season !== "2026") notFound();
  const race = getRaceByEventId(eventId);
  if (!race) notFound();

  const outlook =
    readRaceOutlook(race.eventId, "qualifying") ??
    readRaceOutlook(race.eventId, "fp3") ??
    readRaceOutlook(race.eventId, "fp2") ??
    readRaceOutlook(race.eventId, "fp1");

  const { section, session } = await searchParams;
  return (
    <RaceDetailView
      race={race}
      outlook={outlook}
      tab={section}
      recap={
        section === "recap" ? (
          <SessionRecap query={{ event: eventId, session }} />
        ) : null
      }
    />
  );
}
