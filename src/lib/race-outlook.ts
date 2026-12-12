import "server-only";

import type {
  RaceOutlookReport,
  RaceOutlookRequest,
} from "./race-outlook-types";

export type RaceOutlookAdapter = {
  generate(request: RaceOutlookRequest): Promise<RaceOutlookReport | null>;
};

const reports = new Map<string, RaceOutlookReport>();
const generationLocks = new Map<string, Promise<RaceOutlookReport | null>>();

function reportKey(request: RaceOutlookRequest) {
  return `${request.eventId}:${request.stage}`;
}

/**
 * Idempotent server-only generation boundary. There is deliberately no public
 * route: a future authenticated scheduler invokes this adapter after each
 * verified stage. Keys and model calls never enter the client bundle.
 */
export async function generateRaceOutlookOnce(
  request: RaceOutlookRequest,
  adapter: RaceOutlookAdapter,
) {
  const key = reportKey(request);
  const existing = reports.get(key);
  if (existing) return existing;

  const pending = generationLocks.get(key);
  if (pending) return pending;

  const job = adapter
    .generate(request)
    .then((report) => {
      if (
        report &&
        (report.simulation ||
          report.eventId !== request.eventId ||
          report.stage !== request.stage)
      )
        return null;
      if (report) reports.set(key, report);
      return report;
    })
    .finally(() => generationLocks.delete(key));
  generationLocks.set(key, job);
  return job;
}

export function readRaceOutlook(
  eventId: string,
  stage: RaceOutlookRequest["stage"],
) {
  return reports.get(`${eventId}:${stage}`) ?? null;
}
