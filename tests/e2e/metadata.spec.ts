import { expect, test } from "@playwright/test";

const origin = "https://pitwallcn.vercel.app";

test("robots and the existing sitemap entries use the primary origin", async ({ request }) => {
  const robots = await request.get("/robots.txt", { maxRedirects: 0 });
  expect(robots.status()).toBe(200);
  expect((await robots.text()).trim()).toBe(
    `User-Agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml`,
  );
  const sitemap = await request.get("/sitemap.xml", { maxRedirects: 0 });
  expect(sitemap.status()).toBe(200);
  const locations = Array.from((await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
  const paths = [
    "", "/schedule", "/race-control", "/race-weekend", "/weather",
    "/drivers", "/standings", "/results", "/lap-analysis", "/project",
  ];
  expect(locations.sort()).toEqual(paths.map(path => origin + path).sort());
});

test("the initial head identifies the page and season without navigation state", async ({ request, page }, info) => {
  const userAgent = info.project.name === "desktop-chromium"
    ? "Googlebot/2.1"
    : await page.evaluate(() => navigator.userAgent);
  const preview = "/schedule?season=2027";
  const race = "/races/2027/china-gp-2027";
  const archive = "/races/2026/china-gp-2026";
  for (const [path, canonical] of [
    ["/?station=japan&view=station-focus", ""],
    ["/project", "/project"],
    ["/schedule?season=2026&event=china-gp-2026", "/schedule"],
    [preview + "&format=sprint", preview],
    ["/schedule?event=china-gp-2027", preview],
    [race + "?section=data&session=11436", race],
    [archive + "?section=schedule", archive],
    ["/home-next", ""],
  ]) {
    // Check both an ordinary browser and a crawler before hydration.
    const response = await request.get(path, {
      headers: { "User-Agent": userAgent },
      maxRedirects: 0,
    });
    expect(response.status(), path).toBe(200);
    const tags = await page.evaluate(html => {
      const { head } = new DOMParser().parseFromString(html, "text/html");
      return {
        canonical: Array.from(head.querySelectorAll('link[rel="canonical"]'), el => el.getAttribute("href")),
        openGraph: Array.from(head.querySelectorAll('meta[property="og:url"]'), el => el.getAttribute("content")),
        robots: head.querySelector('meta[name="robots"]')?.getAttribute("content"),
      };
    }, await response.text());
    expect(tags, path).toEqual({
      canonical: [origin + canonical],
      openGraph: [origin + canonical],
      robots: path === "/home-next" ? "noindex, nofollow" : "index, follow",
    });
  }
});
