import "server-only";
import { timingSafeEqual } from "node:crypto";
export function privatePreview(headers: Headers) {
  const key = process.env.PREDICTION_PREVIEW_KEY;
  const supplied = Buffer.from(headers.get("x-prediction-access") ?? "");
  return (
    !process.env.VERCEL &&
    process.env.PREDICTION_ENV === "private-test" &&
    !!key &&
    key.length >= 32 &&
    supplied.length === Buffer.byteLength(key) &&
    timingSafeEqual(Buffer.from(key), supplied)
  );
}
