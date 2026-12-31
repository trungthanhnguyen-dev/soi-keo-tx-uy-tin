import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, BarChart3, Check, X } from "lucide-react";
import { NbaAccuracySection } from "@/components/NbaAccuracySection";
import { SportStatusNotice } from "@/components/SportStatusNotice";
import { TacticalPitchSvg } from "@/components/TacticalPitchSvg";
import { isValid1x2Probabilities } from "@/lib/featured-match";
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
import {
  getNbaAccuracySummary,
  getNbaEvaluatedHistory,
  normalizeAccuracyTab,
} from "@/lib/sport-queries";
import { isSupabaseConfigured } from "@/lib/supabase";
import { LEAGUE_OFFICIAL_NAMES } from "@/lib/types";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Độ chính xác mô hình | Soi Kèo TX Uy Tín",
  description:
    "Thống kê tỉ lệ đoán đúng và điểm Brier cho mô hình bóng đá và NBA trên các trận đã kết thúc.",
};

interface AccuracyPageProps {
  searchParams: Promise<{ tab?: string | string[] }>;
}

function HitBadge({ hit }: { hit: boolean | null }) {
  if (hit === true) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-hit-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-hit)]">
        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Đúng</span>
      </span>
    );
  }
  if (hit === false) {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-miss-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-miss)]">
        <X className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Sai</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
      Chưa chấm
    </span>
  );
}

function AccuracyHero({ subtitle }: { subtitle: string }) {
  return (
    <section className="hero-band relative overflow-hidden bg-[var(--bg-header)] text-[var(--header-ink)]">
      <div className="page-shell relative pb-6 pt-6 md:pb-7 md:pt-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 top-0 hidden w-[260px] overflow-hidden opacity-60 md:block lg:w-[390px] lg:opacity-75"
        >
          <TacticalPitchSvg />
        </div>
        <div className="relative z-10 space-y-2 md:max-w-[420px] lg:max-w-[540px]">
          <h1 className="display-title text-[var(--header-ink)]">
            Độ chính xác
          </h1>
          <p className="text-[13.5px] leading-relaxed text-[var(--header-ink-muted)] md:text-[14.5px]">
            {subtitle}
          </p>
        </div>
      </div>
    </section>
  );
}

