// OpenF1 /v1/meetings?year=2026. IDs are not calendar rounds.
// Keep the source year and both keys together when adding a season.
const sourceKeys = new Map<string, [number, number]>(
  [
    ["australia", 1279, 10],
    ["china", 1280, 49],
    ["japan", 1281, 46],
    ["miami", 1284, 151],
    ["canada", 1285, 23],
    ["monaco", 1286, 22],
    ["barcelona-catalunya", 1287, 15],
    ["austria", 1288, 19],
    ["great-britain", 1289, 2],
    ["belgium", 1290, 7],
    ["hungary", 1291, 4],
    ["netherlands", 1292, 55],
    ["italy", 1293, 39],
    ["madrid", 1294, 153],
    ["azerbaijan", 1295, 144],
    ["singapore", 1296, 61],
    ["united-states", 1297, 9],
    ["mexico", 1298, 65],
    ["sao-paulo", 1299, 14],
    ["las-vegas", 1300, 152],
    ["qatar", 1301, 150],
    ["abu-dhabi", 1302, 70],
  ].map(([id, meeting, circuit]) => [
    id + "-gp-2026",
    [Number(meeting), Number(circuit)],
  ]),
);

export type SourceSession = {
  year: number;
  meeting_key: number;
  circuit_key: number;
  session_key: number;
  date_start: string;
  session_name: string;
  location: string;
  country_name: string;
  is_cancelled?: boolean;
};

export function eventSource(eventId: string) {
  const keys = sourceKeys.get(eventId);
  return keys && { year: 2026, meetingKey: keys[0], circuitKey: keys[1] };
}

export function belongsToEvent(row: SourceSession, eventId: string) {
  const source = eventSource(eventId);
  return (
    !!source &&
    !row.is_cancelled &&
    row.year === source.year &&
    row.meeting_key === source.meetingKey &&
    row.circuit_key === source.circuitKey
  );
}
