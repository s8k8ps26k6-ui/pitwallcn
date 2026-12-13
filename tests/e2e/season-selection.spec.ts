import { expect, test } from "@playwright/test";

test("month shortcuts respect the sprint filter and target a visible race", async ({
  page,
}) => {
  await page.goto("/schedule");
  const jumps = page.getByRole("navigation", { name: "按月份定位" });
  const months = jumps.getByRole("link");
  await expect(months.first()).toBeVisible();
  const total = await months.count();
  await page.getByRole("button", { name: "冲刺周末" }).click();
  await expect.poll(() => months.count()).toBeLessThan(total);
  expect(await months.count()).toBeGreaterThan(0);
  await months.last().click();
  await expect(page.locator("[data-calendar-status]:target")).toBeVisible();
  await expect(
    page.locator("[data-calendar-status]:target"),
  ).toHaveAccessibleName(/冲刺周末/);
});
test("the race panel, details and calendar follow one selection", async ({
  page,
}, info) => {
  await page.clock.setFixedTime(new Date("2026-12-12T08:00Z"));
  await page.goto("/");
  const panel = page.getByTestId("race-sheet");
  await expect(panel.getByRole("heading", { level: 1 })).toHaveText(
    "阿布扎比大奖赛",
  );
  await panel.getByRole("button", { name: "上一站" }).click();
  const title = await panel.getByRole("heading", { level: 1 }).innerText();
  const eventId = (await panel
    .getByRole("link", { name: "打开赛事详情" })
    .getAttribute("href"))!
    .split("/")
    .pop();
  if (info.project.name === "desktop-chromium") {
    const rail = page.getByRole("region", { name: "赛季赛历" });
    await expect(rail.getByRole("button")).toHaveCount(22);
    await expect(rail.getByRole("button", { pressed: true })).toContainText(
      title,
    );
    await expect(rail.getByRole("link", { name: "完整赛历" })).toHaveAttribute(
      "href",
      "/schedule?event=" + eventId,
    );
  } else {
    await expect(
      page
        .getByRole("navigation", { name: "主要导航" })
        .getByRole("link", { name: "赛历" }),
    ).toHaveAttribute("href", "/schedule?event=" + eventId);
    await expect(panel.getByRole("heading", { level: 1 })).toHaveText(title);
  }
  const handle = panel.locator("[data-sheet-handle]");
  await handle.click();
  const results = panel.getByRole("link", { name: "本站成绩" });
  await expect(results).toHaveAttribute(
    "href",
    `/races/2026/${eventId}?section=data`,
  );
  await results.focus();
  await page.keyboard.press("Escape");
  await expect(handle).toBeFocused();
  await expect(panel).toHaveAttribute("data-stop", "collapsed");
});
