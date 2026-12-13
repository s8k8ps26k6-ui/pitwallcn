import styles from "@/app/data-pages.module.css";
import { getLapAnalysisBySession } from "@/lib/lap-analysis-service";
import { DataUnavailable } from "./data-feedback";

export async function LapMatrix({ sessionKey }: { sessionKey: number }) {
  const result = await getLapAnalysisBySession(sessionKey);
  if (!result.rows.length)
    return (
      <DataUnavailable
        failed={result.source === "openf1-error"}
        label="圈速记录"
      />
    );

  return (
    <section className={styles.workbench} aria-label="圈速遥测工作台">
      <div>
        <div className={styles.sheetHead}>
          <h2 className={styles.sheetTitle}>最快圈对比</h2>
          <p className={styles.sheetNote}>
            {result.rows.length} 位车手 · 按记录圈速排序
          </p>
        </div>
        <div className={styles.leaderboard}>
          {result.rows.map((row) => (
            <article className={styles.leaderRow} key={row.driver}>
              <span className={styles.position}>{row.position}</span>
              <strong>{row.driver}</strong>
              <div className={styles.leaderMetrics}>
                <span>{row.bestLap}</span>
                <span>{row.gap}</span>
                <span>{row.stint}</span>
              </div>
            </article>
          ))}
        </div>
      </div>

      <section className={styles.sheet} aria-labelledby="lap-matrix-title">
        <div className={styles.sheetHead}>
          <h2 className={styles.sheetTitle} id="lap-matrix-title">
            圈速矩阵
          </h2>
          <p className={styles.sheetNote}>
            最快圈、最近圈、最近圈的三个分段、圈数和轮胎使用情况在同一矩阵内比较。
          </p>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>圈速排名</th>
                <th>车手</th>
                <th>最快圈</th>
                <th>最近圈</th>
                <th>圈数</th>
                <th>距最快圈</th>
                <th>S1</th>
                <th>S2</th>
                <th>S3</th>
                <th>轮胎</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.driver}>
                  <td className={styles.position}>{row.position}</td>
                  <td className={styles.mono}>{row.driver}</td>
                  <td className={styles.accentValue}>{row.bestLap}</td>
                  <td className={styles.mono}>{row.latestLap}</td>
                  <td className={styles.mono}>{row.laps}</td>
                  <td className={styles.mono}>{row.gap}</td>
                  <td className={styles.mono}>{row.s1}</td>
                  <td className={styles.mono}>{row.s2}</td>
                  <td className={styles.mono}>{row.s3}</td>
                  <td className={styles.mono}>{row.stint}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
