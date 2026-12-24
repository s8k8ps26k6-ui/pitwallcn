import Link from "next/link";
import { calendar2027, calendarSources, type PreviewRace } from "@/lib/atlas/season-2027";
import { Icon } from "../icon";
import { RaceFlag } from "../race-shared/race-format";
import calendar from "./season-calendar.module.css";
import s from "./preview.module.css";

const preview = "/schedule?season=2027";
const condition = "待 FIA 赛道认证";

function Sources() {
  return (
    <nav aria-label="官方来源" className={s.sources}>
      {calendarSources.map(([label, href]) => (
        <a key={href} href={href}>{label} ↗</a>
      ))}
    </nav>
  );
}

export function SeasonLinks({ year }: { year: 2026 | 2027 }) {
  return (
    <nav aria-label="切换赛季" className={s.years}>
      <Link href={preview} aria-current={year === 2027 ? "page" : undefined}>2027 预览</Link>
      <Link href="/schedule?season=2026" aria-current={year === 2026 ? "page" : undefined}>2026 归档</Link>
    </nav>
  );
}

export function CalendarPreview({ sprintOnly }: { sprintOnly: boolean }) {
  const sprints = calendar2027.filter((row) => row.isSprint);
  const rows = sprintOnly ? sprints : calendar2027;
  const months = new Map<string, string>();
  for (const row of rows) {
    const month = row.race.date.slice(5, 7);
    if (!months.has(month)) months.set(month, row.eventId);
  }
  return (
    <main className={calendar.page}>
      <header className={calendar.intro}>
        <div>
          <h1>赛季赛历 <span>2027</span></h1>
          <p>{calendar2027.length} 站大奖赛，含 {sprints.length} 个冲刺周末</p>
        </div>
      </header>
      <nav className={s.filters} aria-label="筛选赛制">
        <Link href={preview} aria-current={!sprintOnly ? "page" : undefined}>全部赛站</Link>
        <Link href="/schedule?season=2027&format=sprint" aria-current={sprintOnly ? "page" : undefined}>冲刺周末</Link>
      </nav>
      <nav aria-label="按月份定位" className={calendar.months}>
        {Array.from(months, ([month, id]) => (
          <a key={month} href={"#race-" + id}>{Number(month)}月</a>
        ))}
      </nav>
      <p className={s.guide}>周末日期按赛道当地时间，正赛开赛按北京时间。</p>
      {rows.map((row) => (
        <Link
          key={row.eventId}
          href={`/races/2027/${row.eventId}`}
          prefetch={false}
          id={"race-" + row.eventId}
          data-calendar-status="preview"
          className={s.row}
        >
          <span className={s.number}>R{String(row.round).padStart(2, "0")}</span>
          <RaceFlag country={row.country} />
          <span className={s.venue}>
            <strong>{row.name}</strong>
            <span>{row.venue}{row.needsHomologation && " · " + condition}</span>
          </span>
          <span className={s.format}>{row.isSprint ? "冲刺周末" : ""}</span>
          <span className={s.dates}>{row.dates}</span>
          <time className={s.start} dateTime={row.race.startTime}>
            {row.race.beijingDate} <strong>{row.race.beijingTime}</strong>
          </time>
          <Icon name="next" size={15} />
        </Link>
      ))}
      <footer>
        <span>{rows.length} 站</span>
        <a href="#top">回到顶部 <Icon name="up" size={16} /></a>
      </footer>
      <Sources />
    </main>
  );
}

export function RacePreview({ race }: { race: PreviewRace }) {
  return (
    <main className={s.detail}>
      <Link href={`/schedule?season=2027#race-${race.eventId}`} className={s.back}>
        <Icon name="prev" size={16} /> 2027 赛历
      </Link>
      <p className={s.kicker}>
        <RaceFlag country={race.country} />
        ROUND {String(race.round).padStart(2, "0")} · 2027 赛季预告
      </p>
      <h1>{race.name}</h1>
      <p>{race.venue} · {race.dates} · {race.isSprint ? "冲刺周末" : "常规周末"}</p>
      {race.needsHomologation && <p className={s.notice}>{condition}</p>}
      <table className={s.times} aria-label="周末赛程">
        <thead>
          <tr><th scope="col">赛段</th><th scope="col">赛道当地</th><th scope="col">北京时间</th></tr>
        </thead>
        <tbody>
          {race.sessions.map((item) => (
            <tr key={item.label}>
              <th scope="row">{item.label}</th>
              <td><time dateTime={item.startTime}>{item.date.slice(5).replace("-", "/")} <b>{item.time}</b></time></td>
              <td><time dateTime={item.startTime}>{item.beijingDate} <b>{item.beijingTime}</b></time></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>以上为计划开赛时间。本站尚未接入该场赛事的 OpenF1 数据。</p>
      <Sources />
    </main>
  );
}
