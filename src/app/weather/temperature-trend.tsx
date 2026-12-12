import type { WeatherPoint } from "@/lib/weather-service";
import view from "./weather.module.css";

/** Preserve real sample spacing and breaks. A zero reading is different from missing data. */
export function TemperatureTrend({ points }: { points: WeatherPoint[] }) {
  const samples = points.filter((point) =>
    Number.isFinite(Date.parse(point.date)),
  );
  const values = samples
    .map((point) => point.trackTemperatureValue)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (values.length < 2) return null;

  const start = Date.parse(samples[0].date);
  const end = Date.parse(samples[samples.length - 1].date);
  if (start === end) return null;
  const low = Math.floor(Math.min(...values));
  const high = Math.max(low + 1, Math.ceil(Math.max(...values)));

  return (
    <figure className={view.trend}>
      <figcaption>
        <span>最近 {values.length} 次测温</span>
        <span>
          {low} – {high} °C
        </span>
      </figcaption>
      <svg
        viewBox="0 0 300 100"
        preserveAspectRatio="none"
        role="img"
        aria-label="赛道温度随时间变化，详细读数见下方采样记录"
      >
        {[0, 50, 100].map((y) => (
          <line
            key={y}
            y1={y}
            y2={y}
            x2="300"
            stroke="var(--color-rule-2)"
            strokeDasharray={y === 50 ? "2 5" : undefined}
          />
        ))}
        {samples.map((point, i) => {
          const value = point.trackTemperatureValue;
          if (value === null || !Number.isFinite(value)) return null;
          const x = ((Date.parse(point.date) - start) / (end - start)) * 300;
          const y = ((high - value) / (high - low)) * 100;
          const previous = samples[i - 1];
          const last = previous?.trackTemperatureValue;
          return (
            <g key={point.date}>
              <title>
                {point.time} · {point.trackTemperature}
              </title>
              {last != null && Number.isFinite(last) && (
                <line
                  x1={
                    ((Date.parse(previous.date) - start) / (end - start)) * 300
                  }
                  y1={((high - last) / (high - low)) * 100}
                  x2={x}
                  y2={y}
                  stroke="currentColor"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              <circle cx={x} cy={y} r="2" fill="currentColor" />
            </g>
          );
        })}
      </svg>
      <div className={view.axis}>
        <span>{samples[0].time}</span>
        <span>{samples[samples.length - 1].time}</span>
      </div>
    </figure>
  );
}
