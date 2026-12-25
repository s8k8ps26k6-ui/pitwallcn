import type { Metadata } from "next";

export const siteUrl = "https://pitwallcn.vercel.app";

// Next resolves "./" against the current pathname, excluding filters and sessions.
// Only override it for an alias or a query that selects different content.
export function pageUrls(path = "./") {
  return {
    alternates: { canonical: path },
    openGraph: {
      title: "LAPMETRY | 中文 F1 数据指挥台",
      description: "LAPMETRY — F1 Race Data Command Center。",
      url: path,
      siteName: "LAPMETRY",
      locale: "zh_CN",
      type: "website",
    },
  } satisfies Metadata;
}
