import { useEffect, useState, type RefObject } from "react";

/** Match the sheet's container breakpoint, including the fixed-size QA viewport. */
export function useGlobeRuntime(rootRef: RefObject<HTMLElement | null>) {
  const [now, setNow] = useState<Date | null>(null);
  const [compact, setCompact] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const [measure, setMeasure] = useState(false);
  const [webgl, setWebgl] = useState<"checking" | "supported" | "blocked">(
    "checking",
  );
  const [contextLost, setContextLost] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const refresh = () => {
      if (!document.hidden) setNow(new Date());
    };
    const sync = () => {
      const bounds = rootRef.current?.getBoundingClientRect();
      const width = bounds?.width ?? window.innerWidth;
      const height = bounds?.height ?? window.innerHeight;
      // Short landscape uses a static side panel, never the portrait spring.
      setCompact(width <= 800 && (width < 520 || height > 480));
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
  }, [rootRef]);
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
  }, [now, measure, rootRef]);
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
  }, [rootRef]);

  return { now, compact, reduced, visible, measure, webgl, contextLost };
}
