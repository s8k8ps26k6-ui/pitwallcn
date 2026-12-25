import { redirect } from "next/navigation";
import { GlobeHomepage } from "@/components/home-globe/home-globe";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ season?: string; station?: string }>;
}) {
  const { season, station } = await searchParams;
  if (season === "2027" || (typeof station === "string" && station.endsWith("-gp-2027"))) {
    redirect("/schedule?season=2027");
  }
  return <GlobeHomepage />;
}
