import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Lock } from "lucide-react";
import { ProbabilityBar } from "@/components/ProbabilityBar";
import { TeamCrest } from "@/components/TeamCrest";
import { isValid1x2Probabilities } from "@/lib/featured-match";
import {
  complementProb,
  formatExpectedGoals,
  formatFairOdds,
  formatPercent,
  formatVietnamDateGroup,
  formatVietnamDateTime,
  formatVietnamTime,
} from "@/lib/format";
import { getMatchDetail } from "@/lib/queries";
import { LEAGUE_DISPLAY_NAMES, LEAGUE_SHORT_LABELS } from "@/lib/types";

export const revalidate = 300;

interface MatchDetailPageProps {
  params: Promise<{ id: string }>;
}

const STADIUM_OVERLAY_GRADIENT =
  "linear-gradient(180deg, rgba(9, 22, 36, 0.66) 0%, rgba(9, 22, 36, 0.48) 48%, rgba(9, 22, 36, 0.90) 100%)";

function parseMatchId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) return null;
  const parsed = Number.parseInt(rawId, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function generateMetadata({
  params,
}: MatchDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const matchId = parseMatchId(id);
  if (!matchId) {
    return { title: "Không tìm thấy trận đấu | Soi Kèo TX Uy Tín" };
  }

  const match = await getMatchDetail(matchId);
  if (!match) {
    return { title: "Không tìm thấy trận đấu | Soi Kèo TX Uy Tín" };
  }

  return {
    title: `${match.home_team_name} vs ${match.away_team_name} | Soi Kèo TX Uy Tín`,
    description: `Xác suất 1X2, Tài/Xỉu, BTTS, Top 6 tỉ số và Fair Odds trận ${match.home_team_name} gặp ${match.away_team_name}.`,
  };
}

export default async function MatchDetailPage({
  params,
}: MatchDetailPageProps) {
  const { id } = await params;
  const matchId = parseMatchId(id);
  if (!matchId) {
    notFound();
  }

  const match = await getMatchDetail(matchId);
  if (!match) {
    notFound();
  }

  const { prediction } = match;
  const leagueName =
    LEAGUE_DISPLAY_NAMES[match.league_code] ?? match.league?.name ?? match.league_code;
  const leagueShort =
    LEAGUE_SHORT_LABELS[match.league_code] ?? match.league?.name ?? match.league_code;
  const isFinished =
    match.status === "FINISHED" &&
    match.home_goals != null &&
    match.away_goals != null;
  const hasValid1x2 = prediction ? isValid1x2Probabilities(prediction) : false;

  const overUnderLines = prediction
    ? [
        { label: "1.5", over: prediction.prob_over_15 },
        { label: "2.5", over: prediction.prob_over_25 },
        { label: "3.5", over: prediction.prob_over_35 },
      ]
    : [];

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/?league=${match.league_code}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--ink-secondary)] transition-[background-color,border-color,color] duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại {leagueShort}</span>
        </Link>

        <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-[var(--ink-secondary)]">
          <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--ink-primary)]">
            {leagueName}
          </span>
          {match.matchday != null && (
            <span className="font-medium text-[var(--ink-muted)]">
              Vòng {match.matchday}
            </span>
          )}
        </div>
      </div>

      {/* Match Header (Premium Sports stadium hero with deep navy fallback) */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div
          className="relative bg-[#091624] bg-cover bg-center px-3 py-5 text-[#F6F9FF] sm:px-6 sm:py-7"
          style={{ backgroundImage: "url('/stadium.webp')" }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ backgroundImage: STADIUM_OVERLAY_GRADIENT }}
          />

          <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-[#E5EDF7] sm:text-[13px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F6F9FF] tabular-nums">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#37E3AE]" aria-hidden="true" />
              {formatVietnamTime(match.utc_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1]" aria-hidden="true" />
              {formatVietnamDateGroup(match.utc_date)}
            </span>
          </div>

          {/* Stack kickoff/score above two team columns below 360px so long names never split mid-word */}
          <div className="relative z-10 mt-5 grid grid-cols-2 items-start gap-x-3 gap-y-4 min-[360px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[360px]:items-center sm:mt-6 sm:gap-x-6">
            <div className="col-span-2 flex flex-col items-center justify-center gap-1 text-center min-[360px]:col-span-1 min-[360px]:order-2 min-[360px]:px-2">
              {isFinished ? (
                <>
                  <span className="text-2xl font-bold leading-none tracking-tight text-[#F6F9FF] tabular-nums sm:text-4xl">
                    {match.home_goals} – {match.away_goals}
                  </span>
                  <span className="mt-1 rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[#E5EDF7]">
                    Kết thúc
                  </span>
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
              <span className="text-xs font-medium text-[#CBD5E1]">Chủ nhà</span>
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
              <span className="text-xs font-medium text-[#CBD5E1]">Đội khách</span>
            </div>
          </div>
        </div>

        {prediction && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 text-sm tabular-nums sm:px-6">
            <span className="text-[var(--ink-secondary)]">
              Bàn thắng kỳ vọng (xG):
            </span>
            <span className="font-bold text-[var(--ink-primary)]">
              {formatExpectedGoals(prediction.expected_home_goals)}
              <span className="mx-1.5 font-normal text-[var(--ink-muted)]">–</span>
              {formatExpectedGoals(prediction.expected_away_goals)}
            </span>
          </div>
        )}
      </section>

      {!prediction ? (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] px-5 py-8 text-center text-[var(--accent-warn)]">
          <h2 className="text-base font-semibold">
            Đang chờ cập nhật xác suất
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed">
            Mô hình chưa sinh dự đoán trước trận cho cặp đấu này. Hệ thống tự
            động cập nhật lúc 06:00 và 18:00 giờ Việt Nam.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {/* 1. 1X2 Market */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
              Thắng / Hòa / Thua (1X2)
            </h2>

            {hasValid1x2 ? (
              <>
                <div className="mt-4">
                  <ProbabilityBar
                    probHome={prediction.prob_home}
                    probDraw={prediction.prob_draw}
                    probAway={prediction.prob_away}
                  />
                </div>

                <div className="mt-4 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] text-sm tabular-nums">
                  {[
                    {
                      label: `${match.home_team_name} thắng`,
                      tag: "1",
                      dotClass: "bg-[var(--bar-home)]",
                      prob: prediction.prob_home,
                    },
                    {
                      label: "Hòa",
                      tag: "X",
                      dotClass: "bg-[var(--bar-draw)]",
                      prob: prediction.prob_draw,
                    },
                    {
                      label: `${match.away_team_name} thắng`,
                      tag: "2",
                      dotClass: "bg-[var(--bar-away)]",
                      prob: prediction.prob_away,
                    },
                  ].map((row) => (
                    <div
                      key={row.tag}
                      className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-xs font-bold text-[var(--ink-primary)] sm:mt-0">
                          {row.tag}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`mt-2 h-2 w-2 shrink-0 rounded-full sm:mt-0 ${row.dotClass}`}
                        />
                        <span className="min-w-0 font-medium leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                          {row.label}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-baseline justify-between gap-4 pl-8 sm:justify-end sm:pl-0">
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
                Chưa có xác suất 1X2 hợp lệ
              </div>
            )}
          </section>

          {/* 2 & 3. Over/Under & BTTS */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Over / Under Goals */}
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
              <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                Tài / Xỉu bàn thắng
              </h2>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-left text-xs font-medium text-[var(--ink-muted)]">
                      <th className="py-2 pr-2 font-medium">Mốc bàn</th>
                      <th className="px-2 py-2 text-right font-medium">
                        Tài (Trên)
                      </th>
                      <th className="py-2 pl-2 text-right font-medium">
                        Xỉu (Dưới)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {overUnderLines.map((line) => {
                      const underProb = complementProb(line.over);
                      return (
                        <tr key={line.label}>
                          <td className="py-3 pr-2 font-bold text-[var(--ink-primary)]">
                            {line.label}
                          </td>
                          <td className="px-2 py-3 text-right">
                            <span className="block font-bold text-[var(--ink-primary)] sm:inline">
                              {formatPercent(line.over)}
                            </span>
                            <span className="block text-xs text-[var(--ink-secondary)] sm:ml-1.5 sm:inline">
                              ({formatFairOdds(line.over)})
                            </span>
                          </td>
                          <td className="py-3 pl-2 text-right">
                            <span className="block font-bold text-[var(--ink-primary)] sm:inline">
                              {formatPercent(underProb)}
                            </span>
                            <span className="block text-xs text-[var(--ink-secondary)] sm:ml-1.5 sm:inline">
                              ({formatFairOdds(underProb)})
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* BTTS */}
            <section className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
              <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
                Cả 2 đội cùng ghi bàn (BTTS)
              </h2>

              <div className="mt-3 grid flex-1 grid-cols-2 gap-3 tabular-nums">
                {[
                  { label: "Có", prob: prediction.prob_btts_yes },
                  {
                    label: "Không",
                    prob: complementProb(prediction.prob_btts_yes),
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-col justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-4 sm:px-4"
                  >
                    <p className="text-xs font-medium text-[var(--ink-secondary)]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                      {formatPercent(item.prob)}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      Fair Odds:{" "}
                      <strong className="font-bold text-[var(--ink-primary)]">
                        {formatFairOdds(item.prob)}
                      </strong>
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 4. Top 6 Correct Scores */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <h2 className="text-sm font-bold text-[var(--ink-primary)] sm:text-base">
              Top 6 tỉ số dễ xảy ra nhất
            </h2>

            {prediction.top_scores.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--ink-secondary)]">
                Chưa có dữ liệu phân bố tỉ số.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 tabular-nums">
                {prediction.top_scores.map((score) => (
                  <div
                    key={`${score.home}-${score.away}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 sm:px-4 sm:py-3"
                  >
                    <span className="text-base font-bold text-[var(--ink-primary)] whitespace-nowrap">
                      {score.home} – {score.away}
                    </span>
                    <div className="text-right">
                      <p className="text-sm font-bold text-[var(--ink-primary)]">
                        {formatPercent(score.prob)}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {formatFairOdds(score.prob)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Model Footer Metadata */}
          <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 text-xs text-[var(--ink-secondary)] sm:px-5">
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
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-hit-soft)] px-2.5 py-1 font-semibold text-[var(--accent-pitch)]">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Đã khóa trước giờ bóng lăn</span>
              </span>
            )}
          </footer>
        </div>
      )}
    </div>
  );
}
