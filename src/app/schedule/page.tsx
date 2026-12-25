import { pageUrls } from "@/lib/site-url";
import { CalendarPreview, SeasonLinks } from "@/components/season-calendar/preview";
import { SeasonCalendar } from "@/components/season-calendar/season-calendar";
import { getCurrentSeasonRace, getSeasonRaces } from "@/lib/atlas/race-detail";

export const dynamic = "force-dynamic";

type Query = { season?: string; format?: string; event?: string };
type Props = { searchParams: Promise<Query> };

function previewRequested({ season, event }: Query) {
  return season === "2027" || (!season && typeof event === "string" && event.endsWith("-gp-2027"));
}

export async function generateMetadata(props: Props) {
  const preview = previewRequested(await props.searchParams);
  return {
    ...pageUrls(preview ? "/schedule?season=2027" : "/schedule"),
    title: preview ? "2027 赛季赛历预览" : "2026 赛季赛历归档",
    description: preview
      ? "2027 F1 赛历、冲刺周末及各赛段的当地和北京时间。"
      : "LAPMETRY 2026 Formula 1 season calendar.",
  };
}

export default async function SchedulePage(props: Props) {
  const query = await props.searchParams;
  if (previewRequested(query)) {
    return (
      <>
        <SeasonLinks year={2027} />
        <CalendarPreview sprintOnly={query.format === "sprint"} />
      </>
    );
  }
  const current = getCurrentSeasonRace();
  return (
    <>
      <SeasonLinks year={2026} />
      <SeasonCalendar
        races={getSeasonRaces()}
        currentEventId={current.race.eventId}
        phase={current.phase}
      />
    </>
  );
}
