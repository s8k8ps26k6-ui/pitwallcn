"use client";

import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  AtlasGlobe,
  EUROPE_ENTRY_ID,
  type AtlasViewMode,
} from "../atlas-v2/atlas-globe";
import {
  getSeason2026,
  getSeasonRaceSelection2026,
} from "@/lib/atlas/season-2026";
import {
  getLocalCalendarEntry,
  getSeasonCalendarEntries2026,
} from "@/lib/atlas/events-2026";
import { getCircuitForRace } from "@/lib/atlas/circuit-registry";
import { ATLAS_RENDER_DEFAULTS } from "@/lib/atlas/render-settings";
import { getSessionLabel } from "@/lib/atlas/race-detail";
import { sessionScheduleState } from "@/lib/atlas/prototype-state";
import atlas from "../atlas-v2/season-atlas.module.css";
import styles from "./home-globe.module.css";
import { Icon } from "../icon";
import { SiteHeader } from "../site-header";
import { MobileRaceDock } from "../mobile-race-dock";
import { CircuitOutline } from "../race-shared/circuit-outline";
import { raceCopy, RaceFlag } from "../race-shared/race-format";
import { usePathname } from "next/navigation";

const homeLighting = {
  ...ATLAS_RENDER_DEFAULTS,
  saturation: 0.64,
  exposure: 0.94,
  cloudsOpacity: 0.88,
};
import { getHomepageSessionSummary } from "@/lib/atlas/homepage-state";
import type { Route } from "next";
import {
  useAtlasViewport,
  useRaceSheet,
} from "../atlas-prototype/use-race-sheet";

class GlobeBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
const formatTime = (iso: string, zone: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: zone,
  }).format(new Date(iso));

