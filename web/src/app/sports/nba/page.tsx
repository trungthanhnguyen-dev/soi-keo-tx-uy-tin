import type { Metadata } from "next";
import { Calendar } from "lucide-react";
import { NbaMatchCard } from "@/components/NbaMatchCard";
import { SportStatusNotice } from "@/components/SportStatusNotice";
import {
  getNbaUpcomingMatches,
  groupSportMatchesByVietnamDate,
} from "@/lib/sport-queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Lịch thi đấu NBA | Soi Kèo TX Uy Tín",
  description:
    "Lịch thi đấu NBA theo giờ Việt Nam cùng xác suất đội thắng, kèo chấp điểm và tài/xỉu tổng điểm.",
};

export default async function NbaSchedulePage() {
  const now = new Date();
  const result = await getNbaUpcomingMatches(now);
  const grouped =
    result.status === "ok" ? groupSportMatchesByVietnamDate(result.data) : [];

  return (
    <div className="space-y-6">
      <section className="space-y-1.5">
        <h1 className="text-[22px] font-bold leading-tight tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[28px] [overflow-wrap:break-word]">
          Lịch thi đấu NBA và xác suất trước trận
        </h1>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          Xác suất đội thắng, kèo chấp công bằng và tài/xỉu tổng điểm, hiển thị
          theo giờ Việt Nam (UTC+7).
        </p>
      </section>

      {result.status !== "ok" ? (
        <SportStatusNotice
          status={result.status}
          scopeLabel="NBA"
          errorMessage={result.errorMessage}
        />
      ) : grouped.length === 0 ? (
        <SportStatusNotice
          status="empty"
          scopeLabel="NBA"
          emptyTitle="Chưa có trận NBA sắp đá"
          emptyDescription="Hiện chưa có lịch thi đấu NBA sắp tới trong cơ sở dữ liệu."
        />
      ) : (
        <div className="space-y-8">
          {grouped.map((group) => {
            const gridClasses =
              group.matches.length === 2
                ? "adaptive-group-2"
                : "grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3";

            return (
              <section key={group.dateLabel} className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                  <h2 className="inline-flex min-w-0 items-center gap-2 text-base font-bold tracking-[-0.01em] text-[var(--ink-primary)]">
                    <Calendar
                      className="h-4 w-4 shrink-0 text-[var(--accent-pitch)]"
                      aria-hidden="true"
                    />
                    <span className="[overflow-wrap:break-word]">
                      {group.dateLabel}
                    </span>
                  </h2>
                  <span className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                    {group.matches.length} trận
                  </span>
                </div>

                {group.matches.length === 1 ? (
                  <div className="adaptive-group-1">
                    <NbaMatchCard match={group.matches[0]} layout="horizontal" />
                  </div>
                ) : (
                  <div className={gridClasses}>
                    {group.matches.map((match) => (
                      <NbaMatchCard key={match.id} match={match} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
