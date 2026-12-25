import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

const routes = [
  "",
  "/schedule",
  "/race-control",
  "/race-weekend",
  "/weather",
  "/drivers",
  "/standings",
  "/results",
  "/lap-analysis",
  "/project",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  return routes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1 : 0.8,
  }));
}
