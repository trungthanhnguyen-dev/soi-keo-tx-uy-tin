import { AlertCircle, Calendar, Database } from "lucide-react";
import type { SportQueryStatus } from "@/lib/sport-types";

interface SportStatusNoticeProps {
  status: Exclude<SportQueryStatus, "ok"> | "empty";
  scopeLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  errorMessage?: string;
}

export function SportStatusNotice({
  status,
  scopeLabel = "NBA",
  emptyTitle = "Chưa có trận sắp đá",
  emptyDescription = "Hiện chưa có lịch thi đấu sắp tới trong cơ sở dữ liệu.",
  errorMessage,
}: SportStatusNoticeProps) {
  if (status === "unconfigured") {
    return (
      <div
        role="status"
        className="cobalt-card flex items-start gap-3 border border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] p-4 text-sm text-[var(--accent-warn)]"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">Chưa cấu hình kết nối Supabase</p>
          <p className="text-xs leading-relaxed">
            Tạo file <code>web/.env.local</code> với{" "}
            <code>NEXT_PUBLIC_SUPABASE_URL</code> và{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> để tải dữ liệu{" "}
            {scopeLabel}.
          </p>
        </div>
      </div>
    );
  }

  if (status === "schema_missing") {
    return (
      <div
        role="status"
        className="cobalt-card flex items-start gap-3 border border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] p-5 text-sm text-[var(--accent-warn)]"
      >
        <Database className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="space-y-1.5">
          <p className="font-semibold">
            Dữ liệu {scopeLabel} chưa được cung cấp
          </p>
          <p className="text-xs leading-relaxed">
            Các bảng đa bộ môn (<code>sport_leagues</code>,{" "}
            <code>sport_matches</code>, <code>sport_predictions</code>) chưa
            được khởi tạo trên Supabase hoặc chưa mở quyền đọc. Dữ liệu bóng đá
            vẫn hoạt động bình thường.
          </p>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        role="alert"
        className="cobalt-card flex items-start gap-3 border border-[var(--border-subtle)] bg-[var(--accent-miss-soft)] p-5 text-sm text-[var(--accent-miss)]"
      >
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="space-y-1.5">
          <p className="font-semibold">
            Không thể tải dữ liệu {scopeLabel} lúc này
          </p>
          <p className="text-xs leading-relaxed">
            Kết nối tới Supabase đang tạm gián đoạn hoặc truy vấn gặp lỗi. Hãy
            thử tải lại sau.
          </p>
          {errorMessage && (
            <p className="text-xs opacity-90 [overflow-wrap:break-word]">
              Chi tiết: {errorMessage}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="cobalt-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
      <Calendar
        className="mx-auto h-8 w-8 text-[var(--ink-muted)]"
        aria-hidden="true"
      />
      <h2 className="mt-3 text-base font-semibold text-[var(--ink-primary)]">
        {emptyTitle}
      </h2>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        {emptyDescription}
      </p>
    </div>
  );
}
