import { readFile } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { privatePreview } from "@/lib/prediction-access";
import { predictionView } from "@/lib/atlas/prediction";
import { getRaceByEventId } from "@/lib/atlas/race-detail";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const event = new URL(request.url).searchParams.get("event") ?? "";
  if (!privatePreview(request.headers) || !/^[a-z0-9-]+$/.test(event))
    return new Response(null, { status: 404, headers });
  const race = getRaceByEventId(event);
  const start = race?.sessions.find((s) => s.name === "正赛")?.startTime;
  if (
    !race ||
    race.eventId !== event ||
    !start ||
    race.race.status === "cancelled"
  )
    return new Response(null, { status: 404, headers });
  try {
    const dir = process.env.PREDICTION_DIR;
    const mode = process.env.PREDICTION_MODE;
    if (
      !dir ||
      !isAbsolute(dir) ||
      !["synthetic", "research"].includes(mode ?? "")
    )
      throw Error();
    const data = JSON.parse(await readFile(join(dir, event + ".json"), "utf8"));
    return Response.json(
      predictionView(
        data,
        event,
        start,
        Date.now(),
        mode === "synthetic",
        race.race.isSprint,
      ),
      { headers },
    );
  } catch (e) {
    return new Response(null, {
      headers,
      status: (e as NodeJS.ErrnoException).code === "ENOENT" ? 204 : 503,
    });
  }
}
