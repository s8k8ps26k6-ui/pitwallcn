import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

export function predictionDeployment() {
  const target = process.env.VERCEL_ENV;
  if (target === "production" || target === "preview") return target;
  if (process.env.VERCEL || target) return "unsupported";
  return "local";
}

// The page and its polling endpoint must independently check the same grant.
// No Vercel identity header, URL parameter or archive credential grants access.
export function canViewPrediction(headers: Headers) {
  const deployment = predictionDeployment();
  const supplied = headers.get("x-prediction-access") ?? "";
  if (deployment === "local") {
    const key = process.env.PREDICTION_PREVIEW_KEY;
    return (
      process.env.PREDICTION_ENV === "private-test" &&
      !!key &&
      key.length >= 32 &&
      Buffer.byteLength(supplied) === Buffer.byteLength(key) &&
      timingSafeEqual(Buffer.from(key), Buffer.from(supplied))
    );
  }
  if (deployment === "unsupported" || process.env.PREDICTION_ENABLED !== "1")
    return false;
  const digest = process.env.PREDICTION_VIEWER_SHA256 ?? "";
  if (!/^[a-f0-9]{64}$/.test(digest) || !/^[a-f0-9]{64}$/.test(supplied))
    return false;
  return timingSafeEqual(
    createHash("sha256").update(supplied).digest(),
    Buffer.from(digest, "hex"),
  );
}
