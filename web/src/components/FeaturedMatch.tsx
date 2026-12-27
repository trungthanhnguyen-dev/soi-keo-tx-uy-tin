import Link from "next/link";
import { ChevronRight, Flame } from "lucide-react";
import { ProbabilityBar } from "@/components/ProbabilityBar";
import { TeamCrest } from "@/components/TeamCrest";
import {
  formatExpectedGoals,
  formatPercent,
  formatVietnamDateTime,
  formatVietnamTime,
} from "@/lib/format";
import {
  LEAGUE_DISPLAY_NAMES,
  type MatchWithPrediction,
} from "@/lib/types";

interface FeaturedMatchProps {
  match: MatchWithPrediction;
}

const STADIUM_OVERLAY_GRADIENT =
  "linear-gradient(180deg, rgba(9, 22, 36, 0.62) 0%, rgba(9, 22, 36, 0.42) 48%, rgba(9, 22, 36, 0.90) 100%)";

export function FeaturedMatch({ match }: FeaturedMatchProps) {
  const { prediction } = match;
  const leagueName =
    LEAGUE_DISPLAY_NAMES[match.league_code] ?? match.league?.name ?? match.league_code;
  const shortDate = formatVietnamDateTime(match.utc_date).split(" ")[0] ?? "—";

  return (
    <Link
      href={`/match/${match.id}`}
      className="group grid grid-cols-1 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[border-color,box-shadow] duration-150 hover:border-[var(--border-strong)] hover:shadow-xs lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
    >
      {/* Stadium hero side (decorative background with deep navy fallback) */}
      <div
        className="relative flex min-h-[210px] flex-col justify-between bg-[#091624] bg-cover bg-center px-3 py-5 text-[#F6F9FF] sm:min-h-[236px] sm:px-6 sm:py-6"
        style={{ backgroundImage: "url('/stadium.webp')" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: STADIUM_OVERLAY_GRADIENT }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs font-medium text-[#E5EDF7] sm:text-[13px]">
          <span className="inline-flex items-center gap-1 font-semibold text-[#F6F9FF]">
            <Flame className="h-3.5 w-3.5 shrink-0 text-[#37E3AE]" aria-hidden="true" />
            <span>Trận tâm điểm</span>
          </span>
          <span aria-hidden="true" className="text-white/40">
            |
          </span>
          <span>{leagueName}</span>
          {match.matchday != null && (
            <>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="text-[#CBD5E1]">Vòng {match.matchday}</span>
            </>
          )}
        </div>

        {/* Below 360px stack time above 2 team columns so long names never break mid-word */}
        <div className="relative z-10 mt-5 grid grid-cols-2 items-start gap-x-3 gap-y-4 min-[360px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[360px]:items-center min-[360px]:gap-x-3 sm:gap-x-5">
          <div className="col-span-2 flex flex-col items-center justify-center text-center min-[360px]:col-span-1 min-[360px]:order-2">
            <span className="text-2xl font-bold leading-none tracking-tight text-[#F6F9FF] tabular-nums sm:text-3xl">
              {formatVietnamTime(match.utc_date)}
            </span>
            <span className="mt-1.5 text-xs font-medium text-[#CBD5E1] tabular-nums">
              {shortDate}
            </span>
          </div>

          <div className="flex min-w-0 flex-col items-center gap-2 text-center min-[360px]:order-1">
            <TeamCrest
              name={match.home_team_name}
              src={match.home_team_crest}
              size="lg"
              tone="overlay"
            />
            <span className="max-w-full text-[13.5px] font-bold leading-snug text-[#F6F9FF] sm:text-base [overflow-wrap:break-word]">
              {match.home_team_name}
            </span>
          </div>

          <div className="flex min-w-0 flex-col items-center gap-2 text-center min-[360px]:order-3">
            <TeamCrest
              name={match.away_team_name}
              src={match.away_team_crest}
              size="lg"
              tone="overlay"
            />
            <span className="max-w-full text-[13.5px] font-bold leading-snug text-[#F6F9FF] sm:text-base [overflow-wrap:break-word]">
              {match.away_team_name}
            </span>
          </div>
        </div>

        <div aria-hidden="true" className="relative z-10 h-1" />
      </div>

      {/* Probabilities & key metrics panel */}
      <div className="flex flex-col justify-between gap-4 p-4 sm:p-5 lg:p-6">
        {prediction ? (
          <div className="space-y-4">
            <ProbabilityBar
              probHome={prediction.prob_home}
              probDraw={prediction.prob_draw}
              probAway={prediction.prob_away}
            />

            <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-3.5 text-center tabular-nums">
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-[var(--ink-secondary)]">
                  Tài 2.5
                </p>
                <p className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                  {formatPercent(prediction.prob_over_25)}
                </p>
              </div>

              <div className="space-y-0.5">
                <p className="text-xs font-medium text-[var(--ink-secondary)]">
                  BTTS
                </p>
                <p className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                  {formatPercent(prediction.prob_btts_yes)}
                </p>
              </div>

              <div className="space-y-0.5">
                <p className="text-xs font-medium text-[var(--ink-secondary)]">
                  xG
                </p>
                <p className="whitespace-nowrap text-[13px] font-bold text-[var(--ink-primary)] min-[360px]:text-sm sm:text-base">
                  {formatExpectedGoals(prediction.expected_home_goals)} –{" "}
                  {formatExpectedGoals(prediction.expected_away_goals)}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-[var(--accent-warn-soft)] px-4 py-3 text-sm text-[var(--accent-warn)]">
            <p className="font-semibold">Đang chờ cập nhật xác suất</p>
            <p className="mt-0.5 text-xs">Chưa có dữ liệu mô hình</p>
          </div>
        )}

        <div className="flex min-h-11 items-center justify-center border-t border-[var(--border-subtle)] pt-3">
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-pitch)]">
            <span>Xem chi tiết</span>
            <ChevronRight
              className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}
