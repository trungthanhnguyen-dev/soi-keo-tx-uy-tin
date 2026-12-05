import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Lock } from "lucide-react";
import { ProbabilityBar } from "@/components/ProbabilityBar";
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
import { LEAGUE_DISPLAY_NAMES } from "@/lib/types";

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

function CrestBadge({ name, src }: { name: string; src: string | null }) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={40}
        height={40}
        className="h-10 w-10 shrink-0 object-contain"
      />
    );
  }

  const initial = name.trim().slice(0, 1).toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-sm font-bold text-[var(--ink-secondary)]"
    >
      {initial}
    </span>
  );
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
  const isFinished =
    match.status === "FINISHED" &&
    match.home_goals != null &&
    match.away_goals != null;

  const overUnderLines = prediction
    ? [
        { label: "1.5", over: prediction.prob_over_15 },
        { label: "2.5", over: prediction.prob_over_25 },
        { label: "3.5", over: prediction.prob_over_35 },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`/?league=${match.league_code}`}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-[var(--ink-secondary)] transition-[background-color,color] duration-150 hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại</span>
        </Link>

        <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-[var(--ink-secondary)]">
          <span className="rounded bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--ink-primary)]">
            {leagueName}
          </span>
          {match.matchday != null && <span>Vòng {match.matchday}</span>}
        </div>
      </div>

      {/* Match Header */}
      <section className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div aria-hidden="true" className="reef-gradient-ribbon h-1.5 w-full" />
        <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
            {formatVietnamTime(match.utc_date)}
          </span>
          <span>{formatVietnamDateGroup(match.utc_date)}</span>
        </div>

        <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
          <div className="flex flex-col items-center gap-2 text-center">
            <CrestBadge name={match.home_team_name} src={match.home_team_crest} />
            <h1 className="text-sm font-bold text-[var(--ink-primary)] sm:text-lg [overflow-wrap:break-word]">
              {match.home_team_name}
            </h1>
            <span className="text-xs text-[var(--ink-muted)]">Chủ nhà</span>
          </div>

          <div className="flex flex-col items-center gap-1 px-2 text-center">
            {isFinished ? (
              <>
                <span className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] tabular-nums sm:text-3xl">
                  {match.home_goals} - {match.away_goals}
                </span>
                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                  Kết thúc
                </span>
              </>
            ) : (
              <span className="text-sm font-semibold text-[var(--ink-muted)] sm:text-base">
                vs
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-2 text-center">
            <CrestBadge name={match.away_team_name} src={match.away_team_crest} />
            <p className="text-sm font-bold text-[var(--ink-primary)] sm:text-lg [overflow-wrap:break-word]">
              {match.away_team_name}
            </p>
            <span className="text-xs text-[var(--ink-muted)]">Đội khách</span>
          </div>
        </div>

        {prediction && (
          <div className="mt-5 flex items-center justify-center gap-4 border-t border-[var(--border-subtle)] pt-4 text-sm tabular-nums">
            <span className="text-[var(--ink-secondary)]">
              Bàn thắng kỳ vọng (xG):
            </span>
            <span className="font-bold text-[var(--ink-primary)]">
              {formatExpectedGoals(prediction.expected_home_goals)}
              <span className="mx-2 font-normal text-[var(--ink-muted)]">-</span>
              {formatExpectedGoals(prediction.expected_away_goals)}
            </span>
          </div>
        )}
        </div>
      </section>

      {!prediction ? (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] px-5 py-8 text-center text-[var(--accent-warn)]">
          <h2 className="text-base font-semibold">
            Đang chờ cập nhật xác suất
          </h2>
          <p className="mt-1 text-sm">
            Mô hình chưa sinh dự đoán trước trận cho cặp đấu này. Hệ thống tự
            động cập nhật lúc 06:00 và 18:00 giờ Việt Nam.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {/* 1. 1X2 Market */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Thắng / Hòa / Thua (1X2)
            </h2>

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
                  prob: prediction.prob_home,
                },
                { label: "Hòa", tag: "X", prob: prediction.prob_draw },
                {
                  label: `${match.away_team_name} thắng`,
                  tag: "2",
                  prob: prediction.prob_away,
                },
              ].map((row) => (
                <div
                  key={row.tag}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-secondary)]">
                      {row.tag}
                    </span>
                    <span className="truncate font-medium text-[var(--ink-primary)]">
                      {row.label}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-baseline gap-4">
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {formatPercent(row.prob)}
                    </span>
                    <span className="w-24 text-right text-xs text-[var(--ink-secondary)]">
                      Odds:{" "}
                      <strong className="text-sm font-semibold text-[var(--ink-primary)]">
                        {formatFairOdds(row.prob)}
                      </strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Over / Under Goals */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Tài / Xỉu bàn thắng
            </h2>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-left text-xs font-medium text-[var(--ink-muted)]">
                    <th className="py-2 pr-3 font-medium">Mốc bàn</th>
                    <th className="py-2 px-3 font-medium">Tài (Trên)</th>
                    <th className="py-2 pl-3 font-medium">Xỉu (Dưới)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {overUnderLines.map((line) => {
                    const underProb = complementProb(line.over);
                    return (
                      <tr key={line.label}>
                        <td className="py-3 pr-3 font-semibold text-[var(--ink-primary)]">
                          {line.label}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {formatPercent(line.over)}
                          </span>
                          <span className="ml-2 text-xs text-[var(--ink-secondary)]">
                            ({formatFairOdds(line.over)})
                          </span>
                        </td>
                        <td className="py-3 pl-3">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {formatPercent(underProb)}
                          </span>
                          <span className="ml-2 text-xs text-[var(--ink-secondary)]">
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

          {/* 3. BTTS */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Cả 2 đội cùng ghi bàn (BTTS)
            </h2>

            <div className="mt-3 grid grid-cols-2 gap-3 tabular-nums">
              {[
                { label: "Có", prob: prediction.prob_btts_yes },
                {
                  label: "Không",
                  prob: complementProb(prediction.prob_btts_yes),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg bg-[var(--bg-subtle)] px-4 py-3"
                >
                  <p className="text-xs font-medium text-[var(--ink-secondary)]">
                    {item.label}
                  </p>
                  <p className="mt-1 text-lg font-bold text-[var(--ink-primary)]">
                    {formatPercent(item.prob)}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    Odds công bằng:{" "}
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      {formatFairOdds(item.prob)}
                    </strong>
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Top 6 Correct Scores */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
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
                    className="flex items-center justify-between rounded-lg bg-[var(--bg-subtle)] px-3.5 py-2.5"
                  >
                    <span className="text-base font-bold text-[var(--ink-primary)]">
                      {score.home} - {score.away}
                    </span>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {formatPercent(score.prob)}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {formatFairOdds(score.prob)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Model Footer Metadata */}
          <footer className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--ink-secondary)]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                Cập nhật lúc:{" "}
                <strong className="font-medium text-[var(--ink-primary)] tabular-nums">
                  {formatVietnamDateTime(prediction.calculated_at)}
                </strong>
              </span>
              <span>
                Mô hình:{" "}
                <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--ink-primary)]">
                  {prediction.model_version}
                </code>
              </span>
            </div>

            {prediction.is_locked && (
              <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-home)]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đã khóa trước giờ bóng lăn</span>
              </span>
            )}
          </footer>
        </div>
      )}
    </div>
  );
}
