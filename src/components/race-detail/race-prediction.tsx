import { useState, useEffect, useLayoutEffect, useRef } from "react";
import type { Prediction } from "@/lib/atlas/prediction";
import s from "./prediction.module.css";
const labels = ["FP1", "FP2", "FP3", "排位赛"];
const messages: Record<string, string> = {
  absent: "本站无此赛段",
  missing: "暂无预测",
  expired: "预测窗口已结束，未生成预测",
  insufficient: "数据不足",
  abstained: "本站此阶段已弃报",
  error: "数据源暂时异常",
  frozen: "已冻结",
  replay: "回放结果",
};
const percent = (n: number) => (n * 100).toFixed(1) + "%";
function Chance({ value }: { value: number }) {
  return (
    <span>
      {percent(value)}
      <i>
        <b style={{ transform: "scaleX(" + value + ")" }} />
      </i>
    </span>
  );
}
export function RacePrediction({
  event,
  ended,
  weekend,
}: {
  event: string;
  ended: boolean;
  weekend: string;
}) {
  const [view, set] = useState<Prediction | null>(null);
  const [error, fail] = useState(false);
  const [choice, select] = useState<number>();
  const [expanded, toggle] = useState<string>();
  const list = useRef<HTMLOListElement>(null);
  const before = useRef(new Map<string, number>());
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function read() {
      try {
        const res = await fetch(
          "/api/prediction?event=" + encodeURIComponent(event),
          { cache: "no-store", signal: controller.signal },
        );
        if (!res.ok) throw Error();
        set(res.status === 204 ? null : await res.json());
        fail(false);
      } catch {
        if (!controller.signal.aborted) {
          fail(true);
          set(null);
        }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(read, 60000);
    }
    read();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [event]);
  const index =
    choice ??
    (view && view.latest >= 0 ? view.latest : Math.max(0, view?.current ?? 0));
  const active = view?.history[index];
  function change(i: number) {
    if (i === index) return;
    for (const el of Array.from(list.current?.children ?? []))
      before.current.set(el.id, el.getBoundingClientRect().top);
    select(i);
  }
  useLayoutEffect(() => {
    for (const el of Array.from(list.current?.children ?? [])) {
      const top = before.current.get(el.id);
      if (top === undefined) continue;
      el.getAnimations().forEach((a) => a.cancel());
      const delta = top - el.getBoundingClientRect().top;
      if (delta && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        el.animate(
          [{ transform: "translateY(" + delta + "px)" }, { transform: "none" }],
          { duration: 290, easing: "cubic-bezier(.2,.8,.2,1)" },
        );
    }
    before.current.clear();
  }, [index]);
  const finished = ended || view?.finished;
  return (
    <section className={s.panel} aria-label="正赛预测">
      <header>
        <h2>正赛预测</h2>
        <small>
          {view?.replay ? "历史回放 · 仅供研究" : "仅供私有研究"}
          {active?.rows && " · v0.4"}
        </small>
      </header>
      <div className={s.tabs}>
        {labels.map((label, i) => (
          <button
            key={label}
            aria-pressed={index === i}
            onClick={() => change(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {finished
          ? "正赛已结束 · "
          : view?.started
            ? "正赛已开始 · "
            : !ended && weekend > new Date().toISOString().slice(0, 10)
              ? "赛事尚未开始 · "
              : ""}
        {labels[index]} ·{" "}
        {error ? messages.error : messages[active?.state ?? "missing"]}
        {active?.generated && (
          <>
            {" "}
            <br />
            {new Date(active.generated).toLocaleString("zh-CN", {
              timeZone: "Asia/Shanghai",
              month: "numeric",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })}{" "}
            生成 · 北京时间
          </>
        )}
        {view && index < view.current && (
          <>
            {" "}
            · {labels[view.current]}{" "}
            {messages[view.history[view.current].state]}
          </>
        )}
      </p>
      {active?.rows && view && (
        <>
          <div className={s.grid}>
            <span>预测</span>
            <span>车手 / 车队</span>
            <span>冠军</span>
            <span>领奖台</span>
            {view.finished && (
              <span>
                实际
                <br />
                偏差
              </span>
            )}
            <span />
          </div>
          <ol ref={list}>
            {active.rows.map((row) => {
              const open = expanded === row.id;
              const diff =
                row.actual === undefined ? undefined : row.rank - row.actual;
              return (
                <li key={row.id} id={"prediction-" + row.id}>
                  <button
                    className={s.grid}
                    aria-expanded={open}
                    onClick={() => toggle(open ? undefined : row.id)}
                  >
                    <strong>{row.rank}</strong>
                    <span style={{ borderColor: row.color }}>
                      {row.name}
                      <small>{row.team ?? "—"}</small>
                    </span>
                    <Chance value={row.win} />
                    <Chance value={row.podium} />
                    {view.finished && (
                      <span>
                        {row.actual ?? "—"}{" "}
                        <small>
                          {diff === undefined
                            ? ""
                            : diff === 0
                              ? "＝"
                              : diff > 0
                                ? "↑" + diff
                                : "↓" + -diff}
                        </small>
                      </span>
                    )}
                    <span aria-hidden>{open ? "−" : "+"}</span>
                  </button>
                  <div className={s.details} aria-hidden={!open}>
                    <div>
                      <h3>冠军概率变化 · 领奖台 {percent(row.podium)}</h3>
                      <div className={s.trend}>
                        {view.history.map((h, i) => {
                          const driver = h.rows?.find((d) => d.id === row.id);
                          return (
                            <span key={i} data-active={i === index}>
                              {labels[i]}
                              <br /> {driver ? percent(driver.win) : "—"}
                            </span>
                          );
                        })}
                      </div>
                      {row.dist && (
                        <>
                          <h3>完赛名次分布</h3>
                          <div className={s.dist}>
                            {row.dist.map((p, i) => (
                              <span key={i}>
                                P{i + 1}
                                <Chance value={p} />
                              </span>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
