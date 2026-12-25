import { createServer } from "node:http";
import { once } from "node:events";
import { expect, test } from "@playwright/test";

// OpenF1 is fetched by Next on the server, outside the browser's page.route().
const port = 3197;
const origin = `http://127.0.0.1:${port}`;
test.skip(
  process.env.OPENF1_BASE_URL !== origin,
  "Run with OPENF1_BASE_URL=" + origin,
);

const sessions = ["Race", "Qualifying", "Practice 3", "Practice 2", "Practice 1"].map(
  (session_name, index) => ({
    session_name,
    session_key: 9100 + index,
    meeting_key: 1281,
    circuit_key: 46,
    year: 2026,
    date_start: `2026-03-${29 - index}T05:00:00Z`,
  }),
);

const server = createServer((request, response) => {
  const url = new URL(request.url!, origin);
  const session_key = Number(url.searchParams.get("session_key"));
  response.setHeader("Content-Type", "application/json");
  if (url.pathname === "/sessions") return response.end(JSON.stringify(sessions));
  if (url.pathname !== "/weather") return response.end("[]");
  if (session_key === 9104) return response.writeHead(503).end();

  const samples: Record<number, { rainfall?: number | null }[]> = {
    9100: [{ rainfall: 0 }, { rainfall: null }, { rainfall: 1 }, {}],
    9101: [{ rainfall: null }],
    9102: [{ rainfall: 0 }],
    9103: [],
  };
  const rows = (samples[session_key] ?? []).map((reading, index) => ({
    ...reading,
    session_key,
    date: sessions[session_key - 9100].date_start.replace("05:00", "05:0" + index),
    track_temperature: 30 + index,
    pressure: 1008,
  }));
  response.end(JSON.stringify(rows));
});

test.beforeAll(async () => {
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
});
test.afterAll(async () => {
  server.close();
  await once(server, "close");
});

test("weather distinguishes missing rain readings from dry samples and outages", async ({ page }) => {
  await page.goto("/schedule?season=2027");
  await page.getByRole("link", { name: "2026 归档" }).click();
  await page.locator("#race-japan-gp-2026").click();
  await page.getByRole("button", { name: "比赛数据", exact: true }).click();
  await page.getByRole("link", { name: "赛道天气" }).click();
  const board = page.getByRole("region", { name: "赛道天气仪表" });
  const ledger = page.getByRole("region", { name: "天气记录" });
  const picker = page.getByRole("combobox", { name: "赛段 · 北京时间" });

  await expect(board).toContainText("赛道温度 · 13:03");
  await expect(board).toContainText("33.0°C");
  await expect(board).toContainText("暂无降雨数据");
  await expect(board).toContainText("有雨 1 次 / 已测 2 次");
  const rows = ledger.locator("tbody tr:visible, article:visible");
  await expect(rows).toHaveCount(4);
  await expect(rows).toContainText(["暂无降雨数据", "有雨", "暂无降雨数据", "无雨"]);
  await expect(page.getByText("数据来源 · OpenF1")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("weather.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);

  await picker.selectOption("9101");
  await expect(rows).toHaveCount(1);
  await expect(board).toContainText("赛道温度 · 13:00");
  await expect(board).toContainText("暂无降雨数据");
  await expect(board).toContainText("1008.0 mbar");
  await expect(board).not.toContainText(/无雨|有雨|已测/);

  await picker.selectOption("9102");
  await expect(board).toContainText("无雨");
  await expect(board).toContainText("有雨 0 次 / 已测 1 次");

  await picker.selectOption("9103");
  await expect(page.getByText("该赛段暂无天气采样")).toBeVisible();
  await expect(page.getByRole("button", { name: "重新加载" })).toHaveCount(0);

  await picker.selectOption("9104");
  await expect(page.getByText("暂时无法连接 OpenF1")).toBeVisible();
  await expect(page.getByRole("button", { name: "重新加载" })).toBeVisible();
  await expect(board).toHaveCount(0);
});
