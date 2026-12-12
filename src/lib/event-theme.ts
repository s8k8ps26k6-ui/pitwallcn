// Only the ambient light changes with the venue. Selection stays LAPMETRY orange.
const venueLights: Record<string, string> = {
  netherlands: "#28749c",
  belgium: "#55758a",
  hungary: "#65769c",
  italy: "#477f78",
  singapore: "#3c87a1",
  japan: "#5475a1",
  australia: "#3d87a9",
};

export function getVenueLight(raceId: string) {
  return venueLights[raceId] ?? "#4d8ba9";
}
