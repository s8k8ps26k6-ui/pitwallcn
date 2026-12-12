import "server-only";
import { instanceBudget, validRequest } from "./openf1-validation";

const base = (process.env.OPENF1_BASE_URL ?? "https://api.openf1.org/v1").replace(/\/$/, "");
const pending = new Map<string, Promise<unknown>>();
const admit = instanceBudget(60, 60_000);
type Params = Record<string, string | number>;
type Options = { timeoutMs?: number; cache?: "no-store" };

async function readRows(url: string, params: Params, options: Options) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(options.timeoutMs ?? 6500),
    ...(options.cache ? { cache: options.cache } : { next: { revalidate: 60 } }),
  });
  if (!response.ok || !response.body) throw new Error("Upstream unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let json = "", size = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16 * 1024 * 1024) {
      await reader.cancel();
      throw new Error("Response too large");
    }
    json += decoder.decode(value, {stream:true});
  }
  const rows = JSON.parse(json + decoder.decode());
  if (!Array.isArray(rows) || rows.some(row => !row ||
    (params.session_key !== undefined && row.session_key !== params.session_key) ||
    (params.meeting_key !== undefined && row.meeting_key !== params.meeting_key)
  )) throw new Error("Inconsistent upstream data");
  return rows;
}

export async function fetchOpenF1<T>(path: string, params: Params, options: Options = {}): Promise<T> {
  if (!validRequest(path, params)) throw new Error("Invalid OpenF1 request");
  const url = new URL(base + path);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const key = url.href;
  const existing = pending.get(key);
  if (existing) return existing as Promise<T>;
  if (pending.size >= 16 || !admit(Date.now())) throw new Error("Local request budget exhausted");
  const task = readRows(key, params, options).finally(() => pending.delete(key));
  pending.set(key, task);
  return task as Promise<T>;
}
