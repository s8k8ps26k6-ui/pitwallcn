"use client";

import {
  Component,
  useCallback,
  useMemo,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { getSeasonRaceSelection2026 } from "@/lib/atlas/season-2026";
import { getSeasonRaces } from "@/lib/atlas/race-detail";
import { ATLAS_RENDER_DEFAULTS } from "@/lib/atlas/render-settings";
import {
  EUROPE_ENTRY_ID,
  type AtlasViewMode,
} from "../atlas-v2/view";
import {
  useAtlasViewport,
  useRaceSheet,
} from "./use-race-sheet";
import { Icon } from "../icon";
import { SiteHeader } from "../site-header";
import { useGlobeRuntime } from "./use-globe-runtime";
import { RacePanel } from "./race-panel";
import { SeasonRail } from "./season-rail";
import atlas from "../atlas-v2/season-atlas.module.css";
import styles from "./home-globe.module.css";

const AtlasGlobe = dynamic(() => import("../atlas-v2/atlas-globe").then(m => m.AtlasGlobe), {ssr:false});

function saveView(id: string | null, view: AtlasViewMode) {
  const url = new URL(window.location.href);
  url.searchParams.delete("station");
  url.searchParams.delete("event");
  url.searchParams.delete("view");
  if (id) url.searchParams.set("station", id);
  if (id || view !== "global") url.searchParams.set("view", view);
  if (url.href !== location.href) history.pushState(null, "", url);
}

const homeLighting = {
  ...ATLAS_RENDER_DEFAULTS,
  saturation: 0.64,
  exposure: 0.94,
  cloudsOpacity: 0.88,
};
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
export function GlobeHomepage({
  viewport,
}: { viewport?: { width: number; height: number } } = {}) {
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.search);
      const station = params.get("station") ?? params.get("event");
      const target = getSeasonRaces().find(e => e.race.id === station || e.eventId === station);
      const view = params.get("view");
      setSelectedId(target?.race.id ?? null);
      setMode(view === "europe-focus" ? view : target && view !== "global" ? "station-focus" : "global");
      setNavigation(v => v + 1);
      setFocusVersion(v => v + 1);
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  const [ready, setReady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const path = usePathname();

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mode, setMode] = useState<AtlasViewMode>("global");
  const [navigation, setNavigation] = useState(0);
  const [focusVersion, setFocusVersion] = useState(1);

  const rootRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const { now, compact, reduced, visible, measure, webgl, contextLost } =
    useGlobeRuntime(rootRef);
  const sheet = useRaceSheet(compact, "spring");
  const { stop, settle, bodyRef } = sheet;
  useAtlasViewport(viewportRef);
  const expanded = stop === "expanded";
  // The panel, map and rail share the same event for each clock tick.
  const { events, races, automatic } = useMemo(() => {
    const clock = now ?? new Date(0);
    const events = getSeasonRaces(clock);
    return {
      events,
      races: events.map((event) => event.race),
      automatic: getSeasonRaceSelection2026(clock),
    };
  }, [now]);
  const entry =
    events.find(
      (event) => event.race.id === (selectedId ?? automatic.race.id),
    ) ?? events[0];
  const { race } = entry;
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
        setHoveredId(null);
        saveView(race.id, "europe-focus");
        setMode("europe-focus");
        setNavigation((v) => v + 1);
        return;
      }
      const overview =
        mode === "global" ||
        (mode === "station-focus" && race.region !== "EUROPE");
      const enterRegion =
        overview && races.find((item) => item.id === id)?.region === "EUROPE";
      setHoveredId(null);
      saveView(id, enterRegion ? "global" : "station-focus");
      setSelectedId(id);
      setMode(enterRegion ? "global" : "station-focus");
      if (enterRegion) setFocusVersion((v) => v + 1);
      setNavigation((v) => v + 1);
      setPanelOpen(true);
      bodyRef.current?.scrollTo(0, 0);
    },
    [bodyRef, mode, race.id, race.region, races],
  );
  const navigate = (nextMode: AtlasViewMode) => {
    setHoveredId(null);
    if (nextMode === "global") setFocusVersion((v) => v + 1);
    if (nextMode === "station-focus") setSelectedId(race.id);
    saveView(race.id, nextMode);
    setMode(nextMode);
    setNavigation((v) => v + 1);
  };
  const reset = () => {
    bodyRef.current?.scrollTo(0, 0);
    saveView(null, "global");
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
                currentRace={race}
                autoFocusRace={race}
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
          eventId={entry.eventId}
        />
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
          {webgl === "supported" && (
            <button className={styles.locate} onClick={() => navigate("station-focus")} aria-label="定位当前站">
              <Icon name="pin" size={16} /> 定位
            </button>
          )}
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
        <RacePanel
          sheet={sheet}
          compact={compact}
          panelOpen={panelOpen}
          events={events}
          entry={entry}
          now={now}
          phase={phase}
          onSelect={select}
        />
        {!compact && (
          <SeasonRail events={events} selected={entry} onSelect={select} />
        )}
      </main>
    </div>
  );
}
