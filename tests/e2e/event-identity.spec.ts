import { test, expect } from "@playwright/test";

test("favorite filters survive reload and detail navigation", async ({
  page,
}) => {
  await page.goto("/schedule");
  await page.getByRole("button", { name: "收藏赛事 · 日本大奖赛" }).click();
  await page.reload();
  await page.getByRole("button", { name: "收藏", exact: true }).click();
  const rows = page.locator("[data-calendar-status]:visible");
  await expect(rows).toHaveCount(1);
  await rows.click();
  await expect(
    page.getByRole("button", { name: /已收藏赛事/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "比赛数据", exact: true }).click();
  const data = page.getByRole("navigation", { name: "比赛数据" });
  const session = await page.locator("select[name=session]").inputValue();
  await expect(data.getByRole("link", { name: /赛道天气/ })).toHaveAttribute(
    "href",
    "/races/2026/japan-gp-2026?section=data&view=weather" +
      (session ? "&session=" + session : ""),
  );
  await page.reload();
  await expect(data).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: "概览" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("invalid input cannot silently display another meeting", async ({
  page,
}) => {
  for (const route of ["weather", "results", "race-control", "lap-analysis"]) {
    await page.goto("/" + route + "?event=japan-gp-2026&session=1&session=2");
    await expect(page.getByText("无效赛事或赛段链接")).toBeVisible();
    await expect(page.locator("select[name=session]")).toBeDisabled();
    const path = "/races/2026/japan-gp-2026?section=data";
    const view = route === "results" ? "" : "&view=" + route;
    await expect(page).toHaveURL(path + view + "&session=1&session=2");
    await expect(
      page.getByRole("heading", { name: "日本大奖赛" }),
    ).toBeVisible();
    const links = page
      .getByRole("navigation", { name: "比赛数据" })
      .getByRole("link");
    await expect(links).toHaveCount(4);
    for (const link of await links.all()) {
      const url = new URL((await link.getAttribute("href")) ?? "", page.url());
      expect(url.pathname).toBe("/races/2026/japan-gp-2026");
      expect(url.searchParams.getAll("session")).toEqual(["1", "2"]);
    }
  }
});
test("closed proxies, QA routes and restrictive headers", async ({
  request,
}) => {
  for (const path of [
    "/api/f1/live",
    "/api/f1/race-control",
    "/api/f1/standings",
    "/api/openf1/weather",
    "/home-next/qa",
    "/atlas-v2/prototype/qa",
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(response.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(response.headers()["access-control-allow-origin"]).toBeUndefined();
    expect(response.headers()["x-powered-by"]).toBeUndefined();
  }
});

test("calendar favorite hit area cannot obscure a track", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/schedule");
  const row = page.locator("#race-japan-gp-2026");
  const star = page.getByRole("button", { name: "收藏赛事 · 日本大奖赛" });
  await expect(row.locator("svg")).toBeVisible();
  await expect(star).toBeVisible();
  const track = await row.locator("svg").boundingBox();
  const target = await star.boundingBox();
  expect(target!.width).toBeGreaterThanOrEqual(44);
  expect(track!.x + track!.width).toBeLessThanOrEqual(target!.x);
});

test("a different meeting's session cannot become the selection", async ({
  page,
}) => {
  await page.goto("/race-control?event=japan-gp-2026&session=11436");
  await expect(page.getByRole("heading", { name: "日本大奖赛" })).toBeVisible();
  await expect(page.locator("select[name=session]")).toHaveValue("");
  await expect(page.locator("option[value='11436']")).toHaveCount(0);
  await expect(page.locator("[data-session-shortcuts]")).toHaveCount(0);
});
