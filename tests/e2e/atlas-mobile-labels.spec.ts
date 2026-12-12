import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 393, height: 736 }, hasTouch: true, isMobile: true });

test("Atlas keeps English map labels at native size after zoom and recenter", async ({ page }, info) => {
  test.skip(info.project.name === "mobile-chromium", "The fallback project disables WebGL");
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00Z"));
  await page.goto("/atlas-v2");
  const city = page.locator('[data-atlas-station-label="abu-dhabi"] button');
  const europe = page.locator('[data-atlas-target="europe-season"]');
  await expect(city).toBeVisible({ timeout: 30_000 });
  await expect(europe).toHaveText("Europe");
  await expect(city).toContainText("Abu Dhabi");
  const renderedSize = () => city.evaluate(node => ({
    css: (node as HTMLButtonElement).offsetHeight,
    height: Math.round(node.getBoundingClientRect().height),
    font: parseFloat(getComputedStyle(node).fontSize),
  }));
  const before = await renderedSize();
  expect(before.font).toBeGreaterThanOrEqual(13);
  expect(before.height).toBe(before.css);
  await page.mouse.move(175, 240);
  await page.mouse.wheel(0, -320);
  await page.getByRole("button", { name: "定位当前站" }).click();
  await expect.poll(renderedSize).toEqual(before);
  await page.reload();
  await expect(city).toBeVisible({ timeout: 30_000 });
  await expect.poll(renderedSize).toEqual(before);
});
