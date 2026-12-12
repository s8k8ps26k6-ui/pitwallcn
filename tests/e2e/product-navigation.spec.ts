import { test, expect } from "@playwright/test";

test("the selected globe race opens its own weekend and track map", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("[data-home-ready=true]")).toHaveCount(1);
  await page.getByRole("button", { name: "打开导航" }).click();
  await page.getByRole("link", { name: "项目记录" }).click({ trial: true });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "打开导航" })).toBeFocused();
  await page.getByLabel("导航选择赛事").selectOption("japan");
  await expect(page.getByRole("heading", { name: "日本大奖赛" })).toBeVisible();
  await page.getByRole("link", { name: "打开赛事详情" }).click();
  await expect(page).toHaveURL(/japan-gp-2026$/);
  const figure = page.getByRole("img", { name: /立体线路图/ });
  await expect
    .poll(() => figure.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "查看赛道技术图" }).click();
  await expect(page.getByRole("img", { name: /技术图/ })).toBeVisible();
  await page.getByRole("button", { name: "日程", exact: true }).click();
  await expect(page.getByRole("listitem")).toHaveCount(5);
  await expect(page.getByText("正赛", { exact: true })).toBeVisible();
});

test("calendar can narrow to sprints and recover all events", async ({
  page,
}) => {
  await page.goto("/schedule");
  const rows = page.locator("[data-calendar-status]:visible");
  await expect(rows).toHaveCount(22);
  const flag = await rows.first().locator('span[role="img"]').boundingBox();
  const track = await rows.first().locator('svg[role="img"]').boundingBox();
  expect(track!.x).toBeGreaterThan(flag!.x + flag!.width);
  await page.getByRole("button", { name: "冲刺周末" }).click();
  await expect(rows).toHaveCount(6);
  await page.getByRole("button", { name: "全部赛站" }).click();
  await expect(rows).toHaveCount(22);
});
