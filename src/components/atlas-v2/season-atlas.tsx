"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Route } from "next";
import { useSearchParams } from "next/navigation";
import { AtlasGlobe, EUROPE_ENTRY_ID, type AtlasViewMode } from "./atlas-globe";
import {
  getSeason2026,
  getSeasonRaceSelection2026,
} from "@/lib/atlas/season-2026";
import {
  ATLAS_RENDER_DEFAULTS,
  type AtlasRenderSettings,
} from "@/lib/atlas/render-settings";
import { getSolarState } from "@/lib/atlas/solar";
import {
  getSeasonCalendarEntries2026,
  type SeasonCalendarEntry,
} from "@/lib/atlas/events-2026";
import { getCircuitForRace } from "@/lib/atlas/circuit-registry";
import { SiteHeader } from "../site-header";
import { Icon } from "../icon";
import { raceCopy, RaceFlag } from "../race-shared/race-format";
import { CircuitOutline } from "../race-shared/circuit-outline";
import { getLocalCalendarEntry } from "@/lib/atlas/events-2026";
import { formatLocalDateTime } from "@/lib/atlas/race-detail";
import {
  EMPTY_ATLAS_FAVORITES,
  getAtlasStorage,
  readAtlasFavorites,
  toggleFavoriteCircuit,
  toggleFavoriteEvent,
  writeAtlasFavorites,
  type AtlasFavorites,
} from "@/lib/atlas/favorites";
import styles from "./season-atlas.module.css";

const AtlasDebugPanel = dynamic(
  () => import("./atlas-debug-panel").then((module) => module.AtlasDebugPanel),
  { ssr: false },
);

export type AtlasScrollStage = "global-core" | "season-data-reserved";

type WebGLState = "checking" | "ready" | "blocked";

const ATLAS_RETURN_STATE_KEY = "gd:atlas-return-state";

type AtlasReturnState = {
  viewMode: AtlasViewMode;
  selectedRaceId: string | null;
  focusExpanded: boolean;
};

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    const sync = () => setMatches(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [query]);

  return matches;
}

function useWebGLState() {
  const [state, setState] = useState<WebGLState>("checking");

  useEffect(() => {
    const canvas = document.createElement("canvas");
    let supported = false;

    try {
      supported = Boolean(
        canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ??
        canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true }),
      );
    } catch {
      supported = false;
    }

    setState(supported ? "ready" : "blocked");
  }, []);

  return state;
}

function useDocumentVisibility() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const sync = () => setVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return visible;
}

function useSeasonClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return now;
}

function getNextSession(entry: SeasonCalendarEntry, now: Date) {
  const nowMs = now.getTime();
  return (
    entry.sessions.find((session) => {
      if (!session.isTimeConfirmed) return false;
      const startMs = Date.parse(session.startTime);
      return Number.isFinite(startMs) && startMs >= nowMs;
    }) ?? null
  );
}

function statusLabel(
  phase: "current" | "next" | "off-season",
  selected: boolean,
  isAutomaticRace: boolean,
) {
  if (selected) return "选中站";
  if (!isAutomaticRace) return "赛站预览";
  if (phase === "current") return "当前比赛周";
  if (phase === "next") return "下一站";
  return "赛季收官";
}

