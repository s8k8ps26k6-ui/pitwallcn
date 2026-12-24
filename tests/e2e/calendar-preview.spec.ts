import { expect, test } from "@playwright/test";

test("home opens the 2027 preview and switches back to the archive", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready=true]")).toBeVisible();
  const link = (name: string) => page.getByRole("link", { name, exact: true });
  const fits = async () => expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await fits();
  await link("2027 预览").click();
  await expect(page).toHaveURL("/schedule?season=2027");
  const rows = page.locator('[data-calendar-status="preview"]');
  await expect(rows).toHaveCount(24);
  await expect(rows.first()).toContainText("巴林大奖赛");
  await expect(rows.last()).toContainText("阿布扎比大奖赛");
  await expect(rows.filter({ hasText: "土耳其" })).toContainText("待 FIA 赛道认证");
  await expect(link("8月")).toHaveAttribute("href", "#race-hungary-gp-2027");
  await expect(link("5月")).toHaveAttribute("href", "#race-miami-gp-2027");
  await fits();
  await link("冲刺周末").click();
  await expect(rows).toHaveCount(10);
  await link("全部赛站").click();
  await expect(rows).toHaveCount(24);
  await rows.filter({ hasText: "拉斯维加斯" }).click();
  await expect(page).toHaveURL("/races/2027/las-vegas-gp-2027");
  const race = page.getByRole("row", { name: /正赛/ });
  await expect(race).toContainText("11/20 20:00");
  await expect(race).toContainText("11/21 12:00");
  await expect(page.getByText(/尚未接入/)).toBeVisible();
  await fits();
  await link("2027 赛历").click();
  await expect(rows).toHaveCount(24);
  await link("2026 归档").click();
  await expect(page.locator("[data-calendar-status]")).toHaveCount(22);
  await page.locator("#race-japan-gp-2026").click();
  await expect(page).toHaveURL("/races/2026/japan-gp-2026");
  await page.getByRole("button", { name: "比赛数据", exact: true }).click();
  await expect(page.locator("[data-race-panel]")).toBeVisible();
});

test("explicit sessions never cross seasons, including old data links", async ({ page }) => {
  await page.goto("/races/2027/japan-gp-2027?section=data&view=weather&session=11436");
  await expect(page.getByRole("heading", { name: "日本大奖赛" })).toBeVisible();
  await expect(page.getByRole("table", { name: "周末赛程" })).toBeVisible();
  await expect(page.locator("[data-race-panel], select[name=session]")).toHaveCount(0);
  await expect(page.locator("a[href*='session=11436']")).toHaveCount(0);
  await page.goto("/weather?event=portugal-gp-2027&session=11436");
  await expect(page).toHaveURL("/races/2027/portugal-gp-2027");
  await expect(page.getByText(/尚未接入/)).toBeVisible();
  await page.goto("/weather?event=abu-dhabi-gp-2026&session=11436");
  await expect(page).toHaveURL("/races/2026/abu-dhabi-gp-2026?section=data&view=weather&session=11436");
  await expect(page.locator("[data-race-panel=weather]")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "比赛数据" })
    .getByRole("link", { name: "比赛结果" }))
    .toHaveAttribute("href", "/races/2026/abu-dhabi-gp-2026?section=data&session=11436");
});
