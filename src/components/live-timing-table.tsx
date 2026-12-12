import Link from "next/link";
import { Icon } from "./icon";
import styles from "@/app/data-pages.module.css";
import view from "@/components/live-timing.module.css";
import type { LiveTimingSnapshot } from "@/lib/types";

export function LiveTimingTable({
  snapshot,
}: {
  snapshot: LiveTimingSnapshot;
}) {
  return (
    <section className={view.liveDeck} aria-labelledby="live-title">
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title} id="live-title">
            实时计时
          </h1>
          <p className={styles.lede}>赛道排名、时间差与最近一圈。</p>
        </div>
        <p className={styles.source}>数据源离线</p>
      </header>
      <section className={view.timingBoard} aria-label="计时数据">
        <div className={view.timingColumns} aria-hidden="true">
          <span>名次</span>
          <span>车手</span>
          <span>差距</span>
          <span>最近一圈</span>
        </div>
        <div className={view.timingBlank}>
          <h2>计时数据源未连接</h2>
          <p>{snapshot.message} 你可以查看已有的赛段记录。</p>
        </div>
      </section>
      <nav className={view.liveRoutes} aria-label="已记录赛段数据">
        {(
          [
            ["/results", "比赛结果", "正式排名与时间差"],
            ["/race-control", "赛会控制", "旗语、调查与官方通知"],
            ["/lap-analysis", "圈速分析", "最快圈、分段与轮胎使用情况"],
          ] as const
        ).map(([href, name, caption]) => (
          <Link key={href} className={view.liveRoute} href={href}>
            <span>
              <strong>{name}</strong>
              <small>{caption}</small>
            </span>
            <Icon name="arrow" />
          </Link>
        ))}
      </nav>
    </section>
  );
}
