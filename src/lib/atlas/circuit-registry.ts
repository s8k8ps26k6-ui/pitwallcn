import type { AtlasRegion, SeasonRace } from "./season-2026";
import {
  CIRCUIT_OUTLINE_LAST_VERIFIED,
  CIRCUIT_OUTLINE_SOURCE,
  CIRCUIT_OUTLINES_2026,
} from "./circuit-outlines-2026";

export type CircuitStatus =
  | "active"
  | "reserve"
  | "inactive"
  | "historic"
  | "retired";

export type CircuitOutlinePoint = readonly [number, number];

export type CircuitRegistryEntry = {
  id: string;
  name: string;
  aliases: readonly string[];
  country: string;
  city: string;
  region: AtlasRegion;
  latitude: number;
  longitude: number;
  timeZone: string;
  outline?: readonly CircuitOutlinePoint[];
  lengthKm?: number;
  laps?: number;
  status: CircuitStatus;
  source: string;
  lastVerified: string;
};

type CircuitOverride = Partial<
  Pick<
    CircuitRegistryEntry,
    "aliases" | "outline" | "lengthKm" | "laps" | "status"
  >
>;

const CIRCUIT_OVERRIDES: Record<string, CircuitOverride> = {
  australia: { lengthKm: 5.278, laps: 58 },
  china: { lengthKm: 5.451, laps: 56 },
  japan: { lengthKm: 5.807, laps: 53 },
  miami: { lengthKm: 5.412, laps: 57 },
  canada: { lengthKm: 4.361, laps: 70 },
  monaco: { lengthKm: 3.337, laps: 78 },
  "barcelona-catalunya": {
    lengthKm: 4.657,
    laps: 66,
  },
  austria: { lengthKm: 4.318, laps: 71 },
  "great-britain": { lengthKm: 5.891, laps: 52 },
  belgium: { lengthKm: 7.004, laps: 44 },
  hungary: { lengthKm: 4.381, laps: 70 },
  netherlands: { lengthKm: 4.259, laps: 72 },
  italy: { lengthKm: 5.793, laps: 53 },
  madrid: { },
  azerbaijan: { lengthKm: 6.003, laps: 51 },
  singapore: { lengthKm: 4.94, laps: 62 },
  "united-states": { lengthKm: 5.513, laps: 56 },
  mexico: { lengthKm: 4.304, laps: 71 },
  "sao-paulo": { lengthKm: 4.309, laps: 71 },
  "las-vegas": { lengthKm: 6.201, laps: 50 },
  qatar: { lengthKm: 5.419, laps: 57 },
  "abu-dhabi": { lengthKm: 5.281, laps: 58 },
};

function createCircuitEntry(race: SeasonRace): CircuitRegistryEntry {
  const override = CIRCUIT_OVERRIDES[race.id] ?? {};
  return {
    id: race.id,
    name: race.circuitName,
    aliases: override.aliases ?? [],
    country: race.country,
    city: race.city,
    region: race.region,
    latitude: race.latitude,
    longitude: race.longitude,
    timeZone: race.timeZone,
    outline: override.outline ?? CIRCUIT_OUTLINES_2026[race.id],
    lengthKm: override.lengthKm,
    laps: override.laps,
    status: override.status ?? "active",
    source: override.outline
      ? "2026 F1 calendar + circuit registry verification"
      : `${CIRCUIT_OUTLINE_SOURCE} · MIT license; calendar fields separately verified`,
    lastVerified: override.outline
      ? "2026-07-26"
      : CIRCUIT_OUTLINE_LAST_VERIFIED,
  };
}

/**
 * The registry is deliberately separate from the event/calendar layer. During
 * a circuit change, render code keeps using the circuit id while the season
 * entry selects which active circuit is instantiated.
 */
export function getCircuitRegistry2026(races: readonly SeasonRace[]) {
  return races.map(createCircuitEntry);
}

export function getCircuitForRace(
  race: SeasonRace,
  races: readonly SeasonRace[],
) {
  const circuitId = race.circuitId ?? race.id;
  return getCircuitRegistry2026(races).find((circuit) => circuit.id === circuitId);
}
