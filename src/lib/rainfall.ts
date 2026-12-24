/** Missing or invalid observations cannot establish dry conditions. */
export function readRainfall(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value > 0;
  }
  return null;
}

export function summarizeRainfall(points: readonly { rainfall: boolean | null }[]) {
  const observed = points.filter((point) => point.rainfall !== null);
  if (!observed.length) return null;
  return {
    observed: observed.length,
    rainy: observed.filter((point) => point.rainfall).length,
  };
}
