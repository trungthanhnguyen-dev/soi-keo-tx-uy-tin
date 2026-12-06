"use client";

import { AlertCircle, RefreshCw } from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: ErrorPageProps) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center">
      <AlertCircle
        className="mx-auto h-8 w-8 text-[var(--accent-miss)]"
        aria-hidden="true"
      />
      <h1 className="mt-3 text-base font-bold text-[var(--ink-primary)]">
        Không thể tải dữ liệu lúc này
      </h1>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--ink-secondary)]">
        Kết nối tới Supabase đang tạm gián đoạn hoặc bị lỗi truy vấn. Hãy thử
        tải lại sau vài giây.
      </p>
      {error?.message && (
        <p className="mx-auto mt-2 max-w-md truncate text-xs text-[var(--ink-muted)]">
          Chi tiết: {error.message}
        </p>
      )}
      <button
        type="button"
        onClick={() => reset()}
        className="reef-gradient-fill mt-5 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-xs transition-[opacity] duration-150 hover:opacity-90"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        <span>Thử tải lại</span>
      </button>
    </div>
  );
}
