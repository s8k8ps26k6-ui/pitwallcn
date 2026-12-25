import { DriverIndex } from "@/components/driver-index";
import styles from "@/app/data-pages.module.css";
import { getDriverStandings } from "@/lib/standings-service";

export const dynamic = "force-dynamic";

export default async function DriversPage() {
  const standings = await getDriverStandings("drivers");

  return (
    <main className={styles.page}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>车手名录</h1>
          <p className={styles.lede}>
            按车队浏览当前赛季车手，并进入其赛季资料。
          </p>
        </div>
        <p
          className={`${styles.source} ${standings.source === "jolpica" ? "" : styles.sourceDanger}`}
        >
          {standings.source === "jolpica"
            ? "Jolpica F1 · 本赛季"
            : "Jolpica F1 · 暂不可用"}
        </p>
      </header>

      {standings.drivers.length ? (
        <DriverIndex drivers={standings.drivers} />
      ) : (
        <section className={styles.empty}>
          <h2 className={styles.emptyTitle}>车手名录数据暂不可用</h2>
          <p>暂时无法获取 Jolpica F1 的车队与车手资料，请稍后再试。</p>
        </section>
      )}
    </main>
  );
}
