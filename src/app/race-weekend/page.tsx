import { redirect } from "next/navigation";
import SessionRecap from "@/components/race-detail/session-recap";
import { getRaceByEventId } from "@/lib/atlas/race-detail";
import type { SessionQuery } from "@/lib/session-selection";

// Keep the legacy cross-season selector for direct, session-only links.
export default async function Weekend({
  searchParams,
}: {
  searchParams: Promise<SessionQuery>;
}) {
  const query = await searchParams;
  const event =
    typeof query.event === "string" && getRaceByEventId(query.event);
  if (event && !Array.isArray(query.session)) {
    const params = new URLSearchParams({ section: "recap" });
    if (query.session !== undefined)
      params.set("session", String(query.session));
    redirect(`/races/2026/${event.eventId}?${params}`);
  }
  return (
    <main>
      <SessionRecap query={query} />
    </main>
  );
}
