"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HomeBrandLink } from "./home-brand-link";
import { raceDataHref } from "@/lib/race-data";
import { Icon } from "./icon";
import s from "./site-header.module.css";

const primary = [
  ["/results", "比赛结果"],
  ["/standings", "积分榜"],
  ["/drivers", "车手"],
  ["/news", "F1 资讯"],
] as const;

type Props = {
  label?: string;
  disabled?: boolean;
  eventId?: string;
  query?: Pick<URLSearchParams, "get" | "getAll">;
};

export function SiteHeader({
  label = "主导航",
  disabled,
  eventId,
  query,
}: Props) {
  const pathname = usePathname();
  const path = pathname.startsWith("/home-next") ? "/" : pathname;
  const scope =
    eventId ??
    path.match(/^\/races\/2026\/([a-z-]+-gp-2026)/)?.[1] ??
    query?.get("event") ??
    undefined;
  const preview = path.startsWith("/races/2027/") ||
    query?.get("season") === "2027" || scope?.endsWith("-gp-2027");
  const sessions = query?.getAll("session");
  function linkTo(pathname: string) {
    if (preview && pathname === "/schedule")
      return { pathname, query: { season: "2027" } };
    if (preview && pathname === "/results") return "/results" as const;
    if (pathname === "/results")
      return raceDataHref(scope, "results", sessions);
    return pathname === "/schedule" && scope
      ? { pathname, query: { event: scope } }
      : { pathname };
  }
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const active = (href: string) =>
    path === href || (href !== "/" && path.startsWith(href + "/"))
      ? "page"
      : undefined;

  useEffect(() => {
    setOpen(false);
  }, [path, disabled]);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  return (
    <header ref={header} className={s.header} data-site-header inert={disabled}>
      <nav aria-label={label} className={s.inner}>
        <HomeBrandLink ariaLabel="LAPMETRY 首页" className={s.brand}>
          <span translate="no">LAPMETRY</span>
        </HomeBrandLink>
        <div className={s.primary}>
          <Link href={linkTo("/schedule")} aria-current={active("/schedule")}>
            赛历
          </Link>
          {primary.map(([href, name]) => (
            <Link
              key={href}
              prefetch={false}
              href={linkTo(href)}
              aria-current={active(href)}
            >
              {preview && href === "/results" ? "2026 成绩" : name}
            </Link>
          ))}
        </div>
        <div className={s.tools}>
          {path === "/" && (
            <Link href="/schedule?season=2027" prefetch={false}>2027 预览</Link>
          )}
          <Link
            className={s.shortcut}
            href={
              path === "/schedule"
                ? { pathname: "/", query: { station: preview ? undefined : scope } }
                : linkTo("/schedule")
            }
          >
            {path === "/schedule" ? "赛事地球" : "赛历"}
          </Link>
          <button
            ref={trigger}
            type="button"
            aria-label={open ? "关闭导航" : "打开导航"}
            aria-expanded={open}
            aria-controls={open ? "site-menu" : undefined}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? "close" : "menu"} size={22} />
          </button>
        </div>
      </nav>
      {open && (
        <nav
          className={s.menu}
          id="site-menu"
          aria-label="移动端主导航"
          data-sheet-scroll
        >
          {primary.map(([href, name]) => (
            <Link
              key={href}
              onClick={() => setOpen(false)}
              prefetch={false}
              href={linkTo(href)}
              aria-current={active(href)}
            >
              {preview && href === "/results" ? "2026 成绩" : name}
              <Icon name="next" size={15} />
            </Link>
          ))}
          <Link
            className={s.archive}
            href="/project"
            onClick={() => setOpen(false)}
          >
            项目记录
          </Link>
        </nav>
      )}
    </header>
  );
}
