import type { LiveTimingSnapshot } from "@/lib/types";
export async function getLiveTiming(): Promise<LiveTimingSnapshot> {
  return {
    data: [],
    status: "unavailable",
    source: "not-connected",
    updatedAt: null,
    message: "LAPMETRY 尚未接入经过验证的实时计时数据源。"
  };
}
