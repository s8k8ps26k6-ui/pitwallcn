import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

// Isolate server-only Next modules from real deployment credentials and network.
function loadServerModule(name, env, fetch, clock = Date) {
  const source = readFileSync(
    new URL("../src/lib/" + name + ".ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  const require = createRequire(import.meta.url);
  new Function("exports", "require", "process", "fetch", "Date", outputText)(
    exports,
    (id) => (id === "server-only" ? {} : require(id)),
    { env },
    fetch,
    clock,
  );
  return exports;
}
test("archive credentials, platform headers and local keys cannot enable a research viewer", () => {
  const grant = "a".repeat(64);
  const env = {
    VERCEL: "1",
    PREDICTION_ENV: "private-test",
    PREDICTION_PREVIEW_KEY: grant,
    PREDICTION_GITHUB_TOKEN: "github_pat_fixture",
    PREDICTION_VIEWER_SHA256: createHash("sha256").update(grant).digest("hex"),
  };
  const { canViewPrediction } = loadServerModule("prediction-access", env);
  const headers = new Headers({ "x-prediction-access": grant });
  for (const target of ["preview", "production"]) {
    env.VERCEL_ENV = target;
    env.PREDICTION_ENABLED = "0";
    assert.equal(canViewPrediction(headers), false);
    env.PREDICTION_ENABLED = "1";
    assert.equal(canViewPrediction(new Headers()), false);
    assert.equal(
      canViewPrediction(
        new Headers({ "x-prediction-access": env.PREDICTION_GITHUB_TOKEN }),
      ),
      false,
    );
    assert.equal(
      canViewPrediction(
        new Headers({ "x-prediction-access": env.PREDICTION_VIEWER_SHA256 }),
      ),
      false,
    );
    assert.equal(canViewPrediction(headers), true);
  }
  delete env.VERCEL_ENV;
  assert.equal(canViewPrediction(headers), false);
  delete env.VERCEL;
  assert.equal(canViewPrediction(headers), true);
});
test("only ledger tree and selected immutable blobs are read and cached", async () => {
  const sha = "a".repeat(40);
  const paths = [
    "2026/1302/post_fp1.json",
    "_verification/2026/1302/post_fp2.json",
    "2026/1302/evaluation.json",
  ];
  const env = { PREDICTION_GITHUB_TOKEN: "github_pat_fixture" };
  let now = 0,
    calls = 0,
    failed = false;
  const api = "https://api.github.com/repos/s8k8ps26k6-ui/lapmetry-engine/git";
  const { githubArchive } = loadServerModule(
    "prediction-archive",
    env,
    async (url, options) => {
      calls++;
      assert.equal(options.method, "GET");
      assert.equal(options.redirect, "error");
      assert.equal(options.cache, "no-store");
      assert.equal(
        options.headers.Authorization,
        "Bearer " + env.PREDICTION_GITHUB_TOKEN,
      );
      if (failed) return new Response(null, { status: 403 });
      if (url === api + "/trees/private/race-ledger?recursive=1")
        return Response.json({
          truncated: false,
          tree: paths.map((path) => ({
            path,
            sha,
            type: "blob",
            mode: "100644",
          })),
        });
      assert.equal(url, api + "/blobs/" + sha);
      return Response.json({
        sha,
        encoding: "base64",
        content: Buffer.from('{"simulation":true}').toString("base64"),
      });
    },
    { now: () => now },
  );
  const [a, b] = await Promise.all([
    githubArchive(2026, 1302),
    githubArchive(2026, 1302),
  ]);
  assert.equal(await a.read("post_fp2"), undefined);
  assert.equal(
    await (await githubArchive(2026, 1299)).read("post_fp1"),
    undefined,
  );
  assert.equal(calls, 1);
  const [row] = await Promise.all([a.read("post_fp1"), b.read("post_fp1")]);
  assert.deepEqual(row, { simulation: true });
  assert.equal(calls, 2);
  now = 61000;
  failed = true;
  await assert.rejects(githubArchive(2026, 1302));
  await assert.rejects(githubArchive(2026, 1302));
  assert.equal(calls, 3);
  now += 11000;
  failed = false;
  await githubArchive(2026, 1302);
  assert.equal(calls, 4);
  env.PREDICTION_GITHUB_TOKEN = "github_pat_rotated";
  await githubArchive(2026, 1302);
  assert.equal(calls, 5);
});
test("missing credentials, private repository 404 and truncated trees are not empty seasons", async () => {
  const env = {};
  let hits = 0;
  const { githubArchive } = loadServerModule(
    "prediction-archive",
    env,
    async () => {
      hits++;
      return hits === 1
        ? new Response(null, { status: 404 })
        : Response.json({ truncated: true, tree: [] });
    },
  );
  await assert.rejects(githubArchive(2026, 1302));
  assert.equal(hits, 0);
  for (const suffix of ["denied", "incomplete"]) {
    env.PREDICTION_GITHUB_TOKEN = "github_pat_" + suffix;
    await assert.rejects(githubArchive(2026, 1302));
  }
  assert.equal(hits, 2);
});
