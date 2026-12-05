import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function MatchNotFound() {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
      <h1 className="text-lg font-bold text-[var(--ink-primary)]">
        Không tìm thấy trận đấu
      </h1>
      <p className="mt-2 text-sm text-[var(--ink-secondary)]">
        Trận đấu này không tồn tại hoặc chưa được đồng bộ vào hệ thống.
      </p>
      <Link
        href="/"
        className="reef-gradient-fill mt-5 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-xs transition-[opacity] duration-150 hover:opacity-90"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Về danh sách trận sắp đá</span>
      </Link>
    </div>
  );
}
