import { test, expect } from "@playwright/test";

const race = "/races/2026/abu-dhabi-gp-2026";
const data = race + "?section=data";
const session = "&session=11436";

test("one compact switcher and one inline panel survive view changes and back", async ({
  page,
}) => {
  await page.goto(data + session);
  const menu = page.getByRole("navigation", { name: "比赛数据" });
  const links = menu.getByRole("link");
  const selected = menu.locator('[aria-current="page"]');
  const panel = page.locator("[data-race-panel]");
  await expect(
    page.getByRole("heading", { name: "阿布扎比大奖赛" }),
  ).toBeVisible();
  await expect(page.locator("select[name=session]")).toHaveCount(1);
  await expect(
    page.getByRole("button", {
      name: /切换赛段|载入复盘|收藏赛事|查看赛道技术图/,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: /单站复盘|地球定位/ }),
  ).toHaveCount(0);
  await expect(links).toHaveText(["成绩", "赛控", "圈速", "天气"]);
  await expect(selected).toHaveText("成绩");
  await expect(panel).toHaveAttribute("data-race-panel", "results");

  const initial = page.viewportSize()!;
  for (const width of [320, 393, 844, initial.width]) {
    await page.setViewportSize({
      width,
      height: width === 844 ? 390 : initial.height,
    });
    const boxes = await links.evaluateAll((list) =>
      list.map((el) => {
        const { width, height, top } = el.getBoundingClientRect();
        return { width, height, top };
      }),
    );
    for (const box of boxes) {
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(Math.abs(box.width - boxes[0].width)).toBeLessThan(1);
      expect(box.top).toEqual(boxes[0].top);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(1);
  }
  const heading = await page.locator("h1").elementHandle();
  for (const [view, label] of [
    ["race-control", "赛控"],
    ["lap-analysis", "圈速"],
    ["weather", "天气"],
  ]) {
    await links.filter({ hasText: label }).click();
    await expect(page).toHaveURL(data + "&view=" + view + session);
    await expect(selected).toHaveText(label);
    await expect(panel).toHaveAttribute("data-race-panel", view);
    await expect(panel).toHaveAttribute("aria-busy", "false");
    expect(await heading!.evaluate((node) => node.isConnected)).toBe(true);
  }
  await page.getByRole("button", { name: /返回上页/ }).click();
  await expect(page).toHaveURL(data + "&view=lap-analysis" + session);
  await page.reload();
  await expect(selected).toHaveText("圈速");
  await page.getByRole("button", { name: "日程", exact: true }).click();
  await expect(page.getByRole("heading", { name: "周末赛程" })).toBeVisible();
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: "比赛数据", exact: true }).click();
  await expect(page).toHaveURL(data + "&view=lap-analysis" + session);
  await expect(selected).toHaveText("圈速");
});

test("both recap URLs display only the selected event's classification", async ({
  page,
}) => {
  await page.goto("/race-weekend?event=abu-dhabi-gp-2026" + session);
  await expect(page).toHaveURL(data + session);
  for (const href of [data, race + "?section=recap"]) {
    await page.goto(href + session);
    await expect(page.locator("[data-race-panel]")).toHaveAttribute(
      "data-race-panel",
      "results",
    );
    await expect(
      page
        .getByRole("navigation", { name: "比赛数据" })
        .getByRole("link", { name: "赛道天气" }),
    ).toHaveAttribute("href", data + "&view=weather" + session);
    await expect(
      page.getByRole("heading", {
        name: /赛会消息|最快圈对比|天气记录|单站复盘/,
      }),
    ).toHaveCount(0);
  }
});

test("unknown events do not lose their scope through data shortcuts", async ({
  page,
}) => {
  await page.goto("/weather?event=unknown&session=11436");
  await expect(page.getByText("无效赛事或赛段链接")).toBeVisible();
  await expect(page.locator("[data-race-panel]")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "比赛数据" })).toHaveCount(
    0,
  );
});
