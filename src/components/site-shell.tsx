"use client";

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { NavigationMemory } from "./navigation-memory";
import { SiteHeader } from "./site-header";
import view from "@/components/site-shell.module.css";

function PageHeader({ label }: { label: string }) {
  const query = useSearchParams();
  return <SiteHeader label={label} query={query} />;
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const home = path === "/";
  const scene =
    home || path.startsWith("/atlas-v2") || path.startsWith("/home-next");
  const editorial =
    path === "/news" || path === "/schedule" || path.startsWith("/races/");
  const label = path === "/schedule" ? "Season navigation" : "主导航";
  return (
    <div className={view.shell}>
      <Suspense fallback={null}>
        <NavigationMemory />
      </Suspense>
      {!scene && (
        <Suspense key={path} fallback={<SiteHeader label={label} />}>
          <PageHeader label={label} />
        </Suspense>
      )}
      <div
        className={scene || editorial ? undefined : view.frame}
        id="main-content"
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
