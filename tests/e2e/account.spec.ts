import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { SMTPServer } from "smtp-server";

test.use({ trace: "off", screenshot: "off" });

async function openAccount(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-home-ready=true]")).toBeVisible();
  await page.getByRole("button", { name: "打开导航" }).click();
  await page.getByRole("link", { name: "账号", exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);
}

test("account is closed without configuration and browsing stays public", async ({
  page,
}) => {
  test.skip(
    !!process.env.ACCOUNT_ORIGIN || process.env.VERCEL_ENV === "preview",
    "Requires the default unconfigured environment",
  );
  await openAccount(page);
  await expect(
    page.getByRole("heading", { name: "账号暂不可用" }),
  ).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await page.getByRole("link", { name: "以访客身份继续浏览" }).click();
  await expect(page.locator("[data-home-ready=true]")).toBeVisible();
  await page.goto("/schedule");
  await expect(page.locator("[data-calendar-status]:visible")).toHaveCount(22);
});

test("Vercel preview uses only local examples without sending form data", async ({
  page,
}, info) => {
  test.skip(
    process.env.VERCEL_ENV !== "preview" || !!process.env.ACCOUNT_ORIGIN,
  );
  await openAccount(page);
  const posts: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST") posts.push(req.url());
  });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const input = page.getByRole("textbox");
  const sample = async (state: string) => {
    await expect(page.getByText("界面预览", { exact: true })).toBeVisible();
    expect(
      await page
        .locator("html")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
    await page.screenshot({ path: info.outputPath(state + ".png") });
  };
  await expect(input).toHaveValue("driver@example.test");
  await expect(input).not.toBeEditable();
  await sample("email");
  await click("发送验证码");
  await expect(input).toHaveValue("123456");
  await expect(input).not.toBeEditable();
  await sample("code");
  await click("验证并登录");
  await expect(page.getByRole("heading", { name: "已登录" })).toBeVisible();
  await sample("success");
  await click("退出登录");
  await click("验证码");
  await click("更换邮箱");
  await expect(input).toHaveAccessibleName("邮箱地址");
  await click("已登录");
  await page.reload();
  await expect(page.getByRole("heading", { name: "注册或登录" })).toBeVisible();
  expect(posts).toEqual([]);
  expect(
    (await page.context().cookies()).filter((c) =>
      c.name.includes("session_token"),
    ),
  ).toHaveLength(0);
});

