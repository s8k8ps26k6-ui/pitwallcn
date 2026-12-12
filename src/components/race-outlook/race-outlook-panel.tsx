import type { RaceOutlookReport } from "@/lib/race-outlook-types";
import styles from "./race-outlook-panel.module.css";

export function RaceOutlookPanel({
  report,
}: {
  report: RaceOutlookReport | null;
}) {
  if (!report) {
    return (
      <article className={styles.empty}>
        <span>赛前推演</span>
        <strong>暂不可用</strong>
        <p>需要核验练习赛或排位赛数据后才能生成报告。</p>
      </article>
    );
  }

  return (
    <article className={styles.panel}>
      <header>
        <span>赛前推演</span>
        <small>{report.simulation ? "模拟验证" : "共享缓存报告"}</small>
      </header>
      <strong>{report.summary}</strong>
      <dl>
        <div>
          <dt>单圈速度</dt>
          <dd>{report.oneLapPace}</dd>
        </div>
        <div>
          <dt>长距离</dt>
          <dd>{report.longRunPace}</dd>
        </div>
        <div>
          <dt>策略风险</dt>
          <dd>{report.tyreRisk}</dd>
        </div>
        <div>
          <dt>变量</dt>
          <dd>{report.weatherOrSafetyCar}</dd>
        </div>
      </dl>
      <footer>
        数据完整度：{report.dataCompleteness === "sufficient" ? "充足" : "部分"}{" "}
        · 置信等级：{report.confidence}
      </footer>
    </article>
  );
}
