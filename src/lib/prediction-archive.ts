import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import type { stages } from "./atlas/prediction";

type Stage = (typeof stages)[number];
type Files = {
  state?: Record<string, { status?: string }> & {
    calendar?: Record<string, Record<string, string[]>>;
  };
  read: (stage: Stage) => Promise<unknown>;
};
const endpoint =
  "https://api.github.com/repos/s8k8ps26k6-ui/lapmetry-engine/git";
const failure = () => new Error("Prediction archive unavailable");
type Tree = {
  truncated: boolean;
  tree: { path: string; type: string; mode: string; sha: string }[];
};
type Blob = { sha: string; encoding: string; content: string };

// Instance-local only. Coalesce requests, including empty seasons and transient
// failures. Never serve a stale tree if the next permission check fails.
const cache = new Map<string, { until: number; value: Promise<unknown> }>();
function cached<T>(
  key: string,
  ttl: number,
  load: () => Promise<T>,
): Promise<T> {
  const entry = cache.get(key);
  if (entry && entry.until > Date.now()) return entry.value as Promise<T>;
  if (cache.size >= 128) cache.delete(cache.keys().next().value!);
  const fresh = { until: Date.now() + ttl, value: load() };
  cache.set(key, fresh);
  fresh.value.catch(() => {
    fresh.until = Date.now() + 10_000;
  });
  return fresh.value;
}

async function github<T>(path: string, token: string): Promise<T> {
  const response = await fetch(endpoint + path, {
    method: "GET",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok) throw failure();
  return response.json();
}

export async function githubArchive(
  year: number,
  meeting: number,
): Promise<Files> {
  const token = process.env.PREDICTION_GITHUB_TOKEN ?? "";
  if (!token.startsWith("github_pat_")) throw failure();
  const scope = createHash("sha256").update(token).digest("hex");
  const files = await cached(scope, 60_000, async () => {
    const data = await github<Tree>(
      "/trees/private/race-ledger?recursive=1",
      token,
    );
    if (data.truncated !== false || !Array.isArray(data.tree)) throw failure();
    const index = new Map<string, string>();
    for (const file of data.tree) {
      if (
        !/^\d{4}\/(state|\d+\/post_(fp[123]|qualifying))\.json$/.test(file.path)
      )
        continue;
      if (
        file.type !== "blob" ||
        file.mode !== "100644" ||
        !/^[0-9a-f]{40}$/.test(file.sha)
      )
        throw failure();
      index.set(file.path, file.sha);
    }
    return index;
  });
  // Blob hashes come only from the allowlisted branch tree, never the request.
  async function read(path: string) {
    const sha = files.get(path);
    if (!sha) return undefined;
    return cached(scope + sha, 300_000, async () => {
      const file = await github<Blob>("/blobs/" + sha, token);
      if (
        file.sha !== sha ||
        file.encoding !== "base64" ||
        typeof file.content !== "string"
      )
        throw failure();
      return JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
    });
  }
  return {
    state: await read(year + "/state.json"),
    read: (stage) => read(year + "/" + meeting + "/" + stage + ".json"),
  };
}

export async function localArchive(
  year: number,
  meeting: number,
  replay: boolean,
): Promise<Files> {
  const dir = process.env.PREDICTION_DIR;
  if (!dir || !isAbsolute(dir)) throw failure();
  async function read(path: string) {
    try {
      return JSON.parse(await readFile(path, "utf8"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  }
  const root = join(dir, String(year));
  return {
    state: replay ? undefined : await read(join(root, "state.json")),
    read: (stage) => read(join(root, String(meeting), stage + ".json")),
  };
}
