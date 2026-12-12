import { expect, test } from "@playwright/test";

const japan = "/races/2026/japan-gp-2026";
const schedule = japan + "?section=sessions";

test("calendar → overview → schedule → back preserves each step after reload", async ({
  page,
}) => {
  await page.goto("/schedule");
  await page.locator("#race-japan-gp-2026").click();
  const back = page.locator("[data-back-navigation]");
  await expect(back).toHaveText(/返回上页/);
  await page.getByRole("button", { name: "查看完整日程" }).click();
  await expect(page).toHaveURL(schedule);
  await expect(back).toHaveText(/返回上页/);
  await page.reload();
  await expect(back).toHaveText(/返回上页/);
  await back.click();
  await expect(page).toHaveURL(japan);
  await expect(page.getByRole("button", { name: "概览" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(back).toHaveText(/返回上页/);
  await back.click();
  await expect(page).toHaveURL("/schedule");
});

test("back follows the actual previous section, then returns to the selected globe station", async ({
  page,
}) => {
  await page.goto("/?station=japan&view=global");
  await expect(page.locator("main")).toHaveAttribute(
    "data-selected-event",
    "japan",
  );
  await page.getByRole("link", { name: "打开赛事详情" }).click();
  const back = page.locator("[data-back-navigation]");
  await expect(back).toHaveText(/返回上页/);
  await page.getByRole("button", { name: "赛道", exact: true }).click();
  await expect(page).toHaveURL(japan + "?section=track");
  await page.getByRole("button", { name: "日程", exact: true }).click();
  await expect(page).toHaveURL(schedule);
  await back.click();
  await expect(page).toHaveURL(japan + "?section=track");
  await back.click();
  await expect(page).toHaveURL(japan);
  await back.click();
  await expect(page).toHaveURL("/?station=japan&view=global");
  await expect(page.locator("main")).toHaveAttribute(
    "data-selected-event",
    "japan",
  );
});

test("a new deep link to schedule falls back to this race, without stale history or a loop", async ({
  page,
}) => {
  await page.goto(japan);
  await page.getByRole("button", { name: "日程", exact: true }).click();
  await expect(page).toHaveURL(schedule);
  await page.goto("/news");
  await page.goto(schedule);
  const back = page.locator("[data-back-navigation]");
  await expect(back).toHaveText(/返回赛事概览/);
  await back.click();
  await expect(page).toHaveURL(japan);
  await expect(back).toHaveText(/返回赛事地球/);
  await back.click();
  await expect(page).toHaveURL("/?station=japan");
});
