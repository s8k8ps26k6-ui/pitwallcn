"use client";

import { RouteErrorState } from "@/components/route-error-state";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorState
      description="暂时无法取得页面数据。请稍后重试，或返回赛历选择其他赛事。"
      error={error}
      reset={reset}
      title="页面加载失败"
    />
  );
}
