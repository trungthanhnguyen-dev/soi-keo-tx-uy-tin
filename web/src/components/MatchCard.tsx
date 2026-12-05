import Link from "next/link";
import { ChevronRight, Clock } from "lucide-react";
import { ProbabilityBar } from "@/components/ProbabilityBar";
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
}

function TeamCrest({ name, src }: { name: string; src: string | null }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={22}
        height={22}
        decoding="async"
        className="h-5 w-5 shrink-0 object-contain"
      />
    );
  }

  const initial = name.trim().slice(0, 1).toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--ink-secondary)]"
    >
      {initial}
    </span>
  );
}

export function MatchCard({ match }: MatchCardProps) {
  const { prediction } = match;
  const leagueShort =
    LEAGUE_SHORT_LABELS[match.league_code] ?? match.league?.name ?? match.league_code;

  return (
    <Link
      href={`/match/${match.id}`}
      className="group block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-[border-color,box-shadow] duration-150 hover:border-[var(--border-strong)] hover:shadow-xs"
    >
      <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
            {formatVietnamTime(match.utc_date)}
          </span>
          <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-secondary)]">
            {leagueShort}
          </span>
          {match.matchday != null && (
            <span className="text-[var(--ink-muted)]">Vòng {match.matchday}</span>
          )}
        </div>

        <span className="inline-flex items-center gap-0.5 font-medium text-[var(--accent-pitch)]">
          <span>Chi tiết</span>
          <ChevronRight
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <TeamCrest name={match.home_team_name} src={match.home_team_crest} />
          <span className="truncate text-sm font-semibold text-[var(--ink-primary)] sm:text-base">
            {match.home_team_name}
          </span>
        </div>

        <span className="text-xs font-medium text-[var(--ink-muted)]">vs</span>

        <div className="flex min-w-0 items-center justify-end gap-2">
          <span className="truncate text-right text-sm font-semibold text-[var(--ink-primary)] sm:text-base">
            {match.away_team_name}
          </span>
          <TeamCrest name={match.away_team_name} src={match.away_team_crest} />
        </div>
      </div>

      <div className="mt-3.5 border-t border-[var(--border-subtle)] pt-3">
        {prediction ? (
          <div className="space-y-3">
            <ProbabilityBar
              probHome={prediction.prob_home}
              probDraw={prediction.prob_draw}
              probAway={prediction.prob_away}
              compact
            />

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--ink-secondary)]">
              <div className="flex items-center gap-3">
                <span>
                  Tài 2.5:{" "}
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    {formatPercent(prediction.prob_over_25)}
                  </strong>
                </span>
                <span>
                  BTTS:{" "}
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    {formatPercent(prediction.prob_btts_yes)}
                  </strong>
                </span>
              </div>
              <span className="text-[var(--ink-muted)]">
                xG {formatExpectedGoals(prediction.expected_home_goals)} -{" "}
                {formatExpectedGoals(prediction.expected_away_goals)}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-lg bg-[var(--accent-warn-soft)] px-3 py-2 text-xs text-[var(--accent-warn)]">
            <span className="font-medium">Đang chờ cập nhật xác suất</span>
            <span>Chưa có dữ liệu mô hình</span>
          </div>
        )}
      </div>
    </Link>
  );
}
