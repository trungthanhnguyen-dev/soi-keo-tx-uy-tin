import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Lock } from "lucide-react";
import { LeagueFlag } from "@/components/LeagueFlag";
import { ProbabilityBar } from "@/components/ProbabilityBar";
import { TacticalPitchSvg } from "@/components/TacticalPitchSvg";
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
import { resolveMatchBarColors } from "@/lib/team-colors";
import { LEAGUE_OFFICIAL_NAMES } from "@/lib/types";

export const revalidate = 300;

interface MatchDetailPageProps {
  params: Promise<{ id: string }>;
}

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
    LEAGUE_OFFICIAL_NAMES[match.league_code] ??
    match.league?.name ??
    match.league_code;
  const isFinished =
    match.status === "FINISHED" &&
    match.home_goals != null &&
    match.away_goals != null;
  const hasValid1x2 = prediction ? isValid1x2Probabilities(prediction) : false;
  const colors = resolveMatchBarColors(
    match.home_team_name,
    match.away_team_name
  );

  const overUnderLines = prediction
    ? [
        { label: "1.5", over: prediction.prob_over_15 },
        { label: "2.5", over: prediction.prob_over_25 },
        { label: "3.5", over: prediction.prob_over_35 },
      ]
    : [];

  return (
    <div>
      {/* Solid purple match hero band */}
      <section className="hero-band relative overflow-hidden bg-[var(--bg-header)] text-[var(--header-ink)]">
        <div className="page-shell relative pb-7 pt-5 md:pb-8 md:pt-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 top-0 hidden w-[210px] overflow-hidden opacity-40 lg:block lg:w-[270px]"
          >
            <TacticalPitchSvg />
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <Link
              href={`/?league=${match.league_code}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 text-[13px] font-medium text-[var(--header-ink)] transition-[background-color,border-color] duration-150 hover:border-white/30 hover:bg-white/[0.12]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Quay lại {leagueName}</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2.5 rounded-md bg-[var(--bg-header)]/85 px-2.5 py-1 text-xs text-[var(--header-ink-muted)]">
              <span className="inline-flex items-center gap-2 font-semibold text-[var(--header-ink)]">
                <LeagueFlag code={match.league_code} />
                {leagueName}
              </span>
              {match.matchday != null && <span>· Vòng {match.matchday}</span>}
            </div>
          </div>

          <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-[var(--header-ink-muted)] sm:text-[13px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--header-ink)] tabular-nums">
              <Clock
                className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lime)]"
                aria-hidden="true"
              />
              {formatVietnamTime(match.utc_date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {formatVietnamDateGroup(match.utc_date)}
            </span>
          </div>

          {/* Symmetric match teams around kickoff/score */}
          <div className="relative z-10 mt-5 grid grid-cols-2 items-start gap-x-3 gap-y-4 min-[360px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[360px]:items-center sm:gap-x-8">
            <div className="col-span-2 flex flex-col items-center justify-center gap-1 text-center min-[360px]:order-2 min-[360px]:col-span-1 min-[360px]:px-2">
              {isFinished ? (
                <>
                  <span className="display-title text-[var(--header-ink)] tabular-nums">
                    {match.home_goals} – {match.away_goals}
                  </span>
                  <span className="mt-1 rounded bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--header-ink)]">
                    Kết thúc
                  </span>
                </>
              ) : (
                <>
                  <span className="display-title text-[var(--header-ink)] tabular-nums">
                    {formatVietnamTime(match.utc_date)}
                  </span>
                  <span className="mt-0.5 text-xs font-medium text-[var(--header-ink-muted)] tabular-nums">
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
              <h1 className="max-w-full text-[14.5px] font-bold leading-snug text-[var(--header-ink)] sm:text-[18px] [overflow-wrap:break-word]">
                {match.home_team_name}
              </h1>
              <span className="text-xs text-[var(--header-ink-muted)]">
                Chủ nhà
              </span>
            </div>

            <div className="flex min-w-0 flex-col items-center gap-2 text-center min-[360px]:order-3">
              <TeamCrest
                name={match.away_team_name}
                src={match.away_team_crest}
                size="lg"
                tone="overlay"
              />
              <p className="max-w-full text-[14.5px] font-bold leading-snug text-[var(--header-ink)] sm:text-[18px] [overflow-wrap:break-word]">
                {match.away_team_name}
              </p>
              <span className="text-xs text-[var(--header-ink-muted)]">
                Đội khách
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="page-shell space-y-4 pb-4 pt-5 md:pt-6">
        {prediction && (
          <div className="surface-card flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-3 text-sm tabular-nums">
            <span className="text-[var(--ink-secondary)]">
              Bàn thắng kỳ vọng (xG):
            </span>
            <span className="font-bold text-[var(--ink-primary)]">
              {formatExpectedGoals(prediction.expected_home_goals)}
              <span className="mx-1.5 font-normal text-[var(--ink-secondary)]">
                –
              </span>
              {formatExpectedGoals(prediction.expected_away_goals)}
            </span>
          </div>
        )}

        {!prediction ? (
          <section className="surface-card bg-[var(--accent-warn-soft)] px-5 py-8 text-center text-[var(--accent-warn)]">
            <h2 className="text-base font-semibold">
              Đang chờ cập nhật xác suất
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed">
              Mô hình chưa sinh dự đoán trước trận cho cặp đấu này. Hệ thống tự
              động cập nhật lúc 06:00 và 18:00 giờ Việt Nam.
            </p>
          </section>
        ) : (
          <>
            {/* 1. 1X2 Market */}
            <section className="surface-card p-4 sm:p-5">
              <h2 className="text-[14.5px] font-bold text-[var(--ink-primary)] sm:text-[15.5px]">
                Thắng / Hòa / Thua (1X2)
              </h2>

              {hasValid1x2 ? (
                <>
                  <div className="mt-4">
                    <ProbabilityBar
                      probHome={prediction.prob_home}
                      probDraw={prediction.prob_draw}
                      probAway={prediction.prob_away}
                      homeColor={colors.home}
                      drawColor={colors.draw}
                      awayColor={colors.away}
                      labelStyle="full"
                    />
                  </div>

                  <div className="mt-4 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] text-sm tabular-nums">
                    {[
                      {
                        label: `${match.home_team_name} thắng`,
                        tag: "1",
                        color: colors.home,
                        prob: prediction.prob_home,
                      },
                      {
                        label: "Hòa",
                        tag: "X",
                        color: colors.draw,
                        prob: prediction.prob_draw,
                      },
                      {
                        label: `${match.away_team_name} thắng`,
                        tag: "2",
                        color: colors.away,
                        prob: prediction.prob_away,
                      },
                    ].map((row) => (
                      <div
                        key={row.tag}
                        className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-xs font-bold text-[var(--ink-primary)]">
                            {row.tag}
                          </span>
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: row.color }}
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
                            <strong className="text-sm font-bold text-[var(--accent-lavender)]">
                              {formatFairOdds(row.prob)}
                            </strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="mt-3 rounded-lg bg-[var(--accent-warn-soft)] px-4 py-3 text-sm font-medium text-[var(--accent-warn)]">
                  Chưa có xác suất 1X2 hợp lệ
                </div>
              )}
            </section>

            {/* 2 & 3. Over/Under & BTTS */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <section className="surface-card p-4 sm:p-5">
                <h2 className="text-[14.5px] font-bold text-[var(--ink-primary)] sm:text-[15.5px]">
                  Tài / Xỉu bàn thắng
                </h2>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-left text-xs font-medium text-[var(--ink-secondary)]">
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

              <section className="surface-card flex flex-col p-4 sm:p-5">
                <h2 className="text-[14.5px] font-bold text-[var(--ink-primary)] sm:text-[15.5px]">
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
                      className="flex flex-col justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-4 sm:px-4"
                    >
                      <p className="text-xs font-medium text-[var(--ink-secondary)]">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xl font-bold text-[var(--ink-primary)] sm:text-2xl">
                        {formatPercent(item.prob)}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        Fair Odds:{" "}
                        <strong className="font-bold text-[var(--accent-lavender)]">
                          {formatFairOdds(item.prob)}
                        </strong>
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* 4. Top 6 Correct Scores */}
            <section className="surface-card p-4 sm:p-5">
              <h2 className="text-[14.5px] font-bold text-[var(--ink-primary)] sm:text-[15.5px]">
                Top 6 tỉ số dễ xảy ra nhất
              </h2>

              {prediction.top_scores.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--ink-secondary)]">
                  Chưa có dữ liệu phân bố tỉ số.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 tabular-nums">
                  {prediction.top_scores.slice(0, 6).map((score) => (
                    <div
                      key={`${score.home}-${score.away}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 sm:px-4 sm:py-3"
                    >
                      <span className="whitespace-nowrap text-base font-bold text-[var(--ink-primary)]">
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
            <footer className="surface-card flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3.5 text-xs text-[var(--ink-secondary)] sm:px-5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span>
                  Cập nhật lúc:{" "}
                  <strong className="font-semibold text-[var(--ink-primary)] tabular-nums">
                    {formatVietnamDateTime(prediction.calculated_at)}
                  </strong>
                </span>
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span>Mô hình:</span>
                  <code className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium text-[var(--ink-primary)] [overflow-wrap:break-word]">
                    {prediction.model_version}
                  </code>
                </span>
              </div>

              {prediction.is_locked && (
                <span className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-hit-soft)] px-2.5 py-1 font-semibold text-[var(--accent-hit)]">
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Đã khóa trước giờ bóng lăn</span>
                </span>
              )}
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
