import Link from "next/link";
import type { UrlObject } from "url";
import { DataSessionSelector } from "@/components/data-session-selector";
import styles from "@/app/data-pages.module.css";
import view from "@/app/race-weekend/modules.module.css";
import { sourceLabel } from "@/lib/f1-labels";
import { resolveSession, type SessionQuery } from "@/lib/session-selection";
import { getLapAnalysisBySession } from "@/lib/lap-analysis-service";
import { getRaceControlFeedBySession } from "@/lib/race-control-service";
import { getResultsBySession } from "@/lib/results-service";
import { getWeatherBySession } from "@/lib/weather-service";

const MODULE_TIMEOUT_MS = 6500;
type RaceWeekendSearchParams = SessionQuery;
type ModulePath = "/results" | "/race-control" | "/lap-analysis" | "/weather";

const fallbackResults = { rows: [], source: "openf1-error" as const };
const fallbackRaceControl = {
  data: [],
  source: "openf1-error" as const,
  sessionName: "OpenF1 timeout",
};
const fallbackLapAnalysis = { rows: [], source: "openf1-error" as const };
const fallbackWeather = {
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
  source: "openf1-error" as const,
};

function moduleHref(
  pathname: ModulePath,
  sessionKey: number | null,
  event?: string,
): UrlObject {
  return sessionKey
    ? { pathname, query: { event, session: String(sessionKey) } }
    : { pathname };
}

async function withTimeout<T>(promise: Promise<T>, fallback: T) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timeout = setTimeout(() => resolve(fallback), MODULE_TIMEOUT_MS);
      }),
    ]);
  } catch {
    return fallback;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export default async function SessionRecap({
  query: resolved,
}: {
  query: RaceWeekendSearchParams;
}) {
  const context = await resolveSession(resolved, true);
  const { selectedSessionKey } = context;

  const [results, raceControl, lapAnalysis, weather] = selectedSessionKey
    ? await Promise.all([
        withTimeout(getResultsBySession(selectedSessionKey), fallbackResults),
        withTimeout(
          getRaceControlFeedBySession(selectedSessionKey),
          fallbackRaceControl,
        ),
        withTimeout(
          getLapAnalysisBySession(selectedSessionKey),
          fallbackLapAnalysis,
        ),
        withTimeout(getWeatherBySession(selectedSessionKey), fallbackWeather),
      ])
    : [
        { rows: [], source: "openf1-waiting" as const },
        {
          data: [],
          source: "openf1-waiting" as const,
          sessionName: "Waiting session",
        },
        { rows: [], source: "openf1-waiting" as const },
        { ...fallbackWeather, source: "openf1-waiting" as const },
      ];

  const winner = results.rows[0];
  const fastestLap = lapAnalysis.rows.find(
    (row) => row.bestLap !== "—" && row.bestLap !== "--",
  );
  const latestWeather = weather.summary.latest;
  const available = [
    results.rows.length,
    raceControl.data.length,
    lapAnalysis.rows.length,
    weather.summary.sampleCount,
  ].filter(Boolean).length;

  const modules = [
    {
      title: "比赛结果",
      description: winner
        ? `${winner.driver} 位列当前分类表首位。`
        : "查看完赛顺位、车队与时间差。",
      meta: `${results.rows.length} 条记录 · ${sourceLabel(results.source)}`,
      href: moduleHref("/results", selectedSessionKey, context.eventId),
    },
    {
      title: "赛会控制",
      description:
        raceControl.data[0]?.message ?? "查看旗语、安全车、调查和官方通知。",
      meta: `${raceControl.data.length} 条消息 · ${sourceLabel(raceControl.source)}`,
      href: moduleHref("/race-control", selectedSessionKey, context.eventId),
    },
    {
      title: "圈速分析",
      description: fastestLap
        ? `${fastestLap.driver} 最快圈 ${fastestLap.bestLap}。`
        : "比较最快圈、分段、差距与 stint。",
      meta: `${lapAnalysis.rows.length} 位车手 · ${sourceLabel(lapAnalysis.source)}`,
      href: moduleHref("/lap-analysis", selectedSessionKey, context.eventId),
    },
    {
      title: "赛道天气",
      description: latestWeather
        ? `最新赛道温度 ${latestWeather.trackTemperature}。`
        : "查看温度、湿度、风向和降雨采样。",
      meta: `${weather.summary.sampleCount} 条采样 · ${sourceLabel(weather.source)}`,
      href: moduleHref("/weather", selectedSessionKey, context.eventId),
    },
  ];

  return (
    <section className={styles.page}>
      <header className={styles.pageHead}>
        <div>
          {resolved.event ? (
            <h2 className={styles.title}>单站复盘</h2>
          ) : (
            <h1 className={styles.title}>单站复盘</h1>
          )}
          <p className={styles.lede}>选择赛段后进入结果、赛控、圈速与天气。</p>
        </div>
        <p className={styles.source}>可用模块 {available}/4</p>
      </header>

      <DataSessionSelector
        action="/race-weekend"
        anchor="race-weekend-session-selector"
        context={context}
        submitLabel="载入复盘"
      />

      {selectedSessionKey ? (
        <nav className={view.moduleMap} aria-label="单站复盘模块">
          {modules.map((module) => (
            <Link
              className={view.moduleLink}
              prefetch={false}
              href={module.href}
              key={module.title}
            >
              <span>
                <strong className={view.moduleTitle}>{module.title}</strong>
                <span className={view.moduleDescription}>
                  {module.description}
                </span>
              </span>
              <span className={view.moduleMeta}>{module.meta}</span>
            </Link>
          ))}
        </nav>
      ) : (
        <section className={styles.empty}>
          <h2 className={styles.emptyTitle}>当前没有可用于复盘的赛段</h2>
          <p>OpenF1 暂未返回赛段，请稍后重试。</p>
        </section>
      )}
    </section>
  );
}
