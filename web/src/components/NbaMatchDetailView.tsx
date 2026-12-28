import Link from "next/link";
import { ArrowLeft, Calendar, Clock, Lock } from "lucide-react";
import { TeamCrest } from "@/components/TeamCrest";
import { TwoWayProbabilityBar } from "@/components/TwoWayProbabilityBar";
import {
  formatExpectedScore,
  formatFairOdds,
  formatPercent,
  formatSpreadLine,
  formatVietnamDateGroup,
  formatVietnamDateTime,
  formatVietnamTime,
} from "@/lib/format";
import { isValidTwoWayProbabilities } from "@/lib/sport-queries";
import type { NbaMatchWithPrediction } from "@/lib/sport-types";

interface NbaMatchDetailViewProps {
  match: NbaMatchWithPrediction;
}

function formatStageLabel(stage: string | null): string | null {
  if (stage === "PLAY_IN") return "Play-In";
  if (stage === "PLAYOFFS") return "Playoffs";
  if (stage === "REGULAR") return "Mùa giải chính";
  return null;
}

function formatOvertimeLabel(periods: number | null): string | null {
  if (periods == null || !Number.isInteger(periods) || periods <= 4) {
    return null;
  }
  const extra = periods - 4;
  return extra > 1 ? `${extra}OT` : "OT";
}

function isAnchorLine(line: number, anchor: number): boolean {
  return Math.abs(line - anchor) < 0.001;
}

