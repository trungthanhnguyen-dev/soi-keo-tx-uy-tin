import Link from "next/link";
import { BarChart3, Check, X } from "lucide-react";
import {
  formatBrier,
  formatExpectedScore,
  formatMae,
  formatPercent,
  formatSignedPoints,
  formatVietnamDateTime,
} from "@/lib/format";
import { isValidTwoWayProbabilities, toNbaUrlId } from "@/lib/sport-queries";
import type {
  NbaAccuracySummary,
  NbaEvaluatedMatchRow,
} from "@/lib/sport-types";

interface NbaAccuracySectionProps {
  summary: NbaAccuracySummary;
  recentRows: NbaEvaluatedMatchRow[];
}

function HitBadge({ hit }: { hit: boolean | null }) {
  if (hit === true) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-hit-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-pitch)]">
        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Đúng</span>
      </span>
    );
  }
  if (hit === false) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-miss-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-miss)]">
        <X className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Sai</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
      Chưa chấm
    </span>
  );
}

function formatOvertimeLabel(periods: number | null): string | null {
  if (periods == null || !Number.isInteger(periods) || periods <= 4) {
    return null;
  }
  const extra = periods - 4;
  return extra > 1 ? `${extra}OT` : "OT";
}

export function NbaAccuracySection({
  summary,
  recentRows,
}: NbaAccuracySectionProps) {
  const summaryCards = [
    {
      label: "Trận đã chấm",
      value: String(summary.total),
      hint: "Dự đoán đã khóa trước giờ bóng ném",
    },
    {
      label: "Đúng đội thắng",
      value: formatPercent(summary.hitWinnerRate),
      hint: "Theo cửa có xác suất cao hơn",
    },
    {
      label: "Điểm Brier",
      value: formatBrier(summary.avgBrierWinner),
      hint: "50/50 là 0.500, càng nhỏ càng sát",
    },
    {
      label: "Sai số hiệu số (MAE)",
      value: formatMae(summary.avgMarginError),
      hint: "Độ lệch chênh lệch điểm trung bình",
    },
    {
      label: "Sai số tổng điểm (MAE)",
      value: formatMae(summary.avgTotalError),
      hint: "Độ lệch tổng điểm trung bình",
    },
  ];

  return (
    <div className="space-y-6">
      <section
        aria-label="Tổng hợp độ chính xác NBA"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5"
      >
        {summaryCards.map((card, index) => (
          <div
            key={card.label}
            className={`flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 ${
              index === summaryCards.length - 1
                ? "col-span-2 md:col-span-2 lg:col-span-1"
                : ""
            }`}
          >
            <p className="text-xs font-medium text-[var(--ink-secondary)] [overflow-wrap:break-word]">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-primary)] tabular-nums">
              {card.value}
            </p>
            <p className="mt-auto pt-1.5 text-xs leading-snug text-[var(--ink-muted)]">
              {card.hint}
            </p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3.5 sm:px-5">
          <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
            20 trận NBA chấm điểm gần nhất
          </h2>
          <span className="text-xs font-medium text-[var(--ink-muted)] tabular-nums">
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
              Chưa có trận NBA nào được chấm điểm
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Khi các trận đã khóa dự đoán kết thúc, kết quả đối chiếu sẽ tự
              động xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile & tablet cards (< lg) */}
            <div className="divide-y divide-[var(--border-subtle)] lg:hidden">
              {recentRows.map(({ match, prediction }) => {
                const markets = prediction.markets;
                const evalDetails = prediction.evaluation_details;
                const probHome = markets?.moneyline?.prob_home ?? prediction.prob_home;
                const probAway = markets?.moneyline?.prob_away ?? prediction.prob_away;
                const hasValidWinner = isValidTwoWayProbabilities(probHome, probAway);
                const homeShort = match.home_team_short?.trim() || "Chủ";
                const awayShort = match.away_team_short?.trim() || "Khách";
                const winnerLabel = hasValidWinner
                  ? probHome >= probAway
                    ? `${homeShort} ${formatPercent(probHome)}`
                    : `${awayShort} ${formatPercent(probAway)}`
                  : "Chưa hợp lệ";
                const scoreText =
                  match.home_score != null && match.away_score != null
                    ? `${match.home_score} – ${match.away_score}`
                    : "Chưa có";
                const otLabel = formatOvertimeLabel(match.periods);

                return (
                  <article key={prediction.id} className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-secondary)]">
                          NBA
                        </span>
                        <span className="tabular-nums">
                          {formatVietnamDateTime(match.utc_date)}
                        </span>
                        {otLabel && (
                          <span className="rounded bg-[var(--accent-pitch-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-pitch)]">
                            {otLabel}
                          </span>
                        )}
                      </div>
                      <code className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                        {prediction.model_version}
                      </code>
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/sports/nba/${toNbaUrlId(match.id)}`}
                        className="inline-flex min-h-11 min-w-0 flex-1 items-center rounded-lg text-sm font-bold leading-snug text-[var(--ink-primary)] transition-[color] duration-150 hover:text-[var(--accent-pitch)] sm:text-[15px] [overflow-wrap:break-word]"
                      >
                        {match.home_team_name} vs {match.away_team_name}
                      </Link>
                      <span className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-sm font-bold text-[var(--ink-primary)] tabular-nums">
                        {scoreText}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs tabular-nums">
                      <div className="space-y-1.5">
                        <p className="text-[var(--ink-muted)]">Đội thắng</p>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {winnerLabel}
                        </p>
                        <HitBadge hit={prediction.hit_winner} />
                      </div>

                      <div className="space-y-1.5 text-right">
                        <p className="text-[var(--ink-muted)]">Điểm Brier</p>
                        <p className="text-sm font-bold text-[var(--ink-primary)]">
                          {formatBrier(prediction.brier_winner)}
                        </p>
                      </div>

                      <div className="space-y-0.5">
                        <p className="text-[var(--ink-muted)]">
                          Hiệu số (Dự đoán / Thực tế)
                        </p>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {formatSignedPoints(markets?.expected_margin)} /{" "}
                          {formatSignedPoints(evalDetails?.actual_margin)}
                        </p>
                        <p className="text-[var(--ink-secondary)]">
                          Lệch: {formatMae(evalDetails?.margin_error)}
                        </p>
                      </div>

                      <div className="space-y-0.5 text-right">
                        <p className="text-[var(--ink-muted)]">
                          Tổng điểm (Dự đoán / Thực tế)
                        </p>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {formatExpectedScore(markets?.expected_total)} /{" "}
                          {evalDetails?.actual_total != null
                            ? String(evalDetails.actual_total)
                            : "—"}
                        </p>
                        <p className="text-[var(--ink-secondary)]">
                          Lệch: {formatMae(evalDetails?.total_error)}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop table (lg+) */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-secondary)]">
                    <th className="py-3 pl-5 pr-3 font-semibold">Trận đấu</th>
                    <th className="px-3 py-3 font-semibold">Tỉ số</th>
                    <th className="px-3 py-3 font-semibold">Đội thắng</th>
                    <th className="px-3 py-3 font-semibold">Hiệu số</th>
                    <th className="px-3 py-3 font-semibold">Tổng điểm</th>
                    <th className="py-3 pl-3 pr-5 text-right font-semibold">
                      Brier / Mô hình
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {recentRows.map(({ match, prediction }) => {
                    const markets = prediction.markets;
                    const evalDetails = prediction.evaluation_details;
                    const probHome =
                      markets?.moneyline?.prob_home ?? prediction.prob_home;
                    const probAway =
                      markets?.moneyline?.prob_away ?? prediction.prob_away;
                    const hasValidWinner = isValidTwoWayProbabilities(
                      probHome,
                      probAway
                    );
                    const homeShort = match.home_team_short?.trim() || "Chủ";
                    const awayShort = match.away_team_short?.trim() || "Khách";
                    const winnerLabel = hasValidWinner
                      ? probHome >= probAway
                        ? `${homeShort} ${formatPercent(probHome)}`
                        : `${awayShort} ${formatPercent(probAway)}`
                      : "Chưa hợp lệ";
                    const scoreText =
                      match.home_score != null && match.away_score != null
                        ? `${match.home_score} – ${match.away_score}`
                        : "Chưa có";
                    const otLabel = formatOvertimeLabel(match.periods);

                    return (
                      <tr
                        key={prediction.id}
                        className="transition-[background-color] duration-150 hover:bg-[var(--bg-subtle)]/50"
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <Link
                            href={`/sports/nba/${toNbaUrlId(match.id)}`}
                            className="font-bold text-[var(--ink-primary)] transition-[color] duration-150 hover:text-[var(--accent-pitch)] [overflow-wrap:break-word]"
                          >
                            {match.home_team_name} vs {match.away_team_name}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                            <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium text-[var(--ink-secondary)]">
                              NBA
                            </span>
                            <span>{formatVietnamDateTime(match.utc_date)}</span>
                            {otLabel && (
                              <span className="rounded bg-[var(--accent-pitch-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-pitch)]">
                                {otLabel}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 font-bold text-[var(--ink-primary)]">
                          {scoreText}
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex flex-col items-start gap-1.5">
                            <span className="text-xs font-medium text-[var(--ink-secondary)]">
                              {winnerLabel}
                            </span>
                            <HitBadge hit={prediction.hit_winner} />
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-xs">
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {formatSignedPoints(markets?.expected_margin)} vs{" "}
                            {formatSignedPoints(evalDetails?.actual_margin)}
                          </div>
                          <div className="mt-0.5 text-[var(--ink-secondary)]">
                            Lệch {formatMae(evalDetails?.margin_error)}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-xs">
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {formatExpectedScore(markets?.expected_total)} vs{" "}
                            {evalDetails?.actual_total != null
                              ? String(evalDetails.actual_total)
                              : "—"}
                          </div>
                          <div className="mt-0.5 text-[var(--ink-secondary)]">
                            Lệch {formatMae(evalDetails?.total_error)}
                          </div>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right">
                          <div className="font-bold text-[var(--ink-primary)]">
                            {formatBrier(prediction.brier_winner)}
                          </div>
                          <code className="mt-1 inline-block rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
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
