import styles from "@/app/data-pages.module.css";
import { getResultsBySession } from "@/lib/results-service";
import { DataUnavailable } from "./data-feedback";

function statusClass(status: string) {
  if (status === "完赛") return styles.status;
  if (status === "退赛") return `${styles.status} ${styles.statusWarn}`;
  return `${styles.status} ${styles.statusDanger}`;
}

export async function Classification({ sessionKey }: { sessionKey: number }) {
  const result = await getResultsBySession(sessionKey);
  if (!result.rows.length)
    return (
      <DataUnavailable failed={result.source === "openf1-error"} label="成绩" />
    );

  return (
    <section className={styles.sheet} aria-labelledby="classification-title">
      <div className={styles.sheetHead}>
        <h2 className={styles.sheetTitle} id="classification-title">
          正式分类
        </h2>
        <p className={styles.sheetNote}>
          {result.rows.length} 位车手 · 用时或与首位差距
        </p>
      </div>
      <div className={styles.mobileRows}>
        {result.rows.map((row) => (
          <article
            data-rank={row.position.replace("P", "")}
            className={styles.mobileRow}
            key={`${row.position}-${row.driver}`}
          >
            <span className={styles.position}>{row.position}</span>
            <div>
              <strong>{row.driver}</strong>
              <p>
                {row.team} · {row.completedLaps} 圈
              </p>
            </div>
            <div>
              <strong className={styles.accentValue}>{row.timeOrGap}</strong>
              <span className={statusClass(row.status)}>{row.status}</span>
            </div>
          </article>
        ))}
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>名次</th>
              <th>车手</th>
              <th>车队</th>
              <th>时间 / 差距</th>
              <th>完成圈数</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr
                data-rank={row.position.replace("P", "")}
                key={`${row.position}-${row.driver}`}
              >
                <td className={styles.position}>{row.position}</td>
                <td className={styles.mono}>{row.driver}</td>
                <td>{row.team}</td>
                <td className={styles.accentValue}>{row.timeOrGap}</td>
                <td className={styles.mono}>{row.completedLaps}</td>
                <td>
                  <span className={statusClass(row.status)}>{row.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
