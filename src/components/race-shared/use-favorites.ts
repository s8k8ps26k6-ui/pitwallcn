"use client";

import { useEffect, useState } from "react";
import {
  EMPTY_ATLAS_FAVORITES,
  getAtlasStorage,
  readAtlasFavorites,
  toggleFavoriteCircuit,
  toggleFavoriteEvent,
  writeAtlasFavorites,
} from "@/lib/atlas/favorites";
import type { UnifiedRace } from "@/lib/atlas/race-detail";

export function useFavorites() {
  const [saved, setSaved] = useState(EMPTY_ATLAS_FAVORITES);
  useEffect(() => {
    const refresh = () => setSaved(readAtlasFavorites(getAtlasStorage()));
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  function toggle(entry: UnifiedRace, kind: "event" | "circuit") {
    const next =
      kind === "event"
        ? toggleFavoriteEvent(saved, entry.eventId)
        : toggleFavoriteCircuit(saved, entry.circuitId);
    setSaved(next);
    writeAtlasFavorites(getAtlasStorage(), next);
  }
  return {
    toggle,
    hasEvent: (entry: UnifiedRace) => saved.eventIds.includes(entry.eventId),
    hasCircuit: (entry: UnifiedRace) =>
      saved.circuitIds.includes(entry.circuitId),
  };
}