test.describe("isolated PostgreSQL and SMTP", () => {
  test.skip(
    process.env.ACCOUNT_LOCAL_TEST !== "1",
    "Requires an isolated local test database",
  );
  test("verify before creating an account, restore the session, sign out and sign in again", async ({
    page,
  }, info) => {
    test.setTimeout(120000);
    const dbUrl = new URL(process.env.ACCOUNT_DATABASE_URL!);
    expect(dbUrl.hostname).toBe("127.0.0.1");
    expect(process.env.ACCOUNT_SMTP_HOST).toBe("127.0.0.1");
    expect(process.env.ACCOUNT_ORIGIN).toBe("http://127.0.0.1:3100");
    const db = new Pool({ connectionString: dbUrl.href });
    const email = `fan-${randomUUID().slice(0, 8)}@example.test`;
    const messages: string[] = [];
    const inbox = new SMTPServer({
      disabledCommands: ["AUTH", "STARTTLS"],
      hideSTARTTLS: true,
      onRcptTo(address, _session, done) {
        done(
          address.address === email
            ? null
            : new Error("Rejected by local inbox"),
        );
      },
      onData(stream, _session, done) {
        let raw = "";
        stream.on("data", (chunk) => {
          raw += chunk;
        });
        stream.on("end", () => {
          const body = raw
            .split(/\r?\n\r?\n/)
            .slice(1)
            .join("");
          const text = /transfer-encoding: base64/i.test(raw)
            ? Buffer.from(body, "base64").toString()
            : body.replace(/=\r?\n/g, "");
          messages.push(text.match(/\b\d{6}\b/)?.[0] ?? "");
          done();
        });
      },
    });
    const users = async () =>
      (
        await db.query(
          'select id, "emailVerified" from "user" where email=$1',
          [email],
        )
      ).rows;
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const input = page.getByRole("textbox");
    const signIn = page.getByRole("heading", { name: "已登录" });
    const shot = async (name: string) => {
      const main = page.getByRole("main");
      const sizes = await main
        .locator("a,button,input")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getBoundingClientRect().height),
        );
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
      await expect(page.locator("html")).toHaveJSProperty(
        "scrollWidth",
        page.viewportSize()!.width,
      );
      await page.screenshot({ path: info.outputPath(name + ".png") });
    };
    await new Promise<void>((resolve, reject) => {
      inbox.on("error", reject);
      inbox.listen(1025, "127.0.0.1", resolve);
    });
    try {
      await openAccount(page);
      await expect(input).toHaveAccessibleName("邮箱地址");
      await shot("entry");
      await page.emulateMedia({ reducedMotion: "reduce", contrast: "more" });
      await page.evaluate(
        () => (document.documentElement.style.fontSize = "200%"),
      );
      const overflow = await page
        .getByRole("main")
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await page.evaluate(() =>
        document.documentElement.style.removeProperty("font-size"),
      );
      await page.emulateMedia({ reducedMotion: null, contrast: null });
      await input.fill("invalid");
      await input.press("Enter");
      await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "有效的邮箱",
      );
      await input.fill("reject-" + email);
      await button("发送验证码").click();
      await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "发送失败",
      );
      await input.fill(email);
      await button("发送验证码").click();
      await expect(input).toHaveAccessibleName("验证码");
      await expect(input).toBeFocused();
      await expect(
        page.getByRole("button", { name: /秒后重发/ }),
      ).toBeDisabled();
      await shot("verify");
      expect(await users()).toHaveLength(0);
      expect(messages[0]).toHaveLength(6);
      await input.fill(messages[0] === "000000" ? "111111" : "000000");
      await input.press("Enter");
      await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "验证码有误",
      );
      expect(await users()).toHaveLength(0);
      await input.fill(messages[0]);
      await button("验证并登录").click();
      await expect(signIn).toBeVisible();
      const created = await users();
      expect(created).toHaveLength(1);
      expect(created[0].emailVerified).toBe(true);
      await page.reload();
      await expect(signIn).toBeVisible();
      await shot("success");
      const cookie = (await page.context().cookies()).find((c) =>
        c.name.includes("session_token"),
      );
      expect(cookie?.httpOnly).toBe(true);
      expect(cookie?.sameSite).toBe("Lax");
      await button("退出登录").click();
      await expect(input).toHaveAccessibleName("邮箱地址");
      await page.reload();
      await expect(input).toHaveAccessibleName("邮箱地址");
      expect(
        (
          await db.query('select id from "session" where "userId"=$1', [
            created[0].id,
          ])
        ).rowCount,
      ).toBe(0);
      await input.fill(email);
      await button("发送验证码").click();
      await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "请求过于频繁",
      );
      expect(messages).toHaveLength(1);
      await expect
        .poll(
          async () =>
            (
              await db.query(
                "select count(*)::int n from account_limit where expires>now()",
              )
            ).rows[0].n,
          { timeout: 70000, intervals: [1000] },
        )
        .toBe(0);
      await button("发送验证码").click();
      await expect(input).toHaveAccessibleName("验证码");
      expect(messages[1]).toHaveLength(6);
      await input.fill(messages[1]);
      await input.press("Enter");
      await expect(signIn).toBeVisible();
      expect(await users()).toEqual(created);
      await page.getByRole("link", { name: "返回赛事地球" }).click();
      await expect(page.locator("[data-home-ready=true]")).toBeVisible();
    } finally {
      await db.end();
      await new Promise<void>((resolve) => inbox.close(resolve));
    }
  });
});
