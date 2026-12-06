import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, BarChart3, Check, X } from "lucide-react";
import {
  formatBrier,
  formatPercent,
  formatVietnamDateTime,
  getBinaryPick,
  getTop1x2Pick,
} from "@/lib/format";
import {
  computeAccuracySummary,
  getAccuracySummary,
  getEvaluatedHistory,
} from "@/lib/queries";
import { isSupabaseConfigured } from "@/lib/supabase";
import { LEAGUE_SHORT_LABELS } from "@/lib/types";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Độ chính xác mô hình | Soi Kèo TX Uy Tín",
  description:
    "Thống kê tỉ lệ đoán đúng 1X2, Tài/Xỉu 2.5, BTTS và điểm Brier trung bình trên các trận đã kết thúc.",
};

function HitBadge({ hit }: { hit: boolean | null }) {
  if (hit === true) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-hit-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-home)]">
        <Check className="h-3 w-3" aria-hidden="true" />
        <span>Đúng</span>
      </span>
    );
  }
  if (hit === false) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-miss-soft)] px-2 py-0.5 text-xs font-medium text-[var(--accent-miss)]">
        <X className="h-3 w-3" aria-hidden="true" />
        <span>Sai</span>
      </span>
    );
  }
  return <span className="text-xs text-[var(--ink-muted)]">Chưa chấm</span>;
}