export default async function AccuracyPage({ searchParams }: AccuracyPageProps) {
  const params = await searchParams;
  const activeTab = normalizeAccuracyTab(params.tab);

  if (activeTab === "nba") {
    const [summaryResult, historyResult] = await Promise.all([
      getNbaAccuracySummary(),
      getNbaEvaluatedHistory(20),
    ]);

    const blockingStatus =
      summaryResult.status !== "ok"
        ? summaryResult
        : historyResult.status !== "ok"
          ? historyResult
          : null;

    return (
      <div>
        <AccuracyHero subtitle="Chấm điểm tự động các dự đoán NBA đã khóa trước giờ bóng ném sau khi trận đấu kết thúc." />

        <div className="page-shell space-y-5 pb-4 pt-5 md:pt-6">
          <nav
            aria-label="Chọn bộ môn độ chính xác"
            className="flex items-center gap-5 border-b border-[var(--border-subtle)]"
          >
            <Link
              href="/accuracy"
              className="text-filter-tab min-h-10 pb-2 text-[13.5px] font-medium"
            >
              Bóng đá
            </Link>
            <Link
              href="/accuracy?tab=nba"
              aria-current="page"
              className="text-filter-tab text-filter-tab--active min-h-10 pb-2 text-[13.5px] font-semibold"
            >
              NBA
            </Link>
          </nav>

          {blockingStatus ? (
            <SportStatusNotice
              status={
                blockingStatus.status as
                  | "unconfigured"
                  | "schema_missing"
                  | "error"
              }
              scopeLabel="NBA"
              errorMessage={blockingStatus.errorMessage}
            />
          ) : (
            <NbaAccuracySection
              summary={summaryResult.data}
              recentRows={historyResult.data}
            />
          )}
        </div>
      </div>
    );
  }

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
    <div>
      <AccuracyHero subtitle="Chấm điểm tự động các dự đoán đã khóa trước giờ bóng lăn sau khi trận đấu kết thúc." />

      <div className="page-shell space-y-5 pb-4 pt-5 md:pt-6">
        <nav
          aria-label="Chọn bộ môn độ chính xác"
          className="flex items-center gap-5 border-b border-[var(--border-subtle)]"
        >
          <Link
            href="/accuracy"
            aria-current="page"
            className="text-filter-tab text-filter-tab--active min-h-10 pb-2 text-[13.5px] font-semibold"
          >
            Bóng đá
          </Link>
          <Link
            href="/accuracy?tab=nba"
            className="text-filter-tab min-h-10 pb-2 text-[13.5px] font-medium"
          >
            NBA
          </Link>
        </nav>

        {!configured && (
          <div
            role="status"
            className="surface-card flex items-start gap-3 bg-[var(--accent-warn-soft)] p-4 text-sm text-[var(--accent-warn)]"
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

        {/* Summary Metrics strip */}
        <section
          aria-label="Tổng hợp độ chính xác"
          className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5"
        >
          {summaryCards.map((card, index) => (
            <div
              key={card.label}
              className={`surface-card flex flex-col p-4 ${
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

        {/* Recent 20 Evaluated Matches */}
        <section className="surface-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3.5 sm:px-5">
            <h2 className="text-[14.5px] font-bold text-[var(--ink-primary)] sm:text-[15.5px]">
              20 trận chấm điểm gần nhất
            </h2>
            <span className="text-xs font-medium text-[var(--ink-secondary)] tabular-nums">
              Hiển thị {recentRows.length} / {summary.total}
            </span>
          </div>

          {recentRows.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <BarChart3
                className="mx-auto h-7 w-7 text-[var(--ink-secondary)]"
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
              {/* Mobile & tablet rows (< lg) */}
              <div className="divide-y divide-[var(--border-subtle)] lg:hidden">
                {recentRows.map(({ match, prediction }) => {
                  const hasValid1x2 = isValid1x2Probabilities(prediction);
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
                  const leagueLabel =
                    LEAGUE_OFFICIAL_NAMES[match.league_code] ?? match.league_code;
                  const scoreText =
                    match.home_goals != null && match.away_goals != null
                      ? `${match.home_goals} – ${match.away_goals}`
                      : "Chưa có";

                  return (
                    <article key={prediction.id} className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--ink-primary)]">
                            {leagueLabel}
                          </span>
                          <span className="tabular-nums">
                            {formatVietnamDateTime(match.utc_date)}
                          </span>
                        </div>
                        <code className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                          {prediction.model_version}
                        </code>
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <Link
                          href={`/match/${match.id}`}
                          className="inline-flex min-h-10 min-w-0 flex-1 items-center text-sm font-bold leading-snug text-[var(--ink-primary)] transition-[color] duration-150 hover:text-[var(--accent-lavender)] sm:text-[15px] [overflow-wrap:break-word]"
                        >
                          {match.home_team_name} vs {match.away_team_name}
                        </Link>
                        <span className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-sm font-bold text-[var(--ink-primary)] tabular-nums">
                          {scoreText}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs tabular-nums">
                        <div className="space-y-1.5">
                          <p className="leading-snug text-[var(--ink-secondary)]">
                            <span className="block font-medium text-[var(--ink-muted)]">
                              1X2
                            </span>
                            <span className="text-[var(--ink-primary)]">
                              {hasValid1x2
                                ? `${topPick.label} ${formatPercent(topPick.prob)}`
                                : "Chưa hợp lệ"}
                            </span>
                          </p>
                          <HitBadge hit={prediction.hit_1x2} />
                        </div>

                        <div className="space-y-1.5">
                          <p className="leading-snug text-[var(--ink-secondary)]">
                            <span className="block font-medium text-[var(--ink-muted)]">
                              T/X 2.5
                            </span>
                            <span className="text-[var(--ink-primary)]">
                              {overUnderPick.label}{" "}
                              {formatPercent(overUnderPick.prob)}
                            </span>
                          </p>
                          <HitBadge hit={prediction.hit_over_25} />
                        </div>

                        <div className="space-y-1.5">
                          <p className="leading-snug text-[var(--ink-secondary)]">
                            <span className="block font-medium text-[var(--ink-muted)]">
                              BTTS
                            </span>
                            <span className="text-[var(--ink-primary)]">
                              {bttsPick.label} {formatPercent(bttsPick.prob)}
                            </span>
                          </p>
                          <HitBadge hit={prediction.hit_btts} />
                        </div>
                      </div>

                      <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
                        Brier 1X2:{" "}
                        <strong className="font-bold text-[var(--ink-primary)]">
                          {formatBrier(prediction.brier_1x2)}
                        </strong>
                      </p>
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
                      <th className="px-3 py-3 font-semibold">Dự đoán 1X2</th>
                      <th className="px-3 py-3 font-semibold">Tài/Xỉu 2.5</th>
                      <th className="px-3 py-3 font-semibold">BTTS</th>
                      <th className="py-3 pl-3 pr-5 text-right font-semibold">
                        Brier / Mô hình
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {recentRows.map(({ match, prediction }) => {
                      const hasValid1x2 = isValid1x2Probabilities(prediction);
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
                      const leagueLabel =
                        LEAGUE_OFFICIAL_NAMES[match.league_code] ??
                        match.league_code;
                      const scoreText =
                        match.home_goals != null && match.away_goals != null
                          ? `${match.home_goals} – ${match.away_goals}`
                          : "Chưa có";

                      return (
                        <tr
                          key={prediction.id}
                          className="transition-[background-color] duration-150 hover:bg-white/[0.025]"
                        >
                          <td className="py-3.5 pl-5 pr-3">
                            <Link
                              href={`/match/${match.id}`}
                              className="font-bold text-[var(--ink-primary)] transition-[color] duration-150 hover:text-[var(--accent-lavender)] [overflow-wrap:break-word]"
                            >
                              {match.home_team_name} vs {match.away_team_name}
                            </Link>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]">
                              <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium text-[var(--ink-primary)]">
                                {leagueLabel}
                              </span>
                              <span>
                                {formatVietnamDateTime(match.utc_date)}
                              </span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 font-bold text-[var(--ink-primary)]">
                            {scoreText}
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex flex-col items-start gap-1.5">
                              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                                {hasValid1x2
                                  ? `${topPick.label} ${formatPercent(topPick.prob)}`
                                  : "Chưa hợp lệ"}
                              </span>
                              <HitBadge hit={prediction.hit_1x2} />
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex flex-col items-start gap-1.5">
                              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                                {overUnderPick.label}{" "}
                                {formatPercent(overUnderPick.prob)}
                              </span>
                              <HitBadge hit={prediction.hit_over_25} />
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex flex-col items-start gap-1.5">
                              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                                {bttsPick.label} {formatPercent(bttsPick.prob)}
                              </span>
                              <HitBadge hit={prediction.hit_btts} />
                            </div>
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right">
                            <div className="font-bold text-[var(--ink-primary)]">
                              {formatBrier(prediction.brier_1x2)}
                            </div>
                            <code className="mt-1 inline-block rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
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
    </div>
  );
}
