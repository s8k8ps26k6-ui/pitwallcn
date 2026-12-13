import { StandaloneData } from "@/components/race-data/race-data";
import type { SessionQuery } from "@/lib/session-selection";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SessionQuery>;
}) {
  return <StandaloneData view="lap-analysis" query={await searchParams} />;
}