export default async function AccuracyPage() {
  const configured = isSupabaseConfigured();
  const [summary, recentRows] = configured
    ? await Promise.all([getAccuracySummary(), getEvaluatedHistory(20)])
    : [computeAccuracySummary([]), []];

  const summaryCards = [
    {
      label: "Trận đã chấm",
      value: String(summary.total),
      hint: "Dự đoán đã khóa trước giờ đá",
    },
    {
      label: "Đúng 1X2",
      value: formatPercent(summary.hit1x2Rate),
      hint: "Theo cửa có xác suất cao nhất",
    },
    {
      label: "Đúng Tài/Xỉu 2.5",
      value: formatPercent(summary.hitOver25Rate),
      hint: "Ngưỡng xác suất 50%",
    },
    {
      label: "Đúng BTTS",
      value: formatPercent(summary.hitBttsRate),
      hint: "Cả 2 đội cùng ghi bàn",
    },
    {
      label: "Điểm Brier 1X2",
      value: formatBrier(summary.avgBrier1x2),
      hint: "Càng nhỏ càng sát thực tế",
    },
  ];

  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h1 className="text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl [overflow-wrap:break-word]">
          Theo dõi độ chính xác
        </h1>
        <p className="text-sm text-[var(--ink-secondary)]">
          Chấm điểm tự động các dự đoán đã khóa trước giờ bóng lăn sau khi trận
          đấu kết thúc.
        </p>
      </section>

      {!configured && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] p-4 text-sm text-[var(--accent-warn)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Chưa cấu hình kết nối Supabase</p>
            <p className="text-xs leading-relaxed">
              Tạo file <code>web/.env.local</code> với{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> và{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> để xem lịch sử chấm
              điểm.
            </p>
          </div>
        </div>
      )}

      {/* Summary Metric Cards */}
      <section
        aria-label="Tổng hợp độ chính xác"
        className="grid grid-cols-2 gap-3 sm:grid-cols-5"
      >
        {summaryCards.map((card, index) => (
          <div
            key={card.label}
            className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 ${
              index === summaryCards.length - 1 ? "col-span-2 sm:col-span-1" : ""
            }`}
          >
            <p className="whitespace-nowrap text-xs font-medium text-[var(--ink-secondary)]">
              {card.label}
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--ink-primary)] tabular-nums">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">{card.hint}</p>
          </div>
        ))}
      </section>

      {/* Recent 20 Evaluated Matches */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            20 trận chấm điểm gần nhất
          </h2>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            Hiển thị {recentRows.length} / {summary.total}
          </span>
        </div>

        {recentRows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <BarChart3
              className="mx-auto h-8 w-8 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
              Chưa có trận nào được chấm điểm
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Khi các trận đã khóa dự đoán kết thúc, kết quả đối chiếu sẽ tự
              động xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile stacked list */}
            <div className="divide-y divide-[var(--border-subtle)] sm:hidden">
              {recentRows.map(({ match, prediction }) => {
                const topPick = getTop1x2Pick(prediction);
                const overUnderPick = getBinaryPick(
                  prediction.prob_over_25,
                  "Tài",
                  "Xỉu"
                );
                const bttsPick = getBinaryPick(
                  prediction.prob_btts_yes,
                  "Có",
                  "Không"
                );
                const leagueShort =
                  LEAGUE_SHORT_LABELS[match.league_code] ?? match.league_code;
                const scoreText =
                  match.home_goals != null && match.away_goals != null
                    ? `${match.home_goals} - ${match.away_goals}`
                    : "Chưa có";

                return (
                  <div key={prediction.id} className="space-y-2.5 p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-secondary)]">
                          {leagueShort}
                        </span>
                        <span className="tabular-nums">
                          {formatVietnamDateTime(match.utc_date)}
                        </span>
                      </div>
                      <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                        {prediction.model_version}
                      </code>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <Link
                        href={`/match/${match.id}`}
                        className="min-w-0 flex-1 text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-pitch)]"
                      >
                        <span className="block truncate">
                          {match.home_team_name} vs {match.away_team_name}
                        </span>
                      </Link>
                      <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-2.5 py-1 text-sm font-bold text-[var(--ink-primary)] tabular-nums">
                        {scoreText}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs tabular-nums">
                      <div className="space-y-1">
                        <p className="text-[var(--ink-muted)]">
                          1X2 ({topPick.label} {formatPercent(topPick.prob)})
                        </p>
                        <HitBadge hit={prediction.hit_1x2} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-[var(--ink-muted)]">
                          T/X 2.5 ({overUnderPick.label}{" "}
                          {formatPercent(overUnderPick.prob)})
                        </p>
                        <HitBadge hit={prediction.hit_over_25} />
                      </div>
                      <div className="space-y-1">
                        <p className="text-[var(--ink-muted)]">
                          BTTS ({bttsPick.label} {formatPercent(bttsPick.prob)})
                        </p>
                        <HitBadge hit={prediction.hit_btts} />
                      </div>
                    </div>

                    <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                      Brier 1X2:{" "}
                      <strong className="font-semibold text-[var(--ink-primary)]">
                        {formatBrier(prediction.brier_1x2)}
                      </strong>
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-xs font-medium text-[var(--ink-secondary)]">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Trận đấu</th>
                    <th className="py-2.5 px-3 font-medium">Tỉ số</th>
                    <th className="py-2.5 px-3 font-medium">Dự đoán 1X2</th>
                    <th className="py-2.5 px-3 font-medium">Tài/Xỉu 2.5</th>
                    <th className="py-2.5 px-3 font-medium">BTTS</th>
                    <th className="py-2.5 pl-3 pr-5 text-right font-medium">
                      Brier / Mô hình
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {recentRows.map(({ match, prediction }) => {
                    const topPick = getTop1x2Pick(prediction);
                    const overUnderPick = getBinaryPick(
                      prediction.prob_over_25,
                      "Tài",
                      "Xỉu"
                    );
                    const bttsPick = getBinaryPick(
                      prediction.prob_btts_yes,
                      "Có",
                      "Không"
                    );
                    const leagueShort =
                      LEAGUE_SHORT_LABELS[match.league_code] ?? match.league_code;
                    const scoreText =
                      match.home_goals != null && match.away_goals != null
                        ? `${match.home_goals} - ${match.away_goals}`
                        : "Chưa có";

                    return (
                      <tr
                        key={prediction.id}
                        className="hover:bg-[var(--bg-page)]/60"
                      >
                        <td className="py-3 pl-5 pr-3">
                          <Link
                            href={`/match/${match.id}`}
                            className="font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-pitch)]"
                          >
                            {match.home_team_name} vs {match.away_team_name}
                          </Link>
                          <div className="mt-1 flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium text-[var(--ink-secondary)]">
                              {leagueShort}
                            </span>
                            <span>{formatVietnamDateTime(match.utc_date)}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-bold text-[var(--ink-primary)]">
                          {scoreText}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs text-[var(--ink-secondary)]">
                              {topPick.label} {formatPercent(topPick.prob)}
                            </span>
                            <HitBadge hit={prediction.hit_1x2} />
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs text-[var(--ink-secondary)]">
                              {overUnderPick.label}{" "}
                              {formatPercent(overUnderPick.prob)}
                            </span>
                            <HitBadge hit={prediction.hit_over_25} />
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs text-[var(--ink-secondary)]">
                              {bttsPick.label} {formatPercent(bttsPick.prob)}
                            </span>
                            <HitBadge hit={prediction.hit_btts} />
                          </div>
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right">
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {formatBrier(prediction.brier_1x2)}
                          </div>
                          <code className="mt-1 inline-block rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                            {prediction.model_version}
                          </code>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
