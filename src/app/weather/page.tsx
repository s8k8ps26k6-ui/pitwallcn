import { TemperatureTrend } from "./temperature-trend";
import { DataSessionSelector } from "@/components/data-session-selector";
import styles from "@/app/data-pages.module.css";
import view from "@/app/weather/weather.module.css";
import { sourceLabel } from "@/lib/f1-labels";
import { resolveSession } from "@/lib/session-selection";
import {
  getWeatherBySession,
  getWeatherSelectionData,
} from "@/lib/weather-service";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type WeatherSearchParams = { session?: string };

export default async function WeatherPage({
  searchParams,
}: {
  searchParams: Promise<WeatherSearchParams>;
}) {
  const resolved = await searchParams;
  const selection = await getWeatherSelectionData();
  const context = resolveSession(selection, resolved.session);
  const { selectedSessionKey } = context;
  const weather = selectedSessionKey
    ? await getWeatherBySession(selectedSessionKey)
    : {
        points: [],
        summary: {
          latest: null,
          sampleCount: 0,
          averageTrackTemperature: "—",
          maxTrackTemperature: "—",
          minTrackTemperature: "—",
          maxWindSpeed: "—",
          rainySamples: 0,
        },
        source: "openf1-waiting" as const,
      };
  const latest = weather.summary.latest;
  const recent = weather.points.slice(-72).reverse();
  const trend = weather.points.slice(-18);
  const mobileRows = recent.slice(0, trend.length);

  return (
    <main className={styles.page}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>赛道天气</h1>
          <p className={styles.lede}>本赛段的温度、风和降雨记录</p>
        </div>
        <p className={styles.source}>{sourceLabel(weather.source)}</p>
      </header>

      <DataSessionSelector
        action="/weather"
        anchor="weather-session-selector"
        context={context}
        submitLabel="查看天气"
      />

      {weather.points.length ? (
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
                {latest?.pressure ?? "—"} · 雨量样本{" "}
                {weather.summary.rainySamples}
              </p>
            </article>
          </section>

          <section
            className={styles.sheet}
            aria-labelledby="weather-ledger-title"
          >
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
      ) : (
        <section className={styles.empty}>
          <h2 className={styles.emptyTitle}>该赛段暂无天气数据</h2>
          <p>
            比赛尚未开始，或 OpenF1
            尚未产生可用天气采样。页面不会使用模拟气象读数。
          </p>
        </section>
      )}
    </main>
  );
}
