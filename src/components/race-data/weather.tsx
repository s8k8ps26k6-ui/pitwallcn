import { TemperatureTrend } from "@/app/weather/temperature-trend";
import styles from "@/app/data-pages.module.css";
import view from "@/app/weather/weather.module.css";
import { getWeatherBySession } from "@/lib/weather-service";
import { DataUnavailable } from "./data-feedback";

export async function WeatherReadings({ sessionKey }: { sessionKey: number }) {
  const weather = await getWeatherBySession(sessionKey);
  if (!weather.points.length)
    return (
      <DataUnavailable
        failed={weather.source === "openf1-error"}
        label="天气采样"
      />
    );
  const { latest, rain } = weather.summary;
  const recent = weather.points.slice(-72).reverse();
  const trend = weather.points.slice(-18);
  const mobileRows = recent.slice(0, trend.length);

  return (
    <>
      <section className={view.instrumentBoard} aria-label="赛道天气仪表">
        <article className={`${view.instrument} ${view.instrumentMain}`}>
          <p className={view.instrumentLabel}>赛道温度 · {latest?.time}</p>
          <p className={view.instrumentValue}>
            {latest?.trackTemperature ?? "—"}
          </p>
          <p className={view.instrumentSub}>
            均值 {weather.summary.averageTrackTemperature} · 最高{" "}
            {weather.summary.maxTrackTemperature} · 最低{" "}
            {weather.summary.minTrackTemperature}
          </p>
          <TemperatureTrend points={trend} />
        </article>
        <article className={view.instrument}>
          <p className={view.instrumentLabel}>空气</p>
          <p className={view.factValue}>{latest?.airTemperature ?? "—"}</p>
          <p className={view.instrumentSub}>空气温度</p>
        </article>
        <article className={view.instrument}>
          <p className={view.instrumentLabel}>湿度</p>
          <p className={view.factValue}>{latest?.humidity ?? "—"}</p>
          <p className={view.instrumentSub}>相对湿度</p>
        </article>
        <article className={view.instrument}>
          <p className={view.instrumentLabel}>风</p>
          <p className={view.factValue}>{latest?.windSpeed ?? "—"}</p>
          <p className={view.instrumentSub}>
            {latest?.windDirection ?? "方向未知"} · 最大{" "}
            {weather.summary.maxWindSpeed}
          </p>
        </article>
        <article className={view.instrument}>
          <p className={view.instrumentLabel}>降雨 / 气压</p>
          <p className={view.factValue}>{latest?.rainLabel ?? "—"}</p>
          <p className={view.instrumentSub}>
            {latest?.pressure ?? "—"}
            {rain && (
              <>
                <br />
                有雨 {rain.rainy} 次 / 已测 {rain.observed} 次
              </>
            )}
          </p>
        </article>
      </section>

      <section className={styles.sheet} aria-labelledby="weather-ledger-title">
        <div className={styles.sheetHead}>
          <h2 className={styles.sheetTitle} id="weather-ledger-title">
            天气记录
          </h2>
          <p className={styles.sheetNote}>
            共 {weather.summary.sampleCount} 条采样 · 按北京时间倒序排列
          </p>
        </div>
        <div className={styles.mobileRows}>
          {mobileRows.map((point) => (
            <article className={styles.mobileRow} key={point.date}>
              <span className={styles.position}>{point.time}</span>
              <div>
                <strong>{point.trackTemperature}</strong>
                <p>赛道 · 空气 {point.airTemperature}</p>
              </div>
              <div>
                <strong>{point.rainLabel}</strong>
                <p>{point.windSpeed}</p>
              </div>
            </article>
          ))}
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>时间</th>
                <th>赛道</th>
                <th>空气</th>
                <th>湿度</th>
                <th>气压</th>
                <th>降雨</th>
                <th>风向</th>
                <th>风速</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((point) => (
                <tr key={point.date}>
                  <td className={styles.position}>{point.time}</td>
                  <td className={styles.accentValue}>
                    {point.trackTemperature}
                  </td>
                  <td className={styles.mono}>{point.airTemperature}</td>
                  <td className={styles.mono}>{point.humidity}</td>
                  <td className={styles.mono}>{point.pressure}</td>
                  <td>{point.rainLabel}</td>
                  <td className={styles.mono}>{point.windDirection}</td>
                  <td className={styles.mono}>{point.windSpeed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
