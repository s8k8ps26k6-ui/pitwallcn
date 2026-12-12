import { loadSessionSelection } from "./session-selection";
import { fetchOpenF1 } from "@/lib/openf1-client";
import type { RaceControlMessage } from "@/lib/types";

type OpenF1RaceControl = {
  category?: string;
  date?: string;
  flag?: string;
  lap_number?: number;
  message?: string;
  scope?: string;
  session_key?: number;
};

function formatRaceControlTimestamp(date?: string) {
  if (!date) return "--:--:--";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "--:--:--";

  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai"
  }).format(parsed);
}

function mapRaceControlCategory(row: OpenF1RaceControl): RaceControlMessage["category"] {
  const text = `${row.category ?? ""} ${row.flag ?? ""} ${row.message ?? ""}`.toUpperCase();

  if (text.includes("SAFETY") || text.includes("VSC")) return "SAFETY_CAR";
  if (text.includes("FLAG") || text.includes("YELLOW") || text.includes("GREEN") || text.includes("RED") || text.includes("CHEQUERED")) return "FLAG";
  if (text.includes("INCIDENT") || text.includes("INVESTIGAT") || text.includes("TRACK LIMIT") || text.includes("COLLISION") || text.includes("NOTED")) return "INCIDENT";
  return "NOTICE";
}

function translateRaceControlMessage(message: string) {
  let result = message.trim();

  const replacements: Array<[RegExp, string]> = [
    [/^CHEQUERED FLAG$/i, "方格旗，赛段结束"],
    [/^GREEN FLAG$/i, "绿旗，赛道恢复正常"],
    [/^YELLOW FLAG$/i, "黄旗，赛道存在危险"],
    [/^DOUBLE YELLOW FLAG$/i, "双黄旗，赛道存在严重危险"],
    [/^RED FLAG$/i, "红旗，赛段暂停"],
    [/^BLUE FLAG$/i, "蓝旗，后方快车接近"],
    [/VIRTUAL SAFETY CAR DEPLOYED/i, "虚拟安全车已部署"],
    [/VIRTUAL SAFETY CAR ENDING/i, "虚拟安全车即将结束"],
    [/VIRTUAL SAFETY CAR ENDED/i, "虚拟安全车已结束"],
    [/SAFETY CAR DEPLOYED/i, "安全车已部署"],
    [/SAFETY CAR IN THIS LAP/i, "安全车本圈进站"],
    [/DRS ENABLED/i, "DRS 已启用"],
    [/DRS DISABLED/i, "DRS 已关闭"],
    [/PIT EXIT OPEN/i, "维修区出口开放"],
    [/PIT EXIT CLOSED/i, "维修区出口关闭"],
    [/SESSION STARTED/i, "赛段开始"],
    [/SESSION RESUMED/i, "赛段恢复"],
    [/SESSION SUSPENDED/i, "赛段暂停"],
    [/SESSION ENDED/i, "赛段结束"],
    [/TRACK LIMITS/i, "赛道边界"],
    [/INCIDENT NOTED/i, "事件已记录"],
    [/NO FURTHER INVESTIGATION/i, "无需进一步调查"],
    [/INVESTIGATION/i, "调查中"],
    [/LAP TIME DELETED/i, "单圈成绩被删除"],
    [/TIME DELETED/i, "成绩被删除"],
    [/NOTED/i, "已记录"],
    [/CARS (\d+) AND (\d+)/gi, "$1 号车与 $2 号车"],
    [/CAR (\d+)/gi, "$1 号车"],
    [/TURN (\d+)/gi, "第 $1 弯"],
    [/LAP (\d+)/gi, "第 $1 圈"],
    [/DEBRIS/i, "赛道碎片"],
    [/STOPPED ON TRACK/i, "停在赛道上"],
    [/OFF TRACK/i, "驶离赛道"],
    [/UNSAFE RELEASE/i, "不安全释放"],
    [/SPEEDING IN THE PIT LANE/i, "维修区超速"],
    [/CAUSING A COLLISION/i, "造成碰撞"],
    [/IMPEDING/i, "阻挡其他车辆"]
  ];

  replacements.forEach(([pattern, replacement]) => {
    result = result.replace(pattern, replacement);
  });

  return result;
}

function normalizeRaceControl(rows: OpenF1RaceControl[]): RaceControlMessage[] {
  return rows
    .filter((row) => row.message)
    .sort((a, b) => new Date(a.date ?? 0).getTime() - new Date(b.date ?? 0).getTime())
    .slice(-40)
    .reverse()
    .map((row, index) => ({
      id: `${row.session_key ?? "session"}-${row.date ?? "row"}-${index}`,
      timestamp: formatRaceControlTimestamp(row.date),
      date: row.date,
      category: mapRaceControlCategory(row),
      flag: row.flag,
      lapNumber: row.lap_number,
      scope: row.scope,
      message: translateRaceControlMessage(row.message ?? "Race control message")
    }));
}

export function getRaceControlSelectionData() {
  return loadSessionSelection({ limit: 4 });
}

export async function getRaceControlFeedBySession(sessionKey: number) {
  try {
    const rows = await fetchOpenF1<OpenF1RaceControl[]>("/race_control", { session_key: sessionKey });
    return {
      data: normalizeRaceControl(rows),
      source: "openf1" as const,
      sessionName: `Session ${sessionKey}`
    };
  } catch {
    return {
      data: [],
      source: "openf1-error" as const,
      sessionName: `Session ${sessionKey}`
    };
  }
}

export async function getRaceControlFeed() {
  try {
    const rows = await fetchOpenF1<OpenF1RaceControl[]>("/race_control", { session_key: "latest" });
    return {
      data: normalizeRaceControl(rows),
      source: "openf1" as const,
      sessionName: "Latest session"
    };
  } catch {
    return {
      data: [],
      source: "openf1-error" as const,
      sessionName: "OpenF1 unavailable"
    };
  }
}
