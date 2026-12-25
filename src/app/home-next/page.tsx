import { pageUrls } from "@/lib/site-url";

// Keep links to the original interactive preview on the same implementation.
export { default } from "../page";
export const metadata = {
  ...pageUrls("/"),
  title: "全球赛事",
  robots: { index: false, follow: false },
};
