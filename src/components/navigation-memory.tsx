"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type NavigationSnapshot = {
  href: string;
  scrollY: number;
  savedAt: number;
};

let pendingDestination: string | null = null;
const scrollKey = (href: string) => `gd:navigation-scroll:${href}`;

function currentHref() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function safeWrite(key: string, value: NavigationSnapshot) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing or a disabled storage policy should not break navigation.
  }
}

/** Track both normal links and router.push transitions such as race tabs. */
export function rememberNavigation(href: string) {
  const destination = new URL(href, window.location.href);
  if (destination.origin !== window.location.origin) return;
  const from = currentHref();
  const to = destination.pathname + destination.search;
  if (to === window.location.pathname + window.location.search) return;

  pendingDestination = to;
  safeWrite(scrollKey(from), {
    href: from,
    scrollY: window.scrollY,
    savedAt: Date.now(),
  });
}

/** A new visit to the same URL must not inherit another entry's back target. */
export function hasNavigationSource() {
  const current = window.location.pathname + window.location.search;
  const { history } = window;
  if (pendingDestination === current) {
    pendingDestination = null;
    history.replaceState({ ...history.state, lapmetryBack: current }, "");
  }
  return history.length > 1 && history.state?.lapmetryBack === current;
}

export function NavigationMemory() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const restoreHref = `${pathname}${searchParams.size ? `?${searchParams}` : ""}`;
    let frameOne = 0;
    let frameTwo = 0;

    try {
      const raw = window.sessionStorage.getItem(scrollKey(restoreHref));
      if (!raw) return;
      const snapshot = JSON.parse(raw) as NavigationSnapshot;
      window.sessionStorage.removeItem(scrollKey(restoreHref));
      frameOne = window.requestAnimationFrame(() => {
        frameTwo = window.requestAnimationFrame(() => {
          window.scrollTo({ top: snapshot.scrollY, behavior: "instant" });
        });
      });
    } catch {
      // Scroll restoration is a progressive enhancement.
    }

    return () => {
      window.cancelAnimationFrame(frameOne);
      window.cancelAnimationFrame(frameTwo);
    };
  }, [pathname, searchParams]);

  useEffect(() => {
    const captureNavigation = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (!target || target.target || target.hasAttribute("download")) return;

      rememberNavigation(target.href);
    };

    const restoreEntry = (event: PopStateEvent) => {
      pendingDestination = event.state?.lapmetryBack ?? null;
    };
    window.addEventListener("popstate", restoreEntry);
    window.addEventListener("click", captureNavigation, true);
    return () => {
      window.removeEventListener("popstate", restoreEntry);
      window.removeEventListener("click", captureNavigation, true);
    };
  }, []);

  return null;
}
