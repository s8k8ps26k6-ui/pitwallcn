import Link from "next/link";
import styles from "@/app/data-pages.module.css";
import view from "@/app/standings/standings.module.css";
import { getDriverStandings } from "@/lib/standings-service";

export const dynamic = "force-dynamic";

export default async function StandingsPage() {
  const standings = await getDriverStandings();
  const available = standings.source === "jolpica";

  return (
    <main className={styles.page}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>积分榜</h1>
          <p className={styles.lede}>当前赛季的车手与车队冠军排名。</p>
        </div>
        <p
          className={`${styles.source} ${available ? "" : styles.sourceDanger}`}
        >
          {standings.source === "jolpica"
            ? "Jolpica F1 · 本赛季"
            : "Jolpica F1 · 暂不可用"}
        </p>
      </header>

      {available ? (
        <section className={styles.workbench} aria-label="2026 F1 赛季积分榜">
          <section aria-labelledby="driver-ladder-title">
            <div className={styles.sheetHead}>
              <h2 className={styles.sheetTitle} id="driver-ladder-title">
                车手冠军榜
              </h2>
              <p className={styles.sheetNote}>积分相同时维持数据源返回顺序。</p>
            </div>
            <div className={view.ladder}>
              {standings.drivers.map((driver) => (
                <Link
                  className={view.ladderRow}
                  href={driver.href}
                  key={driver.code}
                >
                  <span className={styles.position}>P{driver.position}</span>
                  <div>
                    <strong>
                      {driver.code} · {driver.name}
                    </strong>
                    <p>
                      {driver.team} · {driver.wins} 胜
                    </p>
                  </div>
                  <strong className={view.ladderPoints}>{driver.points}</strong>
                </Link>
              ))}
            </div>
          </section>

          <section aria-labelledby="constructor-ladder-title">
            <div className={styles.sheetHead}>
              <h2 className={styles.sheetTitle} id="constructor-ladder-title">
                车队冠军榜
              </h2>
              <p className={styles.sheetNote}>
                车队积分来自同一 Jolpica 当前赛季快照。
              </p>
            </div>
            <div className={view.ladder}>
              {standings.constructors.map((team) => (
                <article className={view.ladderRow} key={team.team}>
                  <span className={styles.position}>P{team.position}</span>
                  <div>
                    <strong>{team.team}</strong>
                    <p>{team.drivers.join(" / ") || "车手映射待返回"}</p>
                  </div>
                  <strong className={view.ladderPoints}>{team.points}</strong>
                </article>
              ))}
            </div>
          </section>
        </section>
      ) : (
        <section className={styles.empty}>
          <h2 className={styles.emptyTitle}>当前赛季积分源暂不可用</h2>
          <p>暂时无法获取 Jolpica F1 的车手与车队积分，请稍后再试。</p>
          <Link className={styles.back} href="/drivers">
            查看车手名录
          </Link>
        </section>
      )}
    </main>
  );
}
