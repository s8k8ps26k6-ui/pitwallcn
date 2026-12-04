'use client';

import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { AtlasGlobe, EUROPE_ENTRY_ID, type AtlasViewMode } from '../atlas-v2/atlas-globe';
import { getSeason2026, getSeasonRaceSelection2026 } from '@/lib/atlas/season-2026';
import { getLocalCalendarEntry, getSeasonCalendarEntries2026 } from '@/lib/atlas/events-2026';
import { getCircuitForRace } from '@/lib/atlas/circuit-registry';
import { ATLAS_RENDER_DEFAULTS } from '@/lib/atlas/render-settings';
import { getSessionLabel } from '@/lib/atlas/race-detail';
import { sessionScheduleState } from '@/lib/atlas/prototype-state';
import styles from './home-globe.module.css';
import './tokens.css';
import { getHomepageSessionSummary } from '@/lib/atlas/homepage-state';
import type { Route } from 'next';
import { useAtlasViewport, useRaceSheet } from '../atlas-prototype/use-race-sheet';

class GlobeBoundary extends Component<{children: ReactNode; fallback: ReactNode}, {failed: boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
const formatTime = (iso: string, zone: string) => new Intl.DateTimeFormat('zh-CN', {month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false, timeZone:zone}).format(new Date(iso));

export function GlobeHomepage({viewport}: {viewport?: {width:number; height:number}} = {}) {
  const [now, setNow] = useState<Date | null>(null);
  const [compact, setCompact] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [measure, setMeasure] = useState(false);
  const [webgl, setWebgl] = useState<'checking' | 'supported' | 'blocked'>('checking');
  const [contextLost, setContextLost] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [beijingTime, setBeijingTime] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mode, setMode] = useState<AtlasViewMode>('global');
  const [navigation, setNavigation] = useState(0);
  const [focusVersion, setFocusVersion] = useState(1);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const { sheetRef, zoneRef, bodyRef, peekRef, stop, settle, toggle } = useRaceSheet(compact, 'spring');
  useAtlasViewport(viewportRef);
  useEffect(() => {
    if (stop !== 'expanded') return;
    setMenuOpen(false);
    if (compact && !sheetRef.current?.contains(document.activeElement)) zoneRef.current?.querySelector('button')?.focus({preventScroll:true});
  }, [stop, compact, sheetRef, zoneRef]);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const sync = () => { setCompact((rootRef.current?.getBoundingClientRect().width ?? window.innerWidth) <= 800); setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
    const visibility = () => { setVisible(document.visibilityState === 'visible'); refresh(); };
    setMeasure(new URLSearchParams(window.location.search).get('measure') === '1');
    const probe = document.createElement('canvas');
    let supported = false;
    try {
      const context = probe.getContext('webgl2');
      supported = Boolean(context);
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { supported = false; }
    setWebgl(supported ? 'supported' : 'blocked');
    refresh(); sync(); visibility();
    const resizeObserver = new ResizeObserver(sync);
    if (rootRef.current) resizeObserver.observe(rootRef.current);
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('resize', sync); document.addEventListener('visibilitychange', visibility); window.addEventListener('focus', refresh);
    return () => { resizeObserver.disconnect(); clearInterval(timer); window.removeEventListener('resize', sync); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('focus', refresh); };
  }, []);
  // Opt-in real browser measurements. These are DOM/navigation timings, never GPU FPS.
  useEffect(() => {
    const root = rootRef.current;
    if (!now || !measure || !root || root.dataset.homeShellMetrics) return;
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    root.dataset.homeShellMetrics = JSON.stringify({
      shellCommitObservedMs: performance.now(),
      responseEndMs: navigation?.responseEnd ?? null,
      domInteractiveMs: navigation?.domInteractive ?? null,
      viewportWidth: root.clientWidth, viewportHeight: root.clientHeight,
      deviceDpr: window.devicePixelRatio,
      serverMode: process.env.NODE_ENV,
    });
    const frame = requestAnimationFrame(() => { root.dataset.homeShellNextRafMs = String(performance.now()); });
    return () => cancelAnimationFrame(frame);
  }, [now, measure]);
  // Only the mounted scene receives context listeners; the preflight context is released.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let canvas: HTMLCanvasElement | null = null;
    const lost = (event: Event) => { event.preventDefault(); setContextLost(true); };
    const restored = () => setContextLost(false);
    const attach = () => {
      const next = root.querySelector('canvas');
      if (!next || next === canvas) return;
      canvas?.removeEventListener('webglcontextlost', lost); canvas?.removeEventListener('webglcontextrestored', restored);
      canvas = next; canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', restored);
    };
    const observer = new MutationObserver(attach); observer.observe(root, {childList:true, subtree:true}); attach();
    return () => { observer.disconnect(); canvas?.removeEventListener('webglcontextlost', lost); canvas?.removeEventListener('webglcontextrestored', restored); };
  }, []);
  const clock = now ?? new Date(0);
  const races = useMemo(() => getSeason2026(now ?? new Date(0)), [now]);
  const automatic = useMemo(() => getSeasonRaceSelection2026(now ?? new Date(0)), [now]);
  const race = races.find(r => r.id === selectedId) ?? automatic.race;
  const entry = getSeasonCalendarEntries2026(races).find(e => e.eventId === race.eventId)!;
  const circuit = getCircuitForRace(race, races);
  const local = getLocalCalendarEntry(race);
  const title = local?.raceName ?? race.name;
  const sessionSummary = getHomepageSessionSummary(entry.sessions, clock.getTime());
  const nextSession = sessionSummary.next?.session;
  const displayZone = beijingTime ? 'Asia/Shanghai' : circuit?.timeZone ?? 'UTC';
  const phase = selectedId ? race.status === 'completed' ? '历史赛事' : '赛站档案' : automatic.phase === 'current' ? '当前比赛周' : automatic.phase === 'next' ? '下一站' : '休赛期 · 最近一站';
  const dates = new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    .formatRange(new Date(race.startDate), new Date(race.endDate));
  const outline = circuit?.outline?.map(([x, y]) => `${x * 100},${(1 - y) * 100}`).join(' ');
  const onReady = useCallback(() => setReady(true), []);
  const select = useCallback((id: string) => {
    if (id === EUROPE_ENTRY_ID) { setMode('europe-focus'); setNavigation(v=>v+1); return; }
    setSelectedId(id); setMode('station-focus'); setNavigation(v=>v+1); setPanelOpen(true); setMenuOpen(false);
  }, []);
  const navigate = (nextMode: AtlasViewMode) => { setMode(nextMode); setNavigation(v=>v+1); };
  const reset = () => { setSelectedId(null); setMode('global'); setNavigation(v=>v+1); setFocusVersion(v=>v+1); };
  const openCurrent = () => { reset(); setPanelOpen(true); setMenuOpen(false); if (compact) settle('expanded'); };
  const fallback = <div className={styles.fallback}>
    <div className={styles.nightEarth} aria-hidden="true" />
    <span role="status">静态夜景 · 交互地球不可用</span>
  </div>;
  return <div ref={viewportRef} className={styles.viewport} style={viewport ? {width:viewport.width, height:viewport.height, right:'auto', bottom:'auto'} : undefined}><main ref={rootRef} className={`lapmetry-globe-home ${styles.root}`} data-sheet={stop} data-panel={panelOpen ? "open" : "closed"} data-selected-event={race.id} data-home-ready={now ? "true" : "false"} data-webgl={webgl} data-view={mode} aria-label="LAPMETRY 全球赛事首页原型">
    <div className={styles.globe} data-testid="globe-stage" inert={compact && stop==='expanded'} role="region" aria-label="交互式全球赛事地球" aria-describedby="home-globe-help">
      <span id="home-globe-help" className={styles.srOnly}>拖动旋转地球，双指或滚轮缩放。也可以通过导航菜单直接选择赛事。</span>
      {webgl === 'blocked' && fallback}
      {now && webgl === 'supported' && <GlobeBoundary fallback={fallback}><AtlasGlobe races={races} hoveredTargetId={hoveredId} hoveredRace={races.find(r=>r.id===hoveredId) ?? null} selectedRace={selectedId ? race : null} currentRace={automatic.race} autoFocusRace={automatic.race} autoFocusVersion={focusVersion} viewMode={mode} navigationVersion={navigation} reducedMotion={reduced} compact={compact} active={visible && !contextLost && !(compact && stop === 'expanded')} renderSettings={ATLAS_RENDER_DEFAULTS} onHoverTarget={setHoveredId} onSelectTarget={select} onSceneReady={onReady} diagnostics={measure} fitGlobe performanceMode /></GlobeBoundary>}
    </div>
    <header className={styles.header} inert={compact && stop==='expanded'}>
      <Link href="/home-next" className={styles.brand} aria-label="LAPMETRY 首页">
        <span>LAPMETRY</span>
      </Link>
      <h1>赛事地球仪 <span>F1 / 2026</span></h1>
      <nav className={styles.primaryNav} aria-label="首页主导航"><Link href="/schedule">赛历</Link><Link href="/live">Live</Link><Link href="/results">比赛结果</Link></nav>
      <button ref={menuButtonRef} className={styles.menuButton} aria-expanded={menuOpen} aria-controls="home-navigation" aria-label="站点索引" onClick={()=>setMenuOpen(v=>!v)}>站点索引 <span aria-hidden="true">{menuOpen ? '−' : '+'}</span></button>
    </header>
    {menuOpen && <nav id="home-navigation" className={styles.menu} data-sheet-scroll aria-label="全部功能" onKeyDown={event=>{if(event.key==='Escape'){setMenuOpen(false);menuButtonRef.current?.focus({preventScroll:true});}}}>
      <div className={styles.menuLinks}><Link href="/schedule">赛历</Link><Link href="/live">Live</Link><Link href="/results">比赛结果</Link><Link href="/race-control">赛会控制</Link><Link href="/lap-analysis">圈速分析</Link><Link href="/standings">积分榜</Link><Link href="/weather">天气</Link><Link href="/atlas-v2">Atlas</Link><Link href="/">旧版首页</Link></div>
      <label>直接选择赛事<select aria-label="导航选择赛事" value={race.id} onChange={event=>{select(event.target.value);menuButtonRef.current?.focus({preventScroll:true});}}>{races.map(r=><option key={r.id} value={r.id}>{String(r.round).padStart(2,'0')} · {getLocalCalendarEntry(r)?.raceName ?? r.name}</option>)}</select></label>
    </nav>}
    <div className={styles.controls} inert={compact && stop==='expanded'}>
      {webgl === 'supported' && <div className={styles.viewRail} role="group" aria-label="地球视角">
        <button aria-pressed={mode==='global'} onClick={()=>navigate('global')}>全球</button>
        <button aria-pressed={mode==='europe-focus'} onClick={()=>navigate('europe-focus')}>欧洲</button>
      </div>}
      {selectedId && <button className={styles.returnRace} onClick={openCurrent}>当前比赛周</button>}
    </div>
    <button className={styles.panelToggle} aria-controls="home-race-panel" aria-expanded={panelOpen} onClick={()=>setPanelOpen(v=>!v)}>{panelOpen?'收起赛事面板':'打开赛事面板'}</button>
    {((webgl !== 'blocked' && !ready) || contextLost) && <div className={styles.loading} role="status">{contextLost ? '图形上下文中断 · 等待恢复' : '正在准备地球影像'}</div>}
    <aside id="home-race-panel" ref={sheetRef} inert={!compact && !panelOpen} className={styles.sheet} data-testid="race-sheet" data-stop={stop} aria-label="比赛周控制面板">
      <div ref={zoneRef} className={styles.gestureZone} data-testid="sheet-gesture-zone">
        <span ref={peekRef} className={styles.peekMeasure} aria-hidden="true" />
        <div className={styles.edition}><span>{now ? phase : '读取赛历'}</span><span>ROUND {now ? String(race.round).padStart(2, '0') : '—'}</span></div>
        <div className={styles.raceTitle}>
          <h2>{now ? title : '赛事总览'}</h2>
          {now && outline && <svg viewBox="-5 -5 110 110" aria-hidden="true"><polyline points={outline}/></svg>}
        </div>
        <p className={styles.venue}>{now && <><span lang="en">{race.city}</span><span>{dates}</span></>}</p>
        {now && nextSession && <p className={styles.upNext}>下一节 · {nextSession.name}　{formatTime(nextSession.startTime, displayZone)}（{beijingTime ? '北京时间' : displayZone}）</p>}
        <button data-sheet-handle className={styles.expand}
          aria-expanded={stop === 'expanded'} aria-controls="home-race-week-content" onClick={toggle}
          onKeyDown={event => {
            if (event.key === 'ArrowUp') { event.preventDefault(); settle('expanded'); }
            if (event.key === 'ArrowDown' || event.key === 'Escape') { event.preventDefault(); settle('collapsed'); }
          }}>
          {stop === 'expanded' ? '返回地球' : '周末赛程'}<span className={styles.chevron} aria-hidden="true"/>
        </button>
      </div>
      <div ref={bodyRef} id="home-race-week-content" data-sheet-scroll className={styles.sheetBody} inert={compact && stop==='collapsed'}>
        <div className={styles.sectionHeading}>
          <h3>周末赛程</h3>
          {sessionSummary.confirmedCount === 0 && entry.sessions.length > 0 && <span className={styles.timeStatus}>开赛时间待公布</span>}
          {sessionSummary.confirmedCount > 0 && <button className={styles.timeZone} aria-label="使用北京时间" aria-pressed={beijingTime} onClick={()=>setBeijingTime(v=>!v)}>{beijingTime ? '北京时间' : displayZone === 'UTC' ? 'UTC' : '赛道当地'} ⇄</button>}
        </div>
        <ol className={styles.timeline}>{entry.sessions.map((session, index) => {
          const state = sessionScheduleState(session, clock.getTime());
          const next = nextSession === session;
          return <li key={session.name} data-next={next}>
            <strong>{session.name}</strong>
            {state === 'unconfirmed' ? <span>{sessionSummary.confirmedCount ? '待公布' : getSessionLabel(session, index, race.isSprint)}</span> : <time dateTime={session.startTime}>{formatTime(session.startTime, displayZone)}</time>}
          </li>;
        })}</ol>
        {!entry.sessions.length && <p className={styles.note}>本站赛程待公布。</p>}
        {sessionSummary.confirmedCount > 0 && <p className={styles.note}>所列为计划开赛时间。本站暂无实时比赛状态。</p>}
        <Link className={styles.raceLink} href={`/races/2026/${race.eventId}` as Route}>打开赛事详情 <span aria-hidden="true">↗</span></Link>
        <div className={styles.sectionHeading}><h3>赛道资料</h3></div>
        <p className={styles.circuitName}>{local?.circuitName ?? race.circuitName}</p>
        <dl className={styles.facts}>
          <div><dt>赛道长度</dt><dd>{circuit?.lengthKm ?? '—'} <small>km</small></dd></div>
          <div><dt>正赛圈数</dt><dd>{circuit?.laps ?? '—'} <small>圈</small></dd></div>
          <div><dt>周末赛制</dt><dd>{race.isSprint ? '冲刺' : '常规'}</dd></div>
        </dl>
        <nav className={styles.dataLinks} aria-label="赛事数据入口"><Link href="/live">Live</Link><Link href="/results">比赛结果</Link></nav>
        <p className={styles.source}>来源：2026 赛历与赛道资料库。本站天气、实时圈数及赛会消息尚未接入。</p>
      </div>
    </aside>
    <footer className={styles.footer}>Earth imagery · NASA</footer>
  </main></div>;
}
