import { expect, test, type Page } from "@playwright/test";

async function expectStation(page: Page, id: string) {
  const home = page.locator("main");
  await expect(home).toHaveAttribute("data-selected-event", id);
  await expect(home).toHaveAttribute("data-view", "station-focus");
  await expect(page.getByLabel("导航选择赛事", { exact: true })).toHaveValue(
    id,
  );
  await expect(
    page.getByRole("link", { name: "打开赛事详情" }),
  ).toHaveAttribute("href", `/races/2026/${id}-gp-2026`);
  await expect(page).toHaveURL(new RegExp(`station=${id}&view=station-focus$`));
}

test("ROUND switches across regions without an intermediate world view", async ({
  page,
}) => {
  await page.goto("/?station=canada&view=station-focus");
  await expectStation(page, "canada");
  await page.getByRole("button", { name: "下一站" }).click();
  await expectStation(page, "monaco");
  await page.getByLabel("导航选择赛事", { exact: true }).selectOption("japan");
  await expectStation(page, "japan");
  await page.goBack();
  await expectStation(page, "monaco");
  await page.goBack();
  await expectStation(page, "canada");
});

for (const stations of [
  ["abu-dhabi", "azerbaijan"],
  ["hungary", "austria"],
]) {
  test(`mouse selects ${stations.join(" then ")} from Baku without leaving focus`, async ({
    page,
  }, info) => {
    test.skip(
      info.project.name === "mobile-chromium",
      "Fallback project disables WebGL",
    );
    await page.setViewportSize({ width: 1024, height: 700 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?station=azerbaijan&view=station-focus");
    const pin = (id: string) =>
      page.locator(`[data-atlas-station-label="${id}"]`);
    await expect(pin("azerbaijan")).toHaveAttribute(
      "data-atlas-visible",
      "true",
      { timeout: 30_000 },
    );
    const canvas = page.locator("canvas");
    const original = await canvas.elementHandle();
    for (const id of stations) {
      await expect(pin(id)).toHaveAttribute("data-atlas-visible", "true");
      await expect(pin(id).locator("button")).toHaveCSS(
        "pointer-events",
        "auto",
      );
      await pin(id).locator("button").click();
      await expectStation(page, id);
      await expect(pin(id)).toHaveAttribute("data-emphasis", "selected");
    }
    expect(
      await canvas.evaluate((node, first) => node === first, original),
    ).toBe(true);
  });
}

test.describe("touch on the WebGL globe", () => {
  test.use({
    viewport: { width: 393, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("tap adjacent pins in succession while the sheet stays collapsed", async ({
    page,
  }, info) => {
    test.skip(
      info.project.name === "mobile-chromium",
      "Fallback project disables WebGL",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?station=china&view=station-focus");
    const selected = page.locator(
      '[data-emphasis="selected"][data-atlas-visible="true"]',
    );
    await expect(selected).toHaveAttribute(
      "data-atlas-station-label",
      "china",
      { timeout: 30_000 },
    );
    const canvas = page.locator("canvas");
    const original = await canvas.elementHandle();
    const box = (await canvas.boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    // Compact mode draws idle pins directly in WebGL. Tap just outside each
    // pin's centre to cover finger tolerance, including near the active label.
    for (const [id, dx, dy] of [
      ["japan", 86, -21],
      ["china", -87, 16],
    ] as const) {
      await page.touchscreen.tap(cx + dx, cy + dy);
      await expectStation(page, id);
      await expect(selected).toHaveAttribute("data-atlas-station-label", id);
      await expect(page.getByTestId("race-sheet")).toHaveAttribute(
        "data-stop",
        "collapsed",
      );
    }
    await page
      .getByLabel("导航选择赛事", { exact: true })
      .selectOption("italy");
    await expect(selected).toHaveAttribute("data-atlas-station-label", "italy");
    // On this portrait viewport Monaco sits directly under Monza's usual
    // caption. The underlying pin must still be visible and receive the tap.
    const monaco = { x: cx - 20, y: cy + 28 };
    await expect
      .poll(() =>
        canvas.evaluate(
          (node, point) => node === document.elementFromPoint(point.x, point.y),
          monaco,
        ),
      )
      .toBe(true);
    await page.touchscreen.tap(monaco.x, monaco.y);
    await expectStation(page, "monaco");
    await expect(selected).toHaveAttribute(
      "data-atlas-station-label",
      "monaco",
    );
    expect(
      await canvas.evaluate((node, first) => node === first, original),
    ).toBe(true);
  });
});
