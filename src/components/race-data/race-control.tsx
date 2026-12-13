import styles from "@/app/data-pages.module.css";
import view from "@/app/race-control/log.module.css";
import { getRaceControlFeedBySession } from "@/lib/race-control-service";
import type { RaceControlMessage } from "@/lib/types";
import { DataUnavailable } from "./data-feedback";

const categoryName: Record<RaceControlMessage["category"], string> = {
  FLAG: "旗语",
  SAFETY_CAR: "安全车",
  INCIDENT: "事件",
  NOTICE: "通知",
};

export async function ControlLog({ sessionKey }: { sessionKey: number }) {
  const feed = await getRaceControlFeedBySession(sessionKey);
  if (!feed.data.length)
    return (
      <DataUnavailable
        failed={feed.source === "openf1-error"}
        label="赛控消息"
      />
    );

  return (
    <section className={styles.sheet} aria-labelledby="event-log-title">
      <div className={styles.sheetHead}>
        <h2 className={styles.sheetTitle} id="event-log-title">
          赛会消息
        </h2>
        <p className={styles.sheetNote}>
          最近 {feed.data.length} 条 · 最新在前
        </p>
      </div>
      <ol className={view.timeline}>
        {feed.data.map((message, index) => (
          <li className={view.message} key={message.id}>
            <div className={view.messageTime}>
              <span>{message.timestamp}</span>
              <br />
              <span>#{String(feed.data.length - index).padStart(2, "0")}</span>
            </div>
            <article className={view.messageBody}>
              <div className={view.messageMeta}>
                <span className={view.messageCategory}>
                  {categoryName[message.category]}
                </span>
                {message.flag ? <span>{message.flag}</span> : null}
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
  );
}
