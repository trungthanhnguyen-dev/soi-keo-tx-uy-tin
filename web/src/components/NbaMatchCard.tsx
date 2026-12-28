import Link from "next/link";
import { ChevronRight, Clock } from "lucide-react";
import { TeamCrest } from "@/components/TeamCrest";
import { TwoWayProbabilityBar } from "@/components/TwoWayProbabilityBar";
import {
  formatExpectedScore,
  formatSpreadLine,
  formatVietnamTime,
} from "@/lib/format";
import { isValidTwoWayProbabilities, toNbaUrlId } from "@/lib/sport-queries";
import type { NbaMatchWithPrediction } from "@/lib/sport-types";

interface NbaMatchCardProps {
  match: NbaMatchWithPrediction;
  layout?: "vertical" | "horizontal";
}

function formatStageLabel(stage: string | null): string | null {
  if (stage === "PLAY_IN") return "Play-In";
  if (stage === "PLAYOFFS") return "Playoffs";
  return null;
}

export function NbaMatchCard({ match, layout = "vertical" }: NbaMatchCardProps) {
  const { prediction } = match;
  const markets = prediction?.markets ?? null;
  const context = markets?.context ?? null;
  const stageLabel = formatStageLabel(match.stage);
  const homeShort = match.home_team_short?.trim() || "Chủ";
  const awayShort = match.away_team_short?.trim() || "Khách";
  const isNeutral = match.neutral_site === true || context?.neutral_site === true;
  const hasScore =
    match.home_score != null &&
    match.away_score != null &&
    (match.status === "FINISHED" || match.status === "IN_PLAY");
  const isOvertime =
    match.periods != null && Number.isInteger(match.periods) && match.periods > 4;

  const probHome = markets?.moneyline?.prob_home ?? prediction?.prob_home;
  const probAway = markets?.moneyline?.prob_away ?? prediction?.prob_away;
  const hasValidMoneyline =
    prediction !== null && isValidTwoWayProbabilities(probHome, probAway);

  const spreadHomeLine =
    markets?.spread?.anchor_home_line ?? markets?.spread?.fair_home_line ?? null;
  const totalLine =
    markets?.total?.anchor_line ?? markets?.total?.fair_line ?? null;

  if (layout === "horizontal") {
    return (
      <Link
        href={`/sports/nba/${toNbaUrlId(match.id)}`}
        className="cobalt-card match-h-card group border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
      >
        <div className="match-h-left">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] tabular-nums">
                <Clock
                  className="h-3.5 w-3.5 shrink-0 text-[var(--accent-pitch)]"
                  aria-hidden="true"
                />
                {formatVietnamTime(match.utc_date)}
              </span>
              <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-secondary)]">
                NBA
              </span>
              {stageLabel && (
                <span className="rounded bg-[var(--accent-pitch-soft)] px-2 py-0.5 font-medium text-[var(--accent-pitch)]">
                  {stageLabel}
                </span>
              )}
              {match.status === "IN_PLAY" && (
                <span className="rounded bg-[var(--accent-miss-soft)] px-2 py-0.5 font-semibold text-[var(--accent-miss)]">
                  Đang đấu
                </span>
              )}
              {isNeutral && (
                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-muted)]">
                  Sân trung lập
                </span>
              )}
            </div>

            <span className="match-h-detail-inline shrink-0 items-center gap-0.5 whitespace-nowrap font-semibold text-[var(--accent-pitch)]">
              <span>Chi tiết</span>
              <ChevronRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="match-h-crest flex min-w-0 items-center gap-2.5">
                <TeamCrest
                  name={match.home_team_name}
                  src={match.home_team_crest}
                  size="md"
                />
                <span className="match-h-team-name min-w-0 leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                  {match.home_team_name}
                </span>
                {context?.home_b2b && (
                  <span className="shrink-0 rounded bg-[var(--accent-warn-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-warn)]">
                    B2B
                  </span>
                )}
              </div>
              {hasScore && (
                <span className="shrink-0 text-lg font-bold text-[var(--ink-primary)] tabular-nums">
                  {match.home_score}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="match-h-crest flex min-w-0 items-center gap-2.5">
                <TeamCrest
                  name={match.away_team_name}
                  src={match.away_team_crest}
                  size="md"
                />
                <span className="match-h-team-name min-w-0 leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                  {match.away_team_name}
                </span>
                {context?.away_b2b && (
                  <span className="shrink-0 rounded bg-[var(--accent-warn-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-warn)]">
                    B2B
                  </span>
                )}
              </div>
              {hasScore && (
                <div className="flex shrink-0 items-center gap-1.5">
                  {isOvertime && (
                    <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                      OT
                    </span>
                  )}
                  <span className="text-lg font-bold text-[var(--ink-primary)] tabular-nums">
                    {match.away_score}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="match-h-detail-footer">
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-pitch)]">
              <span>Xem chi tiết</span>
              <ChevronRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>

        <div className="match-h-right">
          {prediction ? (
            <div className="space-y-3.5">
              {hasValidMoneyline ? (
                <TwoWayProbabilityBar
                  homeLabel={homeShort}
                  awayLabel={awayShort}
                  probHome={probHome as number}
                  probAway={probAway as number}
                />
              ) : (
                <div className="rounded-lg bg-[var(--accent-warn-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-warn)]">
                  Chưa có xác suất đội thắng hợp lệ
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-3 text-center tabular-nums">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)] sm:text-xs">
                    Chấp
                  </p>
                  <p className="text-[13px] font-bold text-[var(--ink-primary)] sm:text-sm">
                    {spreadHomeLine !== null
                      ? `${homeShort} ${formatSpreadLine(spreadHomeLine)}`
                      : "—"}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)] sm:text-xs">
                    Tài/Xỉu
                  </p>
                  <p className="text-[13px] font-bold text-[var(--ink-primary)] sm:text-sm">
                    {formatExpectedScore(totalLine)}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)] sm:text-xs">
                    Điểm dự đoán
                  </p>
                  <p className="whitespace-nowrap text-[12px] font-bold text-[var(--ink-primary)] sm:text-sm">
                    {formatExpectedScore(prediction.expected_home_score)} –{" "}
                    {formatExpectedScore(prediction.expected_away_score)}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-[var(--accent-warn-soft)] px-3.5 py-3 text-xs text-[var(--accent-warn)] sm:text-sm">
              <span className="font-semibold">Đang chờ cập nhật xác suất</span>
              <span>Chưa có dữ liệu</span>
            </div>
          )}
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/sports/nba/${toNbaUrlId(match.id)}`}
      className="cobalt-card group flex h-full flex-col border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--border-strong)]"
    >
      <div className="flex items-start justify-between gap-2 text-xs text-[var(--ink-secondary)]">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] tabular-nums">
            <Clock
              className="h-3.5 w-3.5 shrink-0 text-[var(--accent-pitch)]"
              aria-hidden="true"
            />
            {formatVietnamTime(match.utc_date)}
          </span>
          <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-secondary)]">
            NBA
          </span>
          {stageLabel && (
            <span className="rounded bg-[var(--accent-pitch-soft)] px-2 py-0.5 font-medium text-[var(--accent-pitch)]">
              {stageLabel}
            </span>
          )}
          {match.status === "IN_PLAY" && (
            <span className="rounded bg-[var(--accent-miss-soft)] px-2 py-0.5 font-semibold text-[var(--accent-miss)]">
              Đang đấu
            </span>
          )}
          {isNeutral && (
            <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-muted)]">
              Sân trung lập
            </span>
          )}
        </div>

        <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap font-semibold text-[var(--accent-pitch)]">
          <span>Chi tiết</span>
          <ChevronRight
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>

      <div className="mt-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamCrest name={match.home_team_name} src={match.home_team_crest} />
            <span className="min-w-0 text-[15px] font-semibold leading-snug text-[var(--ink-primary)] sm:text-base [overflow-wrap:break-word]">
              {match.home_team_name}
            </span>
            {context?.home_b2b && (
              <span className="shrink-0 rounded bg-[var(--accent-warn-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-warn)]">
                B2B
              </span>
            )}
          </div>
          {hasScore && (
            <span className="shrink-0 text-base font-bold text-[var(--ink-primary)] tabular-nums">
              {match.home_score}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <TeamCrest name={match.away_team_name} src={match.away_team_crest} />
            <span className="min-w-0 text-[15px] font-semibold leading-snug text-[var(--ink-primary)] sm:text-base [overflow-wrap:break-word]">
              {match.away_team_name}
            </span>
            {context?.away_b2b && (
              <span className="shrink-0 rounded bg-[var(--accent-warn-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-warn)]">
                B2B
              </span>
            )}
          </div>
          {hasScore && (
            <div className="flex shrink-0 items-center gap-1.5">
              {isOvertime && (
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                  OT
                </span>
              )}
              <span className="text-base font-bold text-[var(--ink-primary)] tabular-nums">
                {match.away_score}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-auto pt-3.5">
        <div className="border-t border-[var(--border-subtle)] pt-3">
          {prediction ? (
            <div className="space-y-3">
              {hasValidMoneyline ? (
                <TwoWayProbabilityBar
                  homeLabel={homeShort}
                  awayLabel={awayShort}
                  probHome={probHome as number}
                  probAway={probAway as number}
                  compact
                />
              ) : (
                <div className="rounded-lg bg-[var(--accent-warn-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-warn)]">
                  Chưa có xác suất đội thắng hợp lệ
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-center tabular-nums">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Chấp
                  </p>
                  <p className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                    {spreadHomeLine !== null
                      ? `${homeShort} ${formatSpreadLine(spreadHomeLine)}`
                      : "—"}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Tài/Xỉu
                  </p>
                  <p className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                    {formatExpectedScore(totalLine)}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Điểm dự đoán
                  </p>
                  <p className="whitespace-nowrap text-[12px] font-semibold text-[var(--ink-primary)] min-[360px]:text-[12.5px]">
                    {formatExpectedScore(prediction.expected_home_score)} –{" "}
                    {formatExpectedScore(prediction.expected_away_score)}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-lg bg-[var(--accent-warn-soft)] px-3 py-2.5 text-xs text-[var(--accent-warn)]">
              <span className="font-semibold">Đang chờ cập nhật xác suất</span>
              <span>Chưa có dữ liệu</span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
