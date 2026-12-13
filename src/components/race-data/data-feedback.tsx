"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import s from "./race-data.module.css";

export function DataLoading({ label = "赛段" }: { label?: string }) {
  return (
    <p className={s.loading} role="status">
      正在读取{label}…
    </p>
  );
}

export function DataUnavailable({
  failed,
  label,
}: {
  failed: boolean;
  label: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className={s.feedback} role="status">
      <p>{failed ? "暂时无法连接 OpenF1" : `该赛段暂无${label}`}</p>
      {failed && (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(() => router.refresh())}
        >
          {pending ? "正在重试…" : "重新加载"}
        </button>
      )}
    </div>
  );
}