export function GlobeHomepage({
  viewport,
}: { viewport?: { width: number; height: number } } = {}) {
  const [now, setNow] = useState<Date | null>(null);
  const [compact, setCompact] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [measure, setMeasure] = useState(false);
  const [webgl, setWebgl] = useState<"checking" | "supported" | "blocked">(
    "checking",
  );
  const [contextLost, setContextLost] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const path = usePathname();
  const [beijingTime, setBeijingTime] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mode, setMode] = useState<AtlasViewMode>("global");
  const [navigation, setNavigation] = useState(0);
  const [focusVersion, setFocusVersion] = useState(1);

  const rootRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const { sheetRef, zoneRef, bodyRef, peekRef, stop, settle, toggle } =
    useRaceSheet(compact, "spring");
  useAtlasViewport(viewportRef);
  useEffect(() => {
    if (stop !== "expanded") return;
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        sheetRef.current?.contains(event.target as Node)
      )
        settle("collapsed");
    };
    document.addEventListener("keydown", escape);

    if (compact && !sheetRef.current?.contains(document.activeElement))
      zoneRef.current
        ?.querySelector<HTMLButtonElement>("[data-sheet-handle]")
        ?.focus({ preventScroll: true });
    return () => document.removeEventListener("keydown", escape);
  }, [stop, compact, sheetRef, zoneRef, settle]);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const refresh = () => setNow(new Date());
    const sync = () => {
      setCompact(
        (rootRef.current?.getBoundingClientRect().width ?? window.innerWidth) <=
          800,
      );
      setReduced(preference.matches);
    };
    const visibility = () => {
      setVisible(document.visibilityState === "visible");
      refresh();
    };
    setMeasure(
      new URLSearchParams(window.location.search).get("measure") === "1",
    );
    const probe = document.createElement("canvas");
    let supported = false;
    try {
      const context = probe.getContext("webgl2");
      supported = Boolean(context);
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      supported = false;
    }
    setWebgl(supported ? "supported" : "blocked");
    preference.addEventListener("change", sync);
    sync();
    visibility();
    const resizeObserver = new ResizeObserver(sync);
    if (rootRef.current) resizeObserver.observe(rootRef.current);
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("resize", sync);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("focus", refresh);
    return () => {
      preference.removeEventListener("change", sync);
      resizeObserver.disconnect();
      clearInterval(timer);
      window.removeEventListener("resize", sync);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  // Opt-in real browser measurements. These are DOM/navigation timings, never GPU FPS.
  useEffect(() => {
    const root = rootRef.current;
    if (!now || !measure || !root || root.dataset.homeShellMetrics) return;
    const navigation = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    root.dataset.homeShellMetrics = JSON.stringify({
      shellCommitObservedMs: performance.now(),
      responseEndMs: navigation?.responseEnd ?? null,
      domInteractiveMs: navigation?.domInteractive ?? null,
      viewportWidth: root.clientWidth,
      viewportHeight: root.clientHeight,
      deviceDpr: window.devicePixelRatio,
      serverMode: process.env.NODE_ENV,
    });
    const frame = requestAnimationFrame(() => {
      root.dataset.homeShellNextRafMs = String(performance.now());
    });
    return () => cancelAnimationFrame(frame);
  }, [now, measure]);
  // Only the mounted scene receives context listeners; the preflight context is released.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let canvas: HTMLCanvasElement | null = null;
    const lost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const restored = () => setContextLost(false);
    const attach = () => {
      const next = root.querySelector("canvas");
      if (!next || next === canvas) return;
      canvas?.removeEventListener("webglcontextlost", lost);
      canvas?.removeEventListener("webglcontextrestored", restored);
      canvas = next;
      canvas.addEventListener("webglcontextlost", lost);
      canvas.addEventListener("webglcontextrestored", restored);
    };
    const observer = new MutationObserver(attach);
    observer.observe(root, { childList: true, subtree: true });
    attach();
    return () => {
      observer.disconnect();
      canvas?.removeEventListener("webglcontextlost", lost);
      canvas?.removeEventListener("webglcontextrestored", restored);
    };
  }, []);
  const clock = now ?? new Date(0);
  const races = useMemo(() => getSeason2026(now ?? new Date(0)), [now]);
  const automatic = useMemo(
    () => getSeasonRaceSelection2026(now ?? new Date(0)),
    [now],
  );
  const race =
    races.find((r) => r.id === selectedId) ??
    races.find((r) => r.id === automatic.race.id)!;
  const entry = getSeasonCalendarEntries2026(races).find(
    (e) => e.eventId === race.eventId,
  )!;
  const circuit = getCircuitForRace(race, races);
  const local = getLocalCalendarEntry(race);
  const info = raceCopy(race);
  const expanded = stop === "expanded";
  const index = races.indexOf(race);
  const railStart = Math.max(0, Math.min(index - 1, races.length - 4));
  const selectedZone = local?.timeZone ?? circuit?.timeZone;
  const sessionSummary = getHomepageSessionSummary(
    entry.sessions,
    clock.getTime(),
  );
  const nextSession = sessionSummary.next?.session;
  const displayZone = beijingTime ? "Asia/Shanghai" : (selectedZone ?? "UTC");
  const phase = selectedId
    ? race.status === "completed"
      ? "历史赛事"
      : "赛站档案"
    : automatic.phase === "current"
      ? "当前比赛周"
      : automatic.phase === "next"
        ? "下一站"
        : "赛季收官";
  const onReady = useCallback(() => setReady(true), []);
  const select = useCallback(
    (id: string) => {
      if (id === EUROPE_ENTRY_ID) {
        setMode("europe-focus");
        setNavigation((v) => v + 1);
        return;
      }
      setSelectedId(id);
      setMode("station-focus");
      setNavigation((v) => v + 1);
      setPanelOpen(true);
      bodyRef.current?.scrollTo(0, 0);
    },
    [bodyRef],
  );
  const navigate = (nextMode: AtlasViewMode) => {
    setMode(nextMode);
    setNavigation((v) => v + 1);
  };
  const reset = () => {
    setSelectedId(null);
    setMode("global");
    setNavigation((v) => v + 1);
    setFocusVersion((v) => v + 1);
  };
  const openCurrent = () => {
    reset();
    setPanelOpen(true);
    if (compact) settle("expanded");
  };
  const fallback = (
    <div className={styles.fallback}>
      <div className={styles.nightEarth} aria-hidden="true" />
      <span role="status">静态夜景 · 交互地球不可用</span>
    </div>
  );
  const href = ("/races/2026/" + race.eventId) as Route;
  return (
    <div
      ref={viewportRef}
      className={styles.viewport}
      style={
        viewport
          ? {
              width: viewport.width,
              height: viewport.height,
              right: "auto",
              bottom: "auto",
            }
          : undefined
      }
    >
      <main
        ref={rootRef}
        className={styles.root}
        data-sheet={stop}
        data-panel={panelOpen ? "open" : "closed"}
        data-selected-event={race.id}
        data-home-ready={now ? "true" : "false"}
        data-webgl={webgl}
        data-view={mode}
        aria-label={path === "/" ? "全球赛事" : "LAPMETRY 全球赛事首页原型"}
      >
        <div
          data-focused={Boolean(selectedId || hoveredId)}
          className={`${styles.globe} ${atlas.labels}`}
          data-testid="globe-stage"
          inert={compact && stop === "expanded"}
          role="region"
          aria-label="交互式全球赛事地球"
          aria-describedby="home-globe-help"
        >
          <span id="home-globe-help" className={styles.srOnly}>
            拖动旋转地球，双指或滚轮缩放。也可以通过导航菜单直接选择赛事。
          </span>
          {webgl === "blocked" && fallback}
          {now && webgl === "supported" && (
            <GlobeBoundary fallback={fallback}>
              <AtlasGlobe
                races={races}
                hoveredTargetId={hoveredId}
                hoveredRace={races.find((r) => r.id === hoveredId) ?? null}
                selectedRace={selectedId ? race : null}
                currentRace={automatic.race}
                autoFocusRace={automatic.race}
                autoFocusVersion={focusVersion}
                viewMode={mode}
                navigationVersion={navigation}
                reducedMotion={reduced}
                compact={compact}
                active={
                  visible && !contextLost && !(compact && stop === "expanded")
                }
                renderSettings={homeLighting}
                onHoverTarget={setHoveredId}
                onSelectTarget={select}
                onSceneReady={onReady}
                diagnostics={measure}
                fitGlobe
                performanceMode
              />
            </GlobeBoundary>
          )}
        </div>
        <SiteHeader
          label={path === "/" ? "主要导航" : "首页主导航"}
          disabled={compact && expanded}
        >
          <label>
            选择赛站
            <select
              aria-label="导航选择赛事"
              value={race.id}
              onChange={(event) => select(event.target.value)}
            >
              {races.map((r) => (
                <option key={r.id} value={r.id}>
                  {raceCopy(r).round} · {raceCopy(r).name}
                </option>
              ))}
            </select>
          </label>
        </SiteHeader>
        <div className={styles.controls} inert={compact && expanded}>
          {webgl === "supported" && (
            <div className={styles.viewRail} role="group" aria-label="地球视角">
              <button
                aria-pressed={mode === "global"}
                onClick={() => navigate("global")}
              >
                <Icon name="globe" size={16} />
                全球
              </button>
              <button
                aria-pressed={mode === "europe-focus"}
                onClick={() => navigate("europe-focus")}
              >
                欧洲
              </button>
            </div>
          )}
          {selectedId && (
            <button
              className={styles.reset}
              aria-label="当前比赛周"
              onClick={openCurrent}
            >
              <Icon name="reset" size={16} />
              当前站
            </button>
          )}
          <Link
            href="/atlas-v2"
            className={styles.atlas}
            aria-label="探索 Atlas"
          >
            探索 Atlas <Icon name="arrow" size={16} />
          </Link>
        </div>
        <button
          className={styles.panelToggle}
          aria-controls="home-race-panel"
          aria-label={panelOpen ? "收起赛事面板" : "打开赛事面板"}
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((v) => !v)}
        >
          <Icon name="panel" size={19} />
          {panelOpen ? "收起面板" : "显示面板"}
        </button>
        {((webgl !== "blocked" && !ready) || contextLost) && (
          <div className={styles.loading} role="status">
            {contextLost ? "地球影像中断，正在恢复" : "载入地球影像…"}
          </div>
        )}
        <aside
          id="home-race-panel"
          ref={sheetRef}
          inert={!compact && !panelOpen}
          className={styles.sheet}
          data-testid="race-sheet"
          data-stop={stop}
          aria-label="比赛周控制面板"
        >
          <div
            ref={zoneRef}
            className={styles.gestureZone}
            data-testid="sheet-gesture-zone"
          >
            <span
              ref={peekRef}
              className={styles.peekMeasure}
              aria-hidden="true"
            />
            <div className={styles.edition}>
              {now && <RaceFlag country={race.country} />}
              <span>ROUND {now ? info.round : "—"}</span>
              <i />
              {now ? phase : "读取赛历"}
              <div className={styles.arrows}>
                <button
                  aria-label="上一站"
                  disabled={!index}
                  onClick={() => select(races[index - 1].id)}
                >
                  <Icon name="prev" size={17} />
                </button>
                <button
                  aria-label="下一站"
                  disabled={index === races.length - 1}
                  onClick={() => select(races[index + 1].id)}
                >
                  <Icon name="next" size={17} />
                </button>
              </div>
            </div>
            <div className={styles.raceTitle}>
              <h1 aria-live="polite">{now ? info.name : "全球赛事"}</h1>
              {now && (
                <CircuitOutline
                  className={styles.mobileTrace}
                  outline={circuit?.outline}
                  title={info.circuit}
                />
              )}
            </div>
            <p className={styles.english} lang="en">
              {now ? race.name : "Formula 1"}
            </p>
            <div className={styles.meta}>
              <span>
                <Icon name="calendar" size={17} />
                {now && "2026年" + info.dates}
              </span>
              <span>
                <Icon name="pin" size={17} />
                {now && info.circuit}
              </span>
            </div>
            {now && nextSession && (
              <p className={styles.next}>
                下一节 · {nextSession.name}　
                {formatTime(nextSession.startTime, displayZone)}（
                {beijingTime ? "北京时间" : "当地时间"}）
              </p>
            )}
            <div className={styles.actions}>
              <Link
                href={href}
                className={styles.detail}
                aria-label="打开赛事详情"
              >
                赛事详情
                <Icon name="arrow" size={18} />
              </Link>
              <button
                data-sheet-handle
                className={styles.expand}
                aria-expanded={expanded}
                aria-controls="home-race-week-content"
                onClick={toggle}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    settle("expanded");
                  }
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    settle("collapsed");
                  }
                }}
              >
                {expanded ? (compact ? "返回地球" : "收起赛程") : "周末赛程"}
                <Icon name={expanded ? "down" : "up"} size={16} />
              </button>
            </div>
          </div>
          <div
            ref={bodyRef}
            id="home-race-week-content"
            data-sheet-scroll
            className={styles.sheetBody}
            inert={!expanded}
          >
            <div className={styles.sectionHeading}>
              <h2>周末赛程</h2>
              {sessionSummary.confirmedCount === 0 &&
                entry.sessions.length > 0 && <span>本站未收录开赛时间</span>}
              {sessionSummary.confirmedCount > 0 && (
                <button
                  aria-label="使用北京时间"
                  aria-pressed={beijingTime}
                  onClick={() => setBeijingTime((v) => !v)}
                >
                  {beijingTime
                    ? "北京时间"
                    : displayZone === "UTC"
                      ? "UTC"
                      : "赛道当地"}
                  <Icon name="swap" size={16} />
                </button>
              )}
            </div>
            <ol className={styles.timeline}>
              {entry.sessions.map((session, index) => {
                const state = sessionScheduleState(session, clock.getTime());
                return (
                  <li key={session.name} data-next={nextSession === session}>
                    <strong>{session.name}</strong>
                    {state === "unconfirmed" ? (
                      <span>
                        {sessionSummary.confirmedCount
                          ? "待公布"
                          : getSessionLabel(session, index, race.isSprint)}
                      </span>
                    ) : (
                      <time dateTime={session.startTime}>
                        {formatTime(session.startTime, displayZone)}
                      </time>
                    )}
                  </li>
                );
              })}
            </ol>
            {!entry.sessions.length && (
              <p className={styles.note}>本站赛程待公布</p>
            )}
            {sessionSummary.confirmedCount > 0 && (
              <p className={styles.note}>以上为计划开赛时间。</p>
            )}
            <h2>{info.circuit}</h2>
            <p className={styles.note}>
              {info.location} · {race.circuitName}
            </p>
            <dl className={styles.facts}>
              <div>
                <dt>赛道长度</dt>
                <dd>
                  {circuit?.lengthKm?.toFixed(3) ?? "—"} <small>km</small>
                </dd>
              </div>
              <div>
                <dt>正赛圈数</dt>
                <dd>
                  {circuit?.laps ?? "—"} <small>圈</small>
                </dd>
              </div>
              <div>
                <dt>周末赛制</dt>
                <dd>{race.isSprint ? "冲刺" : "常规"}</dd>
              </div>
            </dl>
            <nav className={styles.dataLinks} aria-label="赛事数据入口">
              <Link href="/live">实时计时</Link>
              <Link href="/results">比赛结果</Link>
              <Link href="/standings">积分榜</Link>
            </nav>
          </div>
        </aside>
        <section className={styles.season} aria-label="赛季赛历">
          <header>
            <h2>
              赛季赛历 <small>2026</small>
            </h2>
            <Link href="/schedule">
              完整赛历
              <Icon name="next" size={14} />
            </Link>
          </header>
          <div className={styles.strip}>
            {races.slice(railStart, railStart + 4).map((item) => {
              const copy = raceCopy(item);
              return (
                <button
                  key={item.id}
                  onClick={() => select(item.id)}
                  aria-pressed={race.id === item.id}
                >
                  <span>
                    <b>R{copy.round}</b>
                    {copy.dates}
                    <strong>{copy.name}</strong>
                  </span>
                  <CircuitOutline
                    className={styles.trace}
                    outline={getCircuitForRace(item, races)?.outline}
                    title={copy.circuit}
                  />
                </button>
              );
            })}
          </div>
        </section>
        <div inert={compact && expanded} className={styles.dock}>
          {now && <MobileRaceDock eventId={entry.eventId} />}
        </div>
      </main>
    </div>
  );
}
