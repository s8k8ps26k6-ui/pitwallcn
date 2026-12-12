"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { HomeBrandLink } from "./home-brand-link";
import { Icon } from "./icon";
import s from "./site-header.module.css";

const home = ["/", "首页"] as const;
const calendar = ["/schedule", "赛历"] as const;
const weekend = ["/race-weekend", "单站复盘"] as const;
const results = ["/results", "比赛结果"] as const;
const standings = ["/standings", "积分榜"] as const;
const drivers = ["/drivers", "车手"] as const;

const primary = [home, calendar, weekend, results, standings, drivers];
const groups = [
  ["赛季", [home, calendar, ["/atlas-v2", "Atlas 地图"], standings, drivers]],
  [
    "比赛",
    [
      ["/live", "实时计时"],
      results,
      weekend,
      ["/race-control", "赛会控制"],
      ["/lap-analysis", "圈速分析"],
      ["/weather", "赛道天气"],
    ],
  ],
  [
    "更多",
    [
      ["/news", "赛事资讯"],
      ["/project", "项目记录"],
    ],
  ],
] as const;

type Props = {
  label?: string;
  disabled?: boolean;
  children?: ReactNode;
};

export function SiteHeader({ label = "主导航", disabled, children }: Props) {
  const pathname = usePathname();
  const path = pathname.startsWith("/home-next") ? "/" : pathname;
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
          {primary.map(([href, name]) => (
            <Link key={href} href={href} aria-current={active(href)}>
              {name}
            </Link>
          ))}
        </div>
        <div className={s.tools}>
          <Link className={s.live} href="/live" aria-current={active("/live")}>
            <Icon name="live" size={18} />
            实时计时
          </Link>
          <Link
            className={s.shortcut}
            href={path === "/schedule" ? "/" : "/schedule"}
          >
            {path === "/schedule" ? "赛事地球" : "赛历"}
          </Link>
          <button
            ref={trigger}
            type="button"
            aria-label={children ? "站点索引" : open ? "关闭导航" : "打开导航"}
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
          {children && (
            <div
              className={s.select}
              onChange={() => {
                setOpen(false);
                trigger.current?.focus({ preventScroll: true });
              }}
            >
              {children}
            </div>
          )}
          {groups.map(([heading, items]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <div>
                {items.map(([href, name]) => (
                  <Link
                    key={href}
                    onClick={() => setOpen(false)}
                    href={href}
                    aria-current={active(href)}
                  >
                    {name}
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </nav>
      )}
    </header>
  );
}
