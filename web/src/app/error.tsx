"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: ErrorPageProps) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-12 text-center sm:px-6">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-miss-soft)] text-[var(--accent-miss)]">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-lg font-bold text-[var(--ink-primary)]">
        Không thể tải dữ liệu lúc này
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-secondary)]">
        Kết nối tới Supabase đang tạm gián đoạn hoặc bị lỗi truy vấn. Hãy thử
        tải lại sau vài giây.
      </p>
      {error?.message && (
        <p className="mx-auto mt-2 max-w-md text-xs text-[var(--ink-muted)] [overflow-wrap:break-word]">
          Chi tiết: {error.message}
        </p>
      )}
      <button
        type="button"
        onClick={() => reset()}
        className="reef-gradient-fill mt-6 inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-xs transition-[opacity] duration-150 hover:opacity-90"
      >
        <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Thử tải lại</span>
      </button>
    </div>
  );
}
