import Link from "next/link";
import { ArrowLeft, CalendarX2 } from "lucide-react";

export default function MatchNotFound() {
  return (
    <div className="page-shell py-8">
      <div className="surface-card px-5 py-12 text-center sm:px-6">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-secondary)]">
          <CalendarX2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-[var(--ink-primary)]">
          Không tìm thấy trận đấu
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-secondary)]">
          Trận đấu này không tồn tại hoặc chưa được đồng bộ vào hệ thống.
        </p>
        <Link
          href="/"
          className="primary-cta mt-6 inline-flex min-h-11 items-center justify-center gap-2 px-5 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Về danh sách lịch đấu</span>
        </Link>
      </div>
    </div>
  );
}
