"use client";

import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { hasNavigationSource } from "./navigation-memory";

type BackNavigationProps = {
  fallbackHref: Route;
  fallbackLabel: string;
  className?: string;
};

/** A semantic back control: history first, contextual fallback only for deep links. */
export function BackNavigation({
  fallbackHref,
  fallbackLabel,
  className,
}: BackNavigationProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = `${pathname}${searchParams.size ? `?${searchParams}` : ""}`;
  const [hasSource, setHasSource] = useState(false);

  useEffect(() => {
    setHasSource(hasNavigationSource());
  }, [current]);

  const handleBack = () => {
    // Next can replace history.state again after restoring a streamed route.
    // Use the same entry decision as the label.
    if (hasSource) {
      router.back();
      return;
    }
    router.replace(fallbackHref);
  };

  return (
    <button
      data-back-navigation
      type="button"
      className={className}
      onClick={handleBack}
    >
      <span aria-hidden="true">←</span> {hasSource ? "返回上页" : fallbackLabel}
    </button>
  );
}
