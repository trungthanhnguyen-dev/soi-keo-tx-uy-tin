import Link from "next/link";
import { ArrowLeft, CalendarX2 } from "lucide-react";

export default function NbaMatchNotFound() {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-12 text-center sm:px-6">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--ink-muted)]">
        <CalendarX2 className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-lg font-bold text-[var(--ink-primary)]">
        Không tìm thấy trận đấu NBA
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-secondary)]">
        Trận đấu NBA này không tồn tại hoặc chưa được đồng bộ vào hệ thống.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/sports/nba"
          className="reef-gradient-fill inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-xs transition-[opacity] duration-150 hover:opacity-90"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Về lịch đấu NBA</span>
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 text-sm font-medium text-[var(--ink-primary)] transition-[border-color] duration-150 hover:border-[var(--border-strong)]"
        >
          Xem bóng đá
        </Link>
      </div>
    </div>
  );
}
