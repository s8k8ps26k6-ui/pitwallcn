import { StandaloneData } from "@/components/race-data/race-data";
import type { SessionQuery } from "@/lib/session-selection";

export default async function Weekend({
  searchParams,
}: {
  searchParams: Promise<SessionQuery>;
}) {
  return <StandaloneData query={await searchParams} view="results" recap />;
}