export function NbaMatchDetailView({ match }: NbaMatchDetailViewProps) {
  const { prediction } = match;
  const markets = prediction?.markets ?? null;
  const context = markets?.context ?? null;
  const stageLabel = formatStageLabel(match.stage);
  const overtimeLabel = formatOvertimeLabel(match.periods);
  const isNeutral = match.neutral_site === true || context?.neutral_site === true;
  const isFinished =
    match.status === "FINISHED" &&
    match.home_score != null &&
    match.away_score != null;
  const homeShort = match.home_team_short?.trim() || "Chủ";
  const awayShort = match.away_team_short?.trim() || "Khách";

  const probHome = markets?.moneyline?.prob_home ?? prediction?.prob_home;
  const probAway = markets?.moneyline?.prob_away ?? prediction?.prob_away;
  const hasValidMoneyline =
    prediction !== null && isValidTwoWayProbabilities(probHome, probAway);

  const spread = markets?.spread ?? null;
  const total = markets?.total ?? null;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/sports/nba"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--ink-secondary)] transition-[background-color,border-color,color] duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại NBA</span>
        </Link>

        <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-[var(--ink-secondary)]">
          <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--ink-primary)]">
            NBA
          </span>
          {stageLabel && (
            <span className="font-medium text-[var(--ink-muted)]">
              {stageLabel}
            </span>
          )}
          {isNeutral && (
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--ink-primary)]">
              Sân trung lập
            </span>
          )}
        </div>
      </div>

      {/* Match Header */}
      <section className="cobalt-card overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div
          className="relative bg-[#091624] bg-cover bg-center px-3 py-5 text-[#F6F9FF] sm:px-6 sm:py-7"
          style={{ backgroundImage: "var(--hero-overlay)" }}
        >
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-[#E5EDF7] sm:text-[13px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F6F9FF] tabular-nums">
              <Clock
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: "var(--hero-accent)" }}
                aria-hidden="true"
              />
              {formatVietnamTime(match.utc_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1]" aria-hidden="true" />
              {formatVietnamDateGroup(match.utc_date)}
            </span>
            {isNeutral && (
              <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[#F6F9FF]">
                Sân trung lập
              </span>
            )}
          </div>

          {/* Stack kickoff/score above team columns below 360px */}
          <div className="relative z-10 mt-5 grid grid-cols-2 items-start gap-x-3 gap-y-4 min-[360px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[360px]:items-center sm:mt-6 sm:gap-x-6">
            <div className="col-span-2 flex flex-col items-center justify-center gap-1 text-center min-[360px]:col-span-1 min-[360px]:order-2 min-[360px]:px-2">
              {isFinished ? (
                <>
                  <span className="text-2xl font-bold leading-none tracking-tight text-[#F6F9FF] tabular-nums sm:text-4xl">
                    {match.home_score} – {match.away_score}
                  </span>
                  <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                    <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[#E5EDF7]">
                      Kết thúc
                    </span>
                    {overtimeLabel && (
                      <span
                        className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: "var(--hero-ot-bg)",
                          borderColor: "var(--hero-ot-border)",
                          color: "var(--hero-ot-ink)",
                        }}
                      >
                        {overtimeLabel}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <span className="text-xl font-bold leading-none tracking-tight text-[#F6F9FF] tabular-nums sm:text-3xl">
                    {formatVietnamTime(match.utc_date)}
                  </span>
                  <span className="mt-0.5 text-xs font-medium text-[#CBD5E1] tabular-nums">
                    {formatVietnamDateTime(match.utc_date).split(" ")[0] ?? "—"}
                  </span>
                </>
              )}
            </div>

            <div className="flex min-w-0 flex-col items-center gap-2 text-center min-[360px]:order-1">
              <TeamCrest
                name={match.home_team_name}
                src={match.home_team_crest}
                size="lg"
                tone="overlay"
              />
              <h1 className="max-w-full text-[14px] font-bold leading-snug text-[#F6F9FF] sm:text-lg [overflow-wrap:break-word]">
                {match.home_team_name}
              </h1>
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-[#CBD5E1]">
                <span>{isNeutral ? "Đội nhà (lịch)" : "Chủ nhà"}</span>
                {context?.home_rest_days != null && (
                  <span>· Nghỉ {context.home_rest_days} ngày</span>
                )}
                {context?.home_b2b && (
                  <span className="rounded bg-[#302617] px-1.5 py-0.5 text-[11px] font-semibold text-[#F2BE63]">
                    B2B
                  </span>
                )}
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center gap-2 text-center min-[360px]:order-3">
              <TeamCrest
                name={match.away_team_name}
                src={match.away_team_crest}
                size="lg"
                tone="overlay"
              />
              <p className="max-w-full text-[14px] font-bold leading-snug text-[#F6F9FF] sm:text-lg [overflow-wrap:break-word]">
                {match.away_team_name}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-[#CBD5E1]">
                <span>{isNeutral ? "Đội khách (lịch)" : "Đội khách"}</span>
                {context?.away_rest_days != null && (
                  <span>· Nghỉ {context.away_rest_days} ngày</span>
                )}
                {context?.away_b2b && (
                  <span className="rounded bg-[#302617] px-1.5 py-0.5 text-[11px] font-semibold text-[#F2BE63]">
                    B2B
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {prediction && (
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 text-sm tabular-nums sm:px-6">
            <span>
              <span className="text-[var(--ink-secondary)]">Điểm kỳ vọng: </span>
              <strong className="font-bold text-[var(--ink-primary)]">
                {formatExpectedScore(prediction.expected_home_score)} –{" "}
                {formatExpectedScore(prediction.expected_away_score)}
              </strong>
            </span>
            {markets?.expected_total != null && (
              <span>
                <span className="text-[var(--ink-secondary)]">Tổng: </span>
                <strong className="font-bold text-[var(--ink-primary)]">
                  {formatExpectedScore(markets.expected_total)}
                </strong>
              </span>
            )}
            {markets?.expected_pace != null && (
              <span>
                <span className="text-[var(--ink-secondary)]">Pace: </span>
                <strong className="font-bold text-[var(--ink-primary)]">
                  ~{formatExpectedScore(markets.expected_pace)}
                </strong>
              </span>
            )}
          </div>
        )}
      </section>

      {!prediction ? (
        <section className="cobalt-card border border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] px-5 py-8 text-center text-[var(--accent-warn)]">
          <h2 className="text-base font-semibold">
            Đang chờ cập nhật xác suất
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed">
            Mô hình chưa sinh dự đoán trước trận cho cặp đấu NBA này. Hệ thống
            tự động cập nhật lúc 07:00 và 20:30 giờ Việt Nam.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {/* 1. Moneyline (2-way) */}
          <section className="cobalt-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
              Đội thắng (Moneyline)
            </h2>

            {hasValidMoneyline ? (
              <>
                <div className="mt-4">
                  <TwoWayProbabilityBar
                    homeLabel={homeShort}
                    awayLabel={awayShort}
                    probHome={probHome as number}
                    probAway={probAway as number}
                  />
                </div>

                <div className="mt-4 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] text-sm tabular-nums">
                  {[
                    {
                      label: `${match.home_team_name} thắng`,
                      dotClass: "bg-[var(--bar-home)]",
                      prob: probHome as number,
                    },
                    {
                      label: `${match.away_team_name} thắng`,
                      dotClass: "bg-[var(--bar-away)]",
                      prob: probAway as number,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${row.dotClass}`}
                        />
                        <span className="min-w-0 font-medium leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                          {row.label}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-baseline justify-between gap-4 pl-5 sm:justify-end sm:pl-0">
                        <span className="w-16 font-bold text-[var(--ink-primary)] sm:text-right">
                          {formatPercent(row.prob)}
                        </span>
                        <span className="min-w-28 whitespace-nowrap text-right text-xs text-[var(--ink-secondary)]">
                          Fair Odds:{" "}
                          <strong className="text-sm font-bold text-[var(--ink-primary)]">
                            {formatFairOdds(row.prob)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="mt-3 rounded-xl bg-[var(--accent-warn-soft)] px-4 py-3 text-sm font-medium text-[var(--accent-warn)]">
                Chưa có xác suất đội thắng hợp lệ
              </div>
            )}
          </section>

          {/* 2 & 3. Point Spread & Totals */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Point Spread */}
            <section className="cobalt-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                  Kèo chấp điểm (Spread)
                </h2>
                {spread && (
                  <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
                    Chấp công bằng:{" "}
                    <strong className="font-bold text-[var(--ink-primary)]">
                      {homeShort} {formatSpreadLine(spread.fair_home_line)}
                    </strong>
                  </p>
                )}
              </div>

              {spread ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-left text-xs font-medium text-[var(--ink-muted)]">
                        <th className="py-2 pr-2 font-medium">Mốc chấp</th>
                        <th className="px-2 py-2 text-right font-medium">
                          {homeShort}
                        </th>
                        <th className="py-2 pl-2 text-right font-medium">
                          {awayShort}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {spread.lines.map((line) => {
                        const isAnchor = isAnchorLine(
                          line.home_line,
                          spread.anchor_home_line
                        );
                        const awayLine = -line.home_line;
                        return (
                          <tr
                            key={line.home_line}
                            className={
                              isAnchor ? "bg-[var(--accent-pitch-soft)]" : undefined
                            }
                          >
                            <td className="py-2.5 pr-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-[var(--ink-primary)]">
                                  {homeShort} {formatSpreadLine(line.home_line)}
                                </span>
                                {isAnchor && (
                                  <span className="rounded bg-[var(--accent-pitch)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--bg-surface)]">
                                    Trung tâm
                                  </span>
                                )}
                              </div>
                              <span className="block text-xs text-[var(--ink-secondary)]">
                                {awayShort} {formatSpreadLine(awayLine)}
                              </span>
                            </td>
                            <td className="px-2 py-2.5 text-right">
                              <span className="block font-bold text-[var(--ink-primary)]">
                                {formatPercent(line.prob_home_cover)}
                              </span>
                              <span className="block text-xs text-[var(--ink-secondary)]">
                                ({formatFairOdds(line.prob_home_cover)})
                              </span>
                            </td>
                            <td className="py-2.5 pl-2 text-right">
                              <span className="block font-bold text-[var(--ink-primary)]">
                                {formatPercent(line.prob_away_cover)}
                              </span>
                              <span className="block text-xs text-[var(--ink-secondary)]">
                                ({formatFairOdds(line.prob_away_cover)})
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-3 rounded-xl bg-[var(--accent-warn-soft)] px-4 py-3 text-sm font-medium text-[var(--accent-warn)]">
                  Chưa có dữ liệu kèo chấp hợp lệ
                </div>
              )}
            </section>

            {/* Totals */}
            <section className="cobalt-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                  Tài / Xỉu tổng điểm
                </h2>
                {total && (
                  <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
                    Tổng kỳ vọng:{" "}
                    <strong className="font-bold text-[var(--ink-primary)]">
                      {formatExpectedScore(total.fair_line)}
                    </strong>
                  </p>
                )}
              </div>

              {total ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-left text-xs font-medium text-[var(--ink-muted)]">
                        <th className="py-2 pr-2 font-medium">Mốc điểm</th>
                        <th className="px-2 py-2 text-right font-medium">
                          Tài (Trên)
                        </th>
                        <th className="py-2 pl-2 text-right font-medium">
                          Xỉu (Dưới)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {total.lines.map((line) => {
                        const isAnchor = isAnchorLine(line.line, total.anchor_line);
                        return (
                          <tr
                            key={line.line}
                            className={
                              isAnchor ? "bg-[var(--accent-pitch-soft)]" : undefined
                            }
                          >
                            <td className="py-2.5 pr-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-[var(--ink-primary)]">
                                  {formatExpectedScore(line.line)}
                                </span>
                                {isAnchor && (
                                  <span className="rounded bg-[var(--accent-pitch)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--bg-surface)]">
                                    Trung tâm
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-2 py-2.5 text-right">
                              <span className="block font-bold text-[var(--ink-primary)]">
                                {formatPercent(line.prob_over)}
                              </span>
                              <span className="block text-xs text-[var(--ink-secondary)]">
                                ({formatFairOdds(line.prob_over)})
                              </span>
                            </td>
                            <td className="py-2.5 pl-2 text-right">
                              <span className="block font-bold text-[var(--ink-primary)]">
                                {formatPercent(line.prob_under)}
                              </span>
                              <span className="block text-xs text-[var(--ink-secondary)]">
                                ({formatFairOdds(line.prob_under)})
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-3 rounded-xl bg-[var(--accent-warn-soft)] px-4 py-3 text-sm font-medium text-[var(--accent-warn)]">
                  Chưa có dữ liệu Tài/Xỉu hợp lệ
                </div>
              )}
            </section>
          </div>

          {/* Model Footer Metadata */}
          <footer className="cobalt-card flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 text-xs text-[var(--ink-secondary)] sm:px-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span>
                Cập nhật lúc:{" "}
                <strong className="font-semibold text-[var(--ink-primary)] tabular-nums">
                  {formatVietnamDateTime(prediction.calculated_at)}
                </strong>
              </span>
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>Mô hình:</span>
                <code className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium text-[var(--ink-primary)] [overflow-wrap:break-word]">
                  {prediction.model_version}
                </code>
              </span>
            </div>

            {prediction.is_locked && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-hit-soft)] px-2.5 py-1 font-semibold text-[var(--accent-hit)]">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Đã khóa trước giờ bóng ném</span>
              </span>
            )}
          </footer>
        </div>
      )}
    </div>
  );
}
