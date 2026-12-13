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

for (const { stations, viaEurope } of [
  { stations: ["abu-dhabi", "azerbaijan"], viaEurope: false },
  { stations: ["hungary", "austria"], viaEurope: true },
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
    await expect(page.locator('[data-atlas-region="EUROPE"]')).toHaveCount(0);
    if (viaEurope) {
      await page.getByRole("button", { name: "欧洲", exact: true }).click();
      await expect(page.locator("main")).toHaveAttribute(
        "data-view",
        "europe-focus",
      );
      await expect(page.locator("main")).toHaveAttribute(
        "data-selected-event",
        "azerbaijan",
      );
      await expect(
        page.locator('[data-atlas-target="europe-season"]'),
      ).toHaveCount(0);
    }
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

test("dragging the globe exposes one Europe entry which expands and regroups with zoom", async ({
  page,
}, info) => {
  test.skip(
    info.project.name === "mobile-chromium",
    "Fallback project disables WebGL",
  );
  await page.setViewportSize({ width: 960, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?station=azerbaijan&view=global");
  const canvas = page.locator("canvas");
  const home = page.locator("main");
  const europe = page.locator('[data-atlas-target="europe-season"]');
  const stations = page.locator('[data-atlas-region="EUROPE"]');
  await expect(
    page.locator('[data-atlas-station-label="azerbaijan"]'),
  ).toHaveAttribute("data-atlas-visible", "true", { timeout: 30000 });
  await expect(stations).toHaveCount(0);
  await expect(europe).toHaveCount(0);
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y + 80);
  await page.mouse.down();
  await page.mouse.move(x + 88, y + 80, { steps: 4 });
  await page.mouse.up();
  await expect(europe).toHaveCount(1);
  await expect(europe).toBeVisible();
  await expect(stations).toHaveCount(0);
  await europe.click();
  await expect(home).toHaveAttribute("data-view", "europe-focus");
  await expect(home).toHaveAttribute("data-selected-event", "azerbaijan");
  await expect(europe).toHaveCount(0);
  await expect(
    page.locator('[data-atlas-station-label="italy"]'),
  ).toHaveAttribute("data-atlas-visible", "true");
  await page.mouse.move(x + 135, y + 110);
  for (let i = 0; i < 9; i++) await page.mouse.wheel(0, 120);
  await expect(europe).toBeVisible();
  await expect(stations).toHaveCount(0);
  await expect(home).toHaveAttribute("data-selected-event", "azerbaijan");
});

test.describe("touch on the WebGL globe", () => {
  test.use({
    viewport: { width: 393, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("the Europe control zooms in before tapping a circuit on the mobile map", async ({
    page,
  }, info) => {
    test.skip(
      info.project.name === "mobile-chromium",
      "Fallback project disables WebGL",
    );
    await page.goto("/?station=japan&view=station-focus");
    await expect(
      page.locator('[data-atlas-station-label="japan"]'),
    ).toHaveAttribute("data-atlas-visible", "true", { timeout: 30000 });
    const canvas = page.locator("canvas");
    const original = await canvas.elementHandle();
    await page.getByRole("button", { name: "欧洲", exact: true }).tap();
    await expect(page.locator("main")).toHaveAttribute(
      "data-view",
      "europe-focus",
    );
    await expect(page.locator("main")).toHaveAttribute(
      "data-selected-event",
      "japan",
    );
    await expect(page).toHaveURL(/station=japan&view=europe-focus$/);
    await expect(
      page.locator('[data-atlas-target="europe-season"]'),
    ).toHaveCount(0);
    // At the European close-up, Monaco projects just below the center.
    const box = (await canvas.boundingBox())!;
    await page.touchscreen.tap(
      box.x + box.width / 2 + 9,
      box.y + box.height / 2 + 44,
    );
    await expectStation(page, "monaco");
    await expect(page.getByTestId("race-sheet")).toHaveAttribute(
      "data-stop",
      "collapsed",
    );
    expect(
      await canvas.evaluate((node, first) => node === first, original),
    ).toBe(true);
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