export function SeasonAtlas() {
  const rootRef = useRef<HTMLElement>(null);
  const initialFocusRequestedRef = useRef(false);
  const returnStateRestoredRef = useRef(false);
  const now = useSeasonClock();
  const races = useMemo(() => getSeason2026(now), [now]);
  const automaticSelection = useMemo(
    () => getSeasonRaceSelection2026(now),
    [now],
  );
  const currentRace = automaticSelection.race;
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);
  const [selectedRaceId, setSelectedRaceId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<AtlasViewMode>("global");
  const [navigationVersion, setNavigationVersion] = useState(0);
  const [autoFocusVersion, setAutoFocusVersion] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [renderSettings, setRenderSettings] = useState<AtlasRenderSettings>(
    ATLAS_RENDER_DEFAULTS,
  );
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [focusExpanded, setFocusExpanded] = useState(false);
  const [favorites, setFavorites] = useState<AtlasFavorites>(
    EMPTY_ATLAS_FAVORITES,
  );
  const searchParams = useSearchParams();
  const webglState = useWebGLState();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const compact = useMediaQuery("(max-width: 800px), (pointer: coarse)");
  const documentVisible = useDocumentVisibility();
  const solarState = useMemo(() => {
    const fixed = new Date(renderSettings.fixedUtc);
    const sourceDate =
      renderSettings.timeMode === "fixed" && !Number.isNaN(fixed.getTime())
        ? fixed
        : now;
    return getSolarState(sourceDate);
  }, [now, renderSettings.fixedUtc, renderSettings.timeMode]);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_ATLAS_DEBUG !== "1") return;
    setDebugEnabled(
      new URLSearchParams(window.location.search).get("atlasDebug") === "1",
    );
  }, []);

  useEffect(() => {
    setFavorites(readAtlasFavorites(getAtlasStorage()));
  }, []);

  useEffect(() => {
    if (returnStateRestoredRef.current) return;
    try {
      const raw = window.sessionStorage.getItem(ATLAS_RETURN_STATE_KEY);
      if (!raw || searchParams.get("station")) return;
      const saved = JSON.parse(raw) as AtlasReturnState;
      const selected = saved.selectedRaceId
        ? races.find((race) => race.id === saved.selectedRaceId)
        : null;
      if (saved.viewMode === "global" || selected) {
        returnStateRestoredRef.current = true;
        initialFocusRequestedRef.current = saved.viewMode !== "global";
        setHoveredTargetId(null);
        setSelectedRaceId(selected?.id ?? null);
        setViewMode(saved.viewMode === "global" ? "global" : saved.viewMode);
        setFocusExpanded(Boolean(saved.focusExpanded));
        setNavigationVersion((version) => version + 1);
      }
    } catch {
      // Atlas state is optional and should never block a globe load.
    }
  }, [races, searchParams]);

  useEffect(() => {
    try {
      const snapshot: AtlasReturnState = {
        viewMode,
        selectedRaceId,
        focusExpanded,
      };
      window.sessionStorage.setItem(
        ATLAS_RETURN_STATE_KEY,
        JSON.stringify(snapshot),
      );
    } catch {
      // Storage may be unavailable in private browser modes.
    }
  }, [focusExpanded, selectedRaceId, viewMode]);

  const hoveredRace = useMemo(
    () => races.find((race) => race.id === hoveredTargetId) ?? null,
    [hoveredTargetId, races],
  );
  const selectedRace = useMemo(
    () => races.find((race) => race.id === selectedRaceId) ?? null,
    [races, selectedRaceId],
  );
  const focusedRace = selectedRace ?? hoveredRace ?? currentRace;
  const focusedCircuit = useMemo(
    () => getCircuitForRace(focusedRace, races),
    [focusedRace, races],
  );
  const calendarEntries = useMemo(
    () => getSeasonCalendarEntries2026(races),
    [races],
  );
  const focusedCalendarEntry = useMemo(
    () =>
      calendarEntries.find(
        (entry) =>
          entry.eventId ===
          (focusedRace.eventId ?? `${focusedRace.id}-gp-2026`),
      ) ?? null,
    [calendarEntries, focusedRace.eventId, focusedRace.id],
  );
  const nextSession = useMemo(
    () =>
      focusedCalendarEntry ? getNextSession(focusedCalendarEntry, now) : null,
    [focusedCalendarEntry, now],
  );
  const info = raceCopy(focusedRace);
  const zone =
    getLocalCalendarEntry(focusedRace)?.timeZone ?? focusedCircuit?.timeZone;
  const focusedEventId = focusedRace.eventId ?? `${focusedRace.id}-gp-2026`;
  const eventIsFavorite = favorites.eventIds.includes(focusedEventId);
  const circuitIsFavorite = focusedCircuit
    ? favorites.circuitIds.includes(focusedCircuit.id)
    : false;
  const toggleEventFavorite = useCallback(() => {
    setFavorites((current) => {
      const next = toggleFavoriteEvent(current, focusedEventId);
      writeAtlasFavorites(getAtlasStorage(), next);
      return next;
    });
  }, [focusedEventId]);

  const toggleCircuitFavorite = useCallback(() => {
    if (!focusedCircuit) return;
    setFavorites((current) => {
      const next = toggleFavoriteCircuit(current, focusedCircuit.id);
      writeAtlasFavorites(getAtlasStorage(), next);
      return next;
    });
  }, [focusedCircuit]);
  const showEuropeSummary =
    viewMode === "europe-focus" && !selectedRace && !hoveredRace;
  const scrollStage: AtlasScrollStage =
    scrollProgress > 0.72 ? "season-data-reserved" : "global-core";

  const handleHoverTarget = useCallback((targetId: string | null) => {
    setHoveredTargetId(targetId);
  }, []);

  const handleSelectTarget = useCallback(
    (targetId: string) => {
      setHoveredTargetId(null);
      setNavigationVersion((version) => version + 1);
      if (targetId === EUROPE_ENTRY_ID) {
        setSelectedRaceId(
          currentRace.region === "EUROPE" ? currentRace.id : null,
        );
        setViewMode("europe-focus");
        return;
      }
      setSelectedRaceId(targetId);
      setViewMode("station-focus");
    },
    [currentRace.id, currentRace.region],
  );

  const handleBackToGlobe = useCallback(() => {
    setHoveredTargetId(null);
    setSelectedRaceId(null);
    setViewMode("global");
    setNavigationVersion((version) => version + 1);
  }, []);

  const handleReturnToCurrentRace = useCallback(() => {
    setHoveredTargetId(null);
    setSelectedRaceId(null);
    setViewMode("global");
    setNavigationVersion((version) => version + 1);
    setAutoFocusVersion((version) => version + 1);
  }, []);

  const handleSceneReady = useCallback(() => {
    if (initialFocusRequestedRef.current) return;
    initialFocusRequestedRef.current = true;
    setAutoFocusVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    if (viewMode === "europe-focus" && currentRace.region === "EUROPE") {
      setSelectedRaceId(currentRace.id);
    }
  }, [currentRace.id, currentRace.region, viewMode]);

  useEffect(() => {
    const station = searchParams.get("station");
    if (!station) return;
    const target = races.find(
      (race) => race.id === station || race.eventId === station,
    );
    if (!target || selectedRaceId === target.id) return;

    setHoveredTargetId(null);
    setSelectedRaceId(target.id);
    setViewMode("station-focus");
    setNavigationVersion((version) => version + 1);
  }, [races, searchParams, selectedRaceId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && viewMode !== "global") {
        event.preventDefault();
        handleBackToGlobe();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleBackToGlobe, viewMode]);

  useEffect(() => {
    const syncScroll = () => {
      const root = rootRef.current;
      if (!root) return;
      const bounds = root.getBoundingClientRect();
      const range = Math.max(1, root.offsetHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -bounds.top / range));
      setScrollProgress(progress);
    };

    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });
    window.addEventListener("resize", syncScroll);
    return () => {
      window.removeEventListener("scroll", syncScroll);
      window.removeEventListener("resize", syncScroll);
    };
  }, []);

  const rootStyle = {
    "--atlas-scroll-progress": scrollProgress.toFixed(3),
    "--atlas-vignette-strength": renderSettings.vignetteStrength.toFixed(2),
    "--atlas-grid-opacity": renderSettings.gridOverlay ? "1" : "0",
  } as CSSProperties;

  return (
    <main
      ref={rootRef}
      className={styles.root}
      style={rootStyle}
      data-atlas-scroll-stage={scrollStage}
      data-atlas-node-count={races.length}
      data-atlas-calendar-entry-count={calendarEntries.length}
      data-atlas-mode={viewMode}
      data-atlas-hover-target={hoveredTargetId ?? ""}
      data-atlas-selected-station={selectedRaceId ?? ""}
      data-atlas-active-race={currentRace.id}
      data-atlas-selection-phase={automaticSelection.phase}
    >
      <section
        className={styles.stage}
        aria-label="2026 Formula 1 season atlas"
      >
        <SiteHeader />
        <div
          className={`${styles.canvasLayer} ${styles.labels}`}
          data-focused={Boolean(selectedRace || hoveredTargetId)}
        >
          {webglState === "ready" ? (
            <AtlasGlobe
              races={races}
              hoveredTargetId={hoveredTargetId}
              hoveredRace={hoveredRace}
              selectedRace={selectedRace}
              currentRace={currentRace}
              autoFocusRace={currentRace}
              autoFocusVersion={autoFocusVersion}
              viewMode={viewMode}
              navigationVersion={navigationVersion}
              reducedMotion={reducedMotion}
              compact={compact}
              active={documentVisible}
              fitGlobe
              renderSettings={renderSettings}
              onHoverTarget={handleHoverTarget}
              onSelectTarget={handleSelectTarget}
              onSceneReady={handleSceneReady}
            />
          ) : (
            <div className={styles.loadingState}>
              <p>
                {webglState === "blocked"
                  ? "WEBGL IS REQUIRED FOR THE LIVE GLOBE"
                  : "载入地球影像…"}
              </p>
            </div>
          )}
        </div>

        <div className={styles.vignette} aria-hidden="true" />
        <div className={styles.grain} aria-hidden="true" />

        {debugEnabled ? (
          <AtlasDebugPanel
            settings={renderSettings}
            onChange={setRenderSettings}
            solarState={solarState}
          />
        ) : null}

        <div className={styles.tools}>
          <h1>
            Atlas <span>赛事地图</span>
          </h1>
          {viewMode !== "global" && (
            <button
              onClick={handleBackToGlobe}
              data-atlas-action="back-to-globe"
            >
              <Icon name="globe" size={16} />
              全球
            </button>
          )}
          <button
            onClick={handleReturnToCurrentRace}
            data-atlas-action="return-to-current-race"
          >
            <Icon name="reset" size={16} />
            定位当前站
          </button>
        </div>
        <aside
          className={styles.profile}
          aria-live="polite"
          data-atlas-focus-panel={focusExpanded ? "expanded" : "collapsed"}
        >
          {showEuropeSummary ? (
            <section>
              <h2>欧洲赛区</h2>
              <p>第 06 至 14 站 · 9 条赛道</p>
              <p>新增马德里街道赛道。选择地图上的节点可查看赛站。</p>
            </section>
          ) : (
            <>
              <div className={styles.kicker}>
                <RaceFlag country={focusedRace.country} /> ROUND {info.round}
                <span>
                  {statusLabel(
                    automaticSelection.phase,
                    Boolean(selectedRace),
                    focusedRace.id === currentRace.id,
                  )}
                </span>
                <button
                  aria-label={focusExpanded ? "收起赛站资料" : "展开赛站资料"}
                  aria-expanded={focusExpanded}
                  onClick={() => setFocusExpanded((v) => !v)}
                >
                  <Icon name={focusExpanded ? "down" : "up"} />
                </button>
              </div>
              <div className={styles.title}>
                <h2>{info.name}</h2>
                <CircuitOutline
                  className={styles.trace}
                  outline={focusedCircuit?.outline}
                  title={info.circuit}
                />
              </div>
              <p>
                {info.circuit} · {info.dates}
              </p>
              <div className={styles.favorites} aria-label="Atlas favorites">
                <button
                  aria-pressed={eventIsFavorite}
                  onClick={toggleEventFavorite}
                >
                  <Icon name="star" size={17} />
                  {eventIsFavorite ? "已收藏赛事" : "收藏赛事"}
                </button>
                <button
                  aria-pressed={circuitIsFavorite}
                  onClick={toggleCircuitFavorite}
                  disabled={!focusedCircuit}
                >
                  <Icon name="star" size={17} />
                  {circuitIsFavorite ? "已收藏赛道" : "收藏赛道"}
                </button>
              </div>
              {focusExpanded && (
                <dl>
                  <div>
                    <dt>所在地</dt>
                    <dd>
                      {info.country} · {info.location}
                    </dd>
                  </div>
                  <div>
                    <dt>坐标</dt>
                    <dd>
                      {Math.abs(focusedRace.latitude).toFixed(3)}°
                      {focusedRace.latitude >= 0 ? "N" : "S"}　
                      {Math.abs(focusedRace.longitude).toFixed(3)}°
                      {focusedRace.longitude >= 0 ? "E" : "W"}
                    </dd>
                  </div>
                  <div>
                    <dt>赛道</dt>
                    <dd>
                      {focusedCircuit?.lengthKm?.toFixed(3) ?? "—"} km ·{" "}
                      {focusedCircuit?.laps ?? "—"} 圈
                    </dd>
                  </div>
                  <div>
                    <dt>赛制</dt>
                    <dd>{focusedRace.isSprint ? "冲刺周末" : "常规周末"}</dd>
                  </div>
                  <div>
                    <dt>时区</dt>
                    <dd>{zone ?? "待确认"}</dd>
                  </div>
                  <div>
                    <dt>下一节</dt>
                    <dd>
                      {nextSession
                        ? nextSession.name +
                          " · " +
                          formatLocalDateTime(
                            nextSession.startTime,
                            zone,
                            "zh-CN",
                          )
                        : focusedRace.status === "completed"
                          ? "比赛周已结束"
                          : "暂无确认时间"}
                    </dd>
                  </div>
                </dl>
              )}
              <Link
                className={styles.enter}
                href={("/races/2026/" + focusedEventId) as Route}
              >
                赛事详情 <Icon name="arrow" size={17} />
              </Link>
            </>
          )}
        </aside>
        <p className={styles.srInstructions}>
          拖动旋转地球，滚轮缩放，轻触或点击赛站锁定焦点，Escape 返回全球视角。
        </p>
      </section>
      <section className={styles.reservedStage} aria-label="赛季数据">
        <Link href="/schedule">
          赛季赛历
          <Icon name="next" size={16} />
        </Link>
        <Link href="/results">
          比赛结果
          <Icon name="next" size={16} />
        </Link>
        <Link href="/standings">
          积分榜
          <Icon name="next" size={16} />
        </Link>
      </section>
    </main>
  );
}
