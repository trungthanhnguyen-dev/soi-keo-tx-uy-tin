import Link from "next/link";
import { ChevronRight, Clock } from "lucide-react";
import { ProbabilityBar } from "@/components/ProbabilityBar";
import { TeamCrest } from "@/components/TeamCrest";
import { isValid1x2Probabilities } from "@/lib/featured-match";
import {
  formatExpectedGoals,
  formatPercent,
  formatVietnamTime,
} from "@/lib/format";
import {
  LEAGUE_SHORT_LABELS,
  type MatchWithPrediction,
} from "@/lib/types";

interface MatchCardProps {
  match: MatchWithPrediction;
  layout?: "vertical" | "horizontal";
}

export function MatchCard({ match, layout = "vertical" }: MatchCardProps) {
  const { prediction } = match;
  const leagueShort =
    LEAGUE_SHORT_LABELS[match.league_code] ?? match.league?.name ?? match.league_code;
  const hasValid1x2 = prediction ? isValid1x2Probabilities(prediction) : false;

  if (layout === "horizontal") {
    return (
      <Link
        href={`/match/${match.id}`}
        className="cobalt-card match-h-card group border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]"
      >
        {/* Left column: meta, teams with real crests, detail link */}
        <div className="match-h-left">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] tabular-nums">
                <Clock
                  className="h-3.5 w-3.5 shrink-0 text-[var(--accent-pitch)]"
                  aria-hidden="true"
                />
                {formatVietnamTime(match.utc_date)}
              </span>
              <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-secondary)]">
                {leagueShort}
              </span>
              {match.matchday != null && (
                <span className="text-[var(--ink-muted)]">
                  Vòng {match.matchday}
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
            <div className="match-h-crest flex items-center gap-2.5">
              <TeamCrest
                name={match.home_team_name}
                src={match.home_team_crest}
                size="md"
              />
              <span className="match-h-team-name min-w-0 leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                {match.home_team_name}
              </span>
            </div>

            <div className="match-h-crest flex items-center gap-2.5">
              <TeamCrest
                name={match.away_team_name}
                src={match.away_team_crest}
                size="md"
              />
              <span className="match-h-team-name min-w-0 leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                {match.away_team_name}
              </span>
            </div>
          </div>

          <div className="match-h-detail-footer">
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-pitch)] transition-[color] duration-150 group-hover:text-[var(--accent-pitch-hover)]">
              <span>Xem chi tiết</span>
              <ChevronRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>

        {/* Right column: 1X2 probabilities + secondary metrics */}
        <div className="match-h-right">
          {prediction ? (
            <div className="space-y-3.5">
              {hasValid1x2 ? (
                <ProbabilityBar
                  probHome={prediction.prob_home}
                  probDraw={prediction.prob_draw}
                  probAway={prediction.prob_away}
                />
              ) : (
                <div className="rounded-lg bg-[var(--accent-warn-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-warn)]">
                  Chưa có xác suất 1X2 hợp lệ
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-3 text-center tabular-nums">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)] sm:text-xs">
                    Tài 2.5
                  </p>
                  <p className="text-[13px] font-bold text-[var(--ink-primary)] sm:text-sm">
                    {formatPercent(prediction.prob_over_25)}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)] sm:text-xs">
                    BTTS
                  </p>
                  <p className="text-[13px] font-bold text-[var(--ink-primary)] sm:text-sm">
                    {formatPercent(prediction.prob_btts_yes)}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)] sm:text-xs">
                    xG
                  </p>
                  <p className="whitespace-nowrap text-[12.5px] font-bold text-[var(--ink-primary)] sm:text-sm">
                    {formatExpectedGoals(prediction.expected_home_goals)} –{" "}
                    {formatExpectedGoals(prediction.expected_away_goals)}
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
      href={`/match/${match.id}`}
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
            {leagueShort}
          </span>
          {match.matchday != null && (
            <span className="text-[var(--ink-muted)]">Vòng {match.matchday}</span>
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
        <div className="flex items-center gap-2.5">
          <TeamCrest name={match.home_team_name} src={match.home_team_crest} />
          <span className="min-w-0 text-[15px] font-semibold leading-snug text-[var(--ink-primary)] sm:text-base [overflow-wrap:break-word]">
            {match.home_team_name}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <TeamCrest name={match.away_team_name} src={match.away_team_crest} />
          <span className="min-w-0 text-[15px] font-semibold leading-snug text-[var(--ink-primary)] sm:text-base [overflow-wrap:break-word]">
            {match.away_team_name}
          </span>
        </div>
      </div>

      <div className="mt-auto pt-3.5">
        <div className="border-t border-[var(--border-subtle)] pt-3">
          {prediction ? (
            <div className="space-y-3">
              {hasValid1x2 ? (
                <ProbabilityBar
                  probHome={prediction.prob_home}
                  probDraw={prediction.prob_draw}
                  probAway={prediction.prob_away}
                  compact
                />
              ) : (
                <div className="rounded-lg bg-[var(--accent-warn-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-warn)]">
                  Chưa có xác suất 1X2 hợp lệ
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-2.5 text-center tabular-nums">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Tài 2.5
                  </p>
                  <p className="text-[13px] font-semibold text-[var(--ink-primary)]">
                    {formatPercent(prediction.prob_over_25)}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    BTTS
                  </p>
                  <p className="text-[13px] font-semibold text-[var(--ink-primary)]">
                    {formatPercent(prediction.prob_btts_yes)}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    xG
                  </p>
                  <p className="whitespace-nowrap text-[12.5px] font-semibold text-[var(--ink-primary)] min-[360px]:text-[13px]">
                    {formatExpectedGoals(prediction.expected_home_goals)} –{" "}
                    {formatExpectedGoals(prediction.expected_away_goals)}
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
