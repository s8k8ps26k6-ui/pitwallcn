import { expect, test } from "@playwright/test";

test("home-next current event is directly reachable and selection updates its data entry", async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date("2026-11-07T12:00:00Z") });
  await page.goto("/home-next");
  const home = page.getByRole("main", { name: "LAPMETRY 全球赛事首页原型" });
  await expect(home).toHaveAttribute("data-home-ready", "true");
  await expect(home).toHaveAttribute("data-selected-event", "sao-paulo");
  await expect(page.getByLabel("导航选择赛事")).toBeVisible();
  await page.getByLabel("导航选择赛事", { exact: true }).selectOption("japan");
  await expect(home).toHaveAttribute("data-selected-event", "japan");
  if (info.project.name === "mobile-chromium") {
    await page.getByRole("button", { name: "周末赛程", exact: true }).click();
    await expect(page.getByTestId("race-sheet")).toHaveAttribute(
      "data-stop",
      "expanded",
    );
  }
  await expect(
    page.getByRole("link", { name: "打开赛事详情" }),
  ).toHaveAttribute("href", "/races/2026/japan-gp-2026");
  if (info.project.name === "mobile-chromium")
    await page.getByRole("button", { name: "返回地球", exact: true }).click();
  await page.getByRole("button", { name: "当前比赛周", exact: true }).click();
  await expect(home).toHaveAttribute("data-selected-event", "sao-paulo");
  await expect(home).toHaveAttribute("data-view", "global");
  await expect(page.getByTestId("race-sheet")).toHaveAttribute(
    "data-stop",
    "collapsed",
  );
  await expect(
    page.getByRole("button", { name: "周末赛程", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL("/home-next");
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test.describe("return to the current station on a phone", () => {
  test.use({
    viewport: { width: 393, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("Singapore returns to the season finale with the globe visible and the schedule closed", async ({
    page,
  }, info) => {
    await page.clock.setFixedTime(new Date("2026-12-13T01:20Z"));
    await page.goto("/?station=singapore&view=station-focus");
    const home = page.locator("main");
    const stage = page.getByTestId("globe-stage");
    const current = page.getByRole("button", {
      name: "当前比赛周",
      exact: true,
    });
    const webgl = info.project.name !== "mobile-chromium";
    const pin = (id: string) =>
      page.locator(`[data-atlas-station-label="${id}"]`);
    await expect(home).toHaveAttribute("data-selected-event", "singapore");
    if (webgl)
      await expect(pin("singapore")).toHaveAttribute(
        "data-atlas-visible",
        "true",
        { timeout: 30000 },
      );
    const original = webgl
      ? await stage.locator("canvas").elementHandle()
      : null;
    await current.tap();
    await expect(page).toHaveURL("/");
    await expect(current).toHaveCount(0);
    await expect(home).toHaveAttribute("data-selected-event", "abu-dhabi");
    await expect(home).toHaveAttribute("data-view", "global");
    await expect(home).toHaveAttribute("data-sheet", "collapsed");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "阿布扎比大奖赛",
    );
    await expect(
      page.getByRole("link", { name: "打开赛事详情" }),
    ).toHaveAttribute("href", "/races/2026/abu-dhabi-gp-2026");
    await expect(stage).not.toHaveAttribute("inert", "");
    if (webgl) {
      await expect(
        page.getByRole("button", { name: "全球", exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(pin("abu-dhabi")).toHaveAttribute(
        "data-atlas-visible",
        "true",
      );
      await expect(pin("abu-dhabi")).toHaveAttribute(
        "data-emphasis",
        "current",
      );
      expect(
        await stage
          .locator("canvas")
          .evaluate((node, first) => node === first, original),
      ).toBe(true);
    }
    await page.getByRole("button", { name: "周末赛程", exact: true }).tap();
    await expect(home).toHaveAttribute("data-sheet", "expanded");
  });
});

test("desktop panel can collapse without removing the globe stage or navigation", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop-chromium", "Desktop panel");
  await page.goto("/home-next");
  await page.getByRole("button", { name: "收起赛事面板" }).click();
  await expect(page.getByTestId("race-sheet")).not.toBeVisible();
  await expect(page.getByTestId("globe-stage")).toBeVisible();
  await page.getByRole("button", { name: "打开赛事面板" }).click();
  await expect(page.getByTestId("race-sheet")).toBeVisible();
  await page
    .getByRole("navigation", { name: "首页主导航" })
    .getByRole("link", { name: "赛历", exact: true })
    .click();
  await expect(page).toHaveURL(/\/schedule\?event=[a-z-]+-gp-2026$/);
  await expect
    .poll(() => page.evaluate(() => document.body.style.position))
    .not.toBe("fixed");
});

test("real globe remains the same Canvas across mobile sheet and desktop panel states", async ({
  page,
}, info) => {
  test.skip(
    info.project.name === "mobile-chromium",
    "Fallback project deliberately disables WebGL",
  );
  await page.clock.setFixedTime(new Date("2026-06-06T12:00Z"));
  await page.goto("/home-next?measure=1");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-atlas-first-frame-at", /\d/, {
    timeout: 30000,
  });
  const identity = await canvas.elementHandle();
  const region = page.locator('[data-atlas-target="europe-season"]');
  const anchor = region.locator("..");
  await expect(anchor.locator(":scope > span[aria-hidden]")).toHaveCSS(
    "display",
    "none",
  );
  await page.getByRole("button", { name: "收起赛事面板" }).click();
  await page.getByRole("button", { name: "打开赛事面板" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "周末赛程", exact: true }).click();
  await expect(page.getByTestId("race-sheet")).toHaveAttribute(
    "data-stop",
    "expanded",
  );
  await expect(anchor).toHaveCSS("display", "none");
  await expect(page.getByTestId("globe-stage")).toHaveCSS(
    "isolation",
    "isolate",
  );
  await page.getByRole("button", { name: "返回地球", exact: true }).click();
  await expect(anchor).toHaveCSS("display", "block");
  expect(
    await canvas.evaluate((node, previous) => node === previous, identity),
  ).toBe(true);
});

test("the active region replaces Europe with its stations and clears on exit", async ({
  page,
}, info) => {
  test.skip(
    info.project.name === "mobile-chromium",
    "Fallback project has no WebGL",
  );
  await page.setViewportSize({ width: 390, height: 736 });
  await page.clock.setFixedTime(new Date("2026-06-06T12:00Z"));
  await page.goto("/");
  const region = page.locator('[data-atlas-target="europe-season"]');
  const monaco = page.locator('[data-atlas-station-label="monaco"]');
  await expect(region).toBeVisible({ timeout: 30000 });
  await expect(page.locator("[data-atlas-station-label]")).toHaveCount(0);
  await region.click();
  await expect(region).toHaveCount(0);
  await expect(monaco).toHaveAttribute("data-atlas-visible", "true");
  await expect(monaco).toHaveAttribute("data-emphasis", "current");
  await expect(
    page.locator('[data-emphasis="hovered"][data-atlas-visible="true"]'),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "上一站" }).click();
  await expect(page.locator("main")).toHaveAttribute(
    "data-selected-event",
    "canada",
  );
  await page.getByRole("button", { name: "全球", exact: true }).click();
  await expect(region).toHaveCount(0);
  await expect(
    page.locator('[data-atlas-station-label="canada"]'),
  ).toHaveAttribute("data-atlas-visible", "true");
  await page.getByRole("button", { name: "下一站" }).click();
  await expect(region).toBeVisible();
});

test("landscape keeps both actions above the browser edge after rotation", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "mobile-chromium", "Touch viewport");
  await page.clock.setFixedTime(new Date("2026-12-12T12:00Z"));
  await page.goto("/");
  const sheet = page.getByTestId("race-sheet");
  for (const [width, height] of [
    [874, 291],
    [844, 390],
    [667, 285],
    [568, 252],
    [390, 736],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(
      sheet.getByRole("link", { name: "打开赛事详情" }),
    ).toBeInViewport({ ratio: 0.99 });
    await expect(sheet.locator("[data-sheet-handle]")).toBeInViewport({
      ratio: 0.99,
    });
    await sheet.locator("[data-sheet-handle]").click();
    await expect(sheet).toHaveAttribute("data-stop", "expanded");
    await sheet.locator("[data-sheet-handle]").click();
    await expect(sheet).toHaveAttribute("data-stop", "collapsed");
  }
});
