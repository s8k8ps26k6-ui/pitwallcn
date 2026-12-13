const paths = {
  podium: "M3 20V10h6v10m0 0V4h6v16m0 0v-7h6v7H3Z",
  flag: "M5 21V4m0 1c5-5 9 4 16-1v10c-7 5-11-4-16 1",
  stopwatch: "M4 13a8 8 0 1 0 16 0 8 8 0 1 0-16 0ZM10 2h4m-2 0v3m6 2 2-2m-8 8 3-3",
  cloud: "M7 19a5 5 0 1 1 0-10 6.4 6.4 0 0 1 12 2 4.1 4.1 0 0 1-1 8H7Z",
  menu: "M2.5 8h19M2.5 16h19",
  close: "m5 5 14 14M19 5 5 19",
  arrow: "M3 12h17m-7-7 7 7-7 7",
  next: "m9 5 7 7-7 7",
  prev: "m15 5-7 7 7 7",
  up: "m5 15 7-7 7 7",
  down: "m5 9 7 7 7-7",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z",
  pin: "M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  calendar:
    "M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM7 3v4m10-4v4M3 10h18",
  clock: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM12 6v6l4 2",
  live: "M4.7 4.7a10.4 10.4 0 0 0 0 14.6m14.6 0a10.4 10.4 0 0 0 0-14.6M8 8a5.7 5.7 0 0 0 0 8m8 0a5.7 5.7 0 0 0 0-8M13.4 12a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 0 1 2.8 0Z",
  pulse: "M2 12h5l3-8 4 16 3-8h5",
  news: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM7 8h10M7 12h10M7 16h6",
  chart: "M4 20V9m8 11V4m8 16v-7",
  panel: "M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM10 4v16",
  swap: "M3 8h17l-4-4m5 12H4l4 4",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
  star: "m12 2 3 6.4 7 1-5.1 5 1.2 7L12 18l-6.1 3.4 1.2-7-5.1-5 7-1z",
};

export function Icon({
  name,
  size = 20,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
