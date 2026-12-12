import { DataSessionSelector } from "@/components/data-session-selector";
import styles from "@/app/data-pages.module.css";
import view from "@/app/race-control/log.module.css";
import { sourceLabel } from "@/lib/f1-labels";
import { resolveSession } from "@/lib/session-selection";
import {
  getRaceControlFeed,
  getRaceControlFeedBySession,
  getRaceControlSelectionData,
} from "@/lib/race-control-service";
import type { RaceControlMessage } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RaceControlSearchParams = { session?: string };

const categoryName: Record<RaceControlMessage["category"], string> = {
  FLAG: "旗语",
  SAFETY_CAR: "安全车",
  INCIDENT: "事件",
  NOTICE: "通知",
};

export default async function RaceControlPage({
  searchParams,
}: {
  searchParams: Promise<RaceControlSearchParams>;
}) {
  const resolved = await searchParams;
  const selection = await getRaceControlSelectionData();
  const context = resolveSession(selection, resolved.session);
  const { selectedSessionKey } = context;
  const feed = selectedSessionKey
    ? await getRaceControlFeedBySession(selectedSessionKey)
    : await getRaceControlFeed();

  return (
    <main className={styles.page}>
      <header className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>赛会控制</h1>
          <p className={styles.lede}>
            按发生顺序读取旗语、安全车、调查与官方通知。
          </p>
        </div>
        <p className={styles.source}>{sourceLabel(feed.source)}</p>
      </header>

      <DataSessionSelector
        action="/race-control"
        anchor="race-control-session-selector"
        context={context}
        submitLabel="切换赛段"
      />

      {feed.data.length ? (
        <section className={styles.sheet} aria-labelledby="event-log-title">
          <div className={styles.sheetHead}>
            <h2 className={styles.sheetTitle} id="event-log-title">
              赛会消息
            </h2>
            <p className={styles.sheetNote}>
              最新消息在上方。内容为 OpenF1 所记录的 Race Control 事件。
            </p>
          </div>
          <ol className={view.timeline}>
            {feed.data.map((message, index) => (
              <li className={view.message} key={message.id}>
                <div className={view.messageTime}>
                  <span>{message.timestamp}</span>
                  <br />
                  <span>
                    #{String(feed.data.length - index).padStart(2, "0")}
                  </span>
                </div>
                <article className={view.messageBody}>
                  <div className={view.messageMeta}>
                    <span className={view.messageCategory}>
                      {categoryName[message.category]}
                    </span>
                    {message.flag ? <span>旗语 {message.flag}</span> : null}
                    {typeof message.lapNumber === "number" ? (
                      <span>第 {message.lapNumber} 圈</span>
                    ) : null}
                    {message.scope ? <span>{message.scope}</span> : null}
                  </div>
                  <p className={view.messageText}>{message.message}</p>
                </article>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <section className={styles.empty}>
          <h2 className={styles.emptyTitle}>该赛段暂无赛会控制消息</h2>
          <p>OpenF1 尚未返回控制事件，可尝试切换赛段。</p>
        </section>
      )}
    </main>
  );
}
