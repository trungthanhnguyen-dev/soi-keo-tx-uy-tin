"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Lock } from "lucide-react";
import { LeagueFlag } from "@/components/LeagueFlag";
import { ProbabilityBar } from "@/components/ProbabilityBar";
import { TeamCrest } from "@/components/TeamCrest";
import { isValid1x2Probabilities } from "@/lib/featured-match";
import {
  complementProb,
  formatExpectedGoals,
  formatFairOdds,
  formatPercent,
  formatVietnamDateTime,
  formatVietnamTime,
  formatWholePercent,
} from "@/lib/format";
import { resolveMatchBarColors } from "@/lib/team-colors";
import {
  LEAGUE_OFFICIAL_NAMES,
  type LeagueCode,
  type MatchWithPrediction,
} from "@/lib/types";

interface MatchAccordionListProps {
  groups: Array<{
    leagueCode: LeagueCode;
    matchday: number | null;
    matches: MatchWithPrediction[];
  }>;
  resetKey: string;
}

function getDefaultExpandedId(
  groups: MatchAccordionListProps["groups"]
): number | null {
  for (const group of groups) {
    for (const match of group.matches) {
      if (match.prediction) {
        return match.id;
      }
    }
  }
  return null;
}

export function MatchAccordionList({
  groups,
  resetKey,
}: MatchAccordionListProps) {
  const [expandedId, setExpandedId] = useState<number | null>(() =>
    getDefaultExpandedId(groups)
  );
  const [openAnalysisId, setOpenAnalysisId] = useState<number | null>(null);

  useEffect(() => {
    setExpandedId(getDefaultExpandedId(groups));
    setOpenAnalysisId(null);
    // Reset only when date/league filter changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const handleToggleRow = (matchId: number) => {
    setExpandedId((prev) => {
      if (prev === matchId) {
        setOpenAnalysisId(null);
        return null;
      }
      setOpenAnalysisId(null);
      return matchId;
    });
  };

  const handleToggleAnalysis = (matchId: number) => {
    setOpenAnalysisId((prev) => (prev === matchId ? null : matchId));
  };

  return (
    <div className="space-y-3.5 md:space-y-4">
      {groups.map((group) => {
        const leagueTitle = LEAGUE_OFFICIAL_NAMES[group.leagueCode];

        return (
          <section
            key={group.leagueCode}
            aria-label={leagueTitle}
            className="surface-card overflow-hidden"
          >
            {/* League header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-2.5 md:px-5 md:py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <LeagueFlag code={group.leagueCode} />
                <h2 className="truncate text-[14.5px] font-bold text-[var(--ink-primary)] md:text-[15px]">
                  {leagueTitle}
                </h2>
              </div>

              {group.matchday != null && (
                <span className="shrink-0 whitespace-nowrap text-[12px] font-medium text-[var(--ink-secondary)] tabular-nums md:text-[12.5px]">
                  Vòng {group.matchday}
                </span>
              )}
            </div>

            {/* Match rows */}
            <div className="divide-y divide-[var(--border-subtle)]">
              {group.matches.map((match) => {
                const isExpanded = expandedId === match.id;
                const isAnalysisOpen =
                  isExpanded && openAnalysisId === match.id;
                const rowPanelId = `match-panel-${match.id}`;
                const analysisPanelId = `match-analysis-${match.id}`;
                const prediction = match.prediction;
                const hasValid1x2 = prediction
                  ? isValid1x2Probabilities(prediction)
                  : false;
                const colors = resolveMatchBarColors(
                  match.home_team_name,
                  match.away_team_name
                );
                const topScore = prediction?.top_scores?.[0] ?? null;
                const timeText = formatVietnamTime(match.utc_date);
                const hasXg =
                  prediction != null &&
                  prediction.expected_home_goals != null &&
                  Number.isFinite(prediction.expected_home_goals) &&
                  prediction.expected_away_goals != null &&
                  Number.isFinite(prediction.expected_away_goals);

                const overUnderLines = prediction
                  ? [
                      { label: "1.5", over: prediction.prob_over_15 },
                      { label: "2.5", over: prediction.prob_over_25 },
                      { label: "3.5", over: prediction.prob_over_35 },
                    ]
                  : [];

                return (
                  <article
                    key={match.id}
                    className={`transition-[background-color] duration-150 ${
                      isExpanded ? "match-row-selected" : ""
                    }`}
                  >
                    {/* Header toggle button */}
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={rowPanelId}
                      onClick={() => handleToggleRow(match.id)}
                      className={`group w-full cursor-pointer text-left transition-[background-color] duration-150 ${
                        isExpanded
                          ? "px-3 pb-2.5 pt-3.5 md:px-5 md:pb-3 md:pt-4"
                          : "min-h-[60px] px-3 py-2 hover:bg-white/[0.03] md:px-5 md:py-2.5"
                      }`}
                    >
                      {/* Desktop layout: symmetric time in center, chevron on far right */}
                      <div className="hidden items-center gap-3 md:grid md:grid-cols-[20px_minmax(0,1fr)_68px_minmax(0,1fr)_20px]">
                        <span aria-hidden="true" />

                        <div className="flex min-w-0 items-center justify-end gap-3 text-right">
                          <span
                            className={`min-w-0 font-semibold leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word] ${
                              isExpanded ? "text-[16px]" : "text-[14.5px]"
                            }`}
                          >
                            {match.home_team_name}
                          </span>
                          <TeamCrest
                            name={match.home_team_name}
                            src={match.home_team_crest}
                            size={isExpanded ? "lg" : "sm"}
                          />
                        </div>

                        <div className="text-center">
                          <span
                            className={`font-bold text-[var(--ink-primary)] tabular-nums ${
                              isExpanded ? "text-[18px]" : "text-[15px]"
                            }`}
                          >
                            {timeText}
                          </span>
                        </div>

                        <div className="flex min-w-0 items-center justify-start gap-3 text-left">
                          <TeamCrest
                            name={match.away_team_name}
                            src={match.away_team_crest}
                            size={isExpanded ? "lg" : "sm"}
                          />
                          <span
                            className={`min-w-0 font-semibold leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word] ${
                              isExpanded ? "text-[16px]" : "text-[14.5px]"
                            }`}
                          >
                            {match.away_team_name}
                          </span>
                        </div>

                        <div className="flex items-center justify-end">
                          <ChevronDown
                            className={`disclosure-chevron h-4 w-4 shrink-0 text-[var(--ink-secondary)] ${
                              isExpanded ? "rotate-180" : "rotate-0"
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      {/* Mobile layout: collapsed = stacked vertically right of time; expanded = centered time across full row */}
                      <div className="md:hidden">
                        {isExpanded ? (
                          <div className="relative">
                            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 min-[360px]:gap-3">
                              <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                                <TeamCrest
                                  name={match.home_team_name}
                                  src={match.home_team_crest}
                                  size="lg"
                                />
                                <span className="max-w-full text-[13px] font-semibold leading-snug text-[var(--ink-primary)] min-[360px]:text-[13.5px] [overflow-wrap:break-word]">
                                  {match.home_team_name}
                                </span>
                              </div>

                              <div className="flex flex-col items-center justify-center pt-3 min-[360px]:pt-3.5">
                                <span className="text-[16px] font-bold leading-none text-[var(--ink-primary)] tabular-nums min-[360px]:text-[17px]">
                                  {timeText}
                                </span>
                              </div>

                              <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                                <TeamCrest
                                  name={match.away_team_name}
                                  src={match.away_team_crest}
                                  size="lg"
                                />
                                <span className="max-w-full text-[13px] font-semibold leading-snug text-[var(--ink-primary)] min-[360px]:text-[13.5px] [overflow-wrap:break-word]">
                                  {match.away_team_name}
                                </span>
                              </div>
                            </div>

                            {/* Independent chevron so center kickoff time stays dead center at 50% */}
                            <ChevronDown
                              className="disclosure-chevron absolute right-0 top-3.5 h-4 w-4 shrink-0 rotate-180 text-[var(--ink-secondary)]"
                              aria-hidden="true"
                            />
                          </div>
                        ) : (
                          <div className="grid grid-cols-[48px_minmax(0,1fr)_18px] items-center gap-2.5 min-[360px]:grid-cols-[54px_minmax(0,1fr)_18px] min-[360px]:gap-3">
                            <span className="text-[14px] font-bold text-[var(--ink-primary)] tabular-nums min-[360px]:text-[14.5px]">
                              {timeText}
                            </span>

                            <div className="min-w-0 space-y-1">
                              <div className="flex min-w-0 items-center gap-2">
                                <TeamCrest
                                  name={match.home_team_name}
                                  src={match.home_team_crest}
                                  size="xs"
                                />
                                <span className="min-w-0 text-[13.5px] font-medium leading-snug text-[var(--ink-primary)] min-[360px]:text-[14px] [overflow-wrap:break-word]">
                                  {match.home_team_name}
                                </span>
                              </div>
                              <div className="flex min-w-0 items-center gap-2">
                                <TeamCrest
                                  name={match.away_team_name}
                                  src={match.away_team_crest}
                                  size="xs"
                                />
                                <span className="min-w-0 text-[13.5px] font-medium leading-snug text-[var(--ink-primary)] min-[360px]:text-[14px] [overflow-wrap:break-word]">
                                  {match.away_team_name}
                                </span>
                              </div>
                            </div>

                            <ChevronDown
                              className="disclosure-chevron h-4 w-4 shrink-0 justify-self-end text-[var(--ink-secondary)]"
                              aria-hidden="true"
                            />
                          </div>
                        )}
                      </div>
                    </button>

                    {/* Expandable match summary + inline analysis */}
                    <div
                      id={rowPanelId}
                      data-open={isExpanded ? "true" : "false"}
                      aria-hidden={!isExpanded}
                      className={`disclosure-grid ${
                        isExpanded ? "visible" : "invisible pointer-events-none"
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="px-3 pb-3 md:px-5 md:pb-3.5">
                          {prediction ? (
                            <div className="mx-auto w-full max-w-[710px]">
                              {/* 1X2 Probability bar with team colors & largest-remainder rounding */}
                              {hasValid1x2 ? (
                                <ProbabilityBar
                                  probHome={prediction.prob_home}
                                  probDraw={prediction.prob_draw}
                                  probAway={prediction.prob_away}
                                  homeColor={colors.home}
                                  drawColor={colors.draw}
                                  awayColor={colors.away}
                                  labelStyle="full"
                                  wholeNumbers
                                />
                              ) : (
                                <div className="rounded-lg bg-[var(--accent-warn-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-warn)]">
                                  Chưa có xác suất 1X2 hợp lệ
                                </div>
                              )}

                              {/* 4 secondary metrics: 2x2 on mobile, 4-col with vertical dividers on desktop */}
                              <div className="mt-3 grid grid-cols-2 gap-y-2.5 text-center tabular-nums md:grid-cols-4 md:gap-y-0">
                                <div className="border-r border-[var(--border-subtle)] px-2">
                                  <p className="text-[11.5px] font-medium text-[var(--ink-secondary)] md:text-[12px]">
                                    Tài 2.5
                                  </p>
                                  <p className="mt-0.5 text-[15px] font-bold text-[var(--ink-primary)] md:text-[16px]">
                                    {formatWholePercent(prediction.prob_over_25)}
                                  </p>
                                </div>

                                <div className="px-2 md:border-r md:border-[var(--border-subtle)]">
                                  <p className="text-[11.5px] font-medium text-[var(--ink-secondary)] md:text-[12px]">
                                    Cả hai ghi bàn
                                  </p>
                                  <p className="mt-0.5 text-[15px] font-bold text-[var(--ink-primary)] md:text-[16px]">
                                    {formatWholePercent(prediction.prob_btts_yes)}
                                  </p>
                                </div>

                                <div className="border-r border-[var(--border-subtle)] px-2">
                                  <p className="text-[11.5px] font-medium text-[var(--ink-secondary)] md:text-[12px]">
                                    Bàn kỳ vọng
                                  </p>
                                  <p className="mt-0.5 whitespace-nowrap text-[14.5px] font-bold text-[var(--ink-primary)] md:text-[16px]">
                                    {hasXg
                                      ? `${formatExpectedGoals(prediction.expected_home_goals)} – ${formatExpectedGoals(prediction.expected_away_goals)}`
                                      : "—"}
                                  </p>
                                </div>

                                <div className="px-2">
                                  <p className="text-[11.5px] font-medium text-[var(--ink-secondary)] md:text-[12px]">
                                    Tỉ số dễ gặp
                                  </p>
                                  <p className="mt-0.5 whitespace-nowrap text-[15px] font-bold text-[var(--ink-primary)] md:text-[16px]">
                                    {topScore
                                      ? `${topScore.home}–${topScore.away}`
                                      : "—"}
                                  </p>
                                </div>
                              </div>

                              {/* Analysis toggle button (required ChevronDown, no right shift, no underline) */}
                              <div className="mt-2 flex justify-center md:mt-2.5">
                                <button
                                  type="button"
                                  aria-expanded={isAnalysisOpen}
                                  aria-controls={analysisPanelId}
                                  tabIndex={isExpanded ? 0 : -1}
                                  onClick={() => handleToggleAnalysis(match.id)}
                                  className="analysis-toggle-btn text-[13.5px]"
                                >
                                  <span>
                                    {isAnalysisOpen
                                      ? "Thu gọn phân tích"
                                      : "Xem phân tích"}
                                  </span>
                                  <ChevronDown
                                    className={`disclosure-chevron h-4 w-4 shrink-0 ${
                                      isAnalysisOpen ? "rotate-180" : "rotate-0"
                                    }`}
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>

                              {/* Inline expanded analysis drawer (margin/padding lives INSIDE overflow-hidden so closed state takes 0px) */}
                              <div
                                id={analysisPanelId}
                                data-open={isAnalysisOpen ? "true" : "false"}
                                aria-hidden={!isAnalysisOpen}
                                className={`disclosure-grid ${
                                  isAnalysisOpen
                                    ? "visible"
                                    : "invisible pointer-events-none"
                                }`}
                              >
                                <div className="overflow-hidden">
                                  <div className="mt-3 space-y-4 border-t border-[var(--border-subtle)] pt-4">
                                    {/* Top 6 Correct Scores */}
                                    <div className="space-y-2.5">
                                      <h3 className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                                        Tỉ số (6 tỉ số có xác suất cao nhất)
                                      </h3>
                                      {prediction.top_scores.length === 0 ? (
                                        <p className="text-xs text-[var(--ink-secondary)]">
                                          Chưa có dữ liệu phân bố tỉ số.
                                        </p>
                                      ) : (
                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 tabular-nums">
                                          {prediction.top_scores
                                            .slice(0, 6)
                                            .map((score) => (
                                              <div
                                                key={`${score.home}-${score.away}`}
                                                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
                                              >
                                                <span className="whitespace-nowrap text-[14px] font-bold text-[var(--ink-primary)]">
                                                  {score.home}–{score.away}
                                                </span>
                                                <div className="text-right">
                                                  <p className="text-[12.5px] font-bold text-[var(--ink-primary)]">
                                                    {formatPercent(score.prob)}
                                                  </p>
                                                  <p className="text-[11px] text-[var(--ink-secondary)]">
                                                    Fair {formatFairOdds(score.prob)}
                                                  </p>
                                                </div>
                                              </div>
                                            ))}
                                        </div>
                                      )}
                                    </div>

                                    {/* Over/Under 1.5, 2.5, 3.5 + Fair Odds 1X2/BTTS */}
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                      <div className="space-y-2">
                                        <h3 className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                                          Tài / Xỉu 1.5, 2.5, 3.5
                                        </h3>
                                        <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                                          <table className="w-full border-collapse text-xs tabular-nums">
                                            <thead>
                                              <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-secondary)]">
                                                <th className="px-3 py-2 text-left font-medium">
                                                  Mốc
                                                </th>
                                                <th className="px-2 py-2 text-right font-medium">
                                                  Tài
                                                </th>
                                                <th className="px-3 py-2 text-right font-medium">
                                                  Xỉu
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[var(--border-subtle)]">
                                              {overUnderLines.map((line) => {
                                                const underProb = complementProb(
                                                  line.over
                                                );
                                                return (
                                                  <tr key={line.label}>
                                                    <td className="px-3 py-2 font-bold text-[var(--ink-primary)]">
                                                      {line.label}
                                                    </td>
                                                    <td className="px-2 py-2 text-right">
                                                      <span className="font-semibold text-[var(--ink-primary)]">
                                                        {formatPercent(line.over)}
                                                      </span>{" "}
                                                      <span className="text-[var(--ink-secondary)]">
                                                        ({formatFairOdds(line.over)})
                                                      </span>
                                                    </td>
                                                    <td className="px-3 py-2 text-right">
                                                      <span className="font-semibold text-[var(--ink-primary)]">
                                                        {formatPercent(underProb)}
                                                      </span>{" "}
                                                      <span className="text-[var(--ink-secondary)]">
                                                        ({formatFairOdds(underProb)})
                                                      </span>
                                                    </td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>

                                      <div className="space-y-2">
                                        <h3 className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                                          Fair Odds 1X2 & BTTS
                                        </h3>
                                        <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                                          <table className="w-full border-collapse text-xs tabular-nums">
                                            <thead>
                                              <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-secondary)]">
                                                <th className="px-3 py-2 text-left font-medium">
                                                  Cửa
                                                </th>
                                                <th className="px-2 py-2 text-right font-medium">
                                                  Xác suất
                                                </th>
                                                <th className="px-3 py-2 text-right font-medium">
                                                  Fair Odds
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[var(--border-subtle)]">
                                              <tr>
                                                <td className="px-3 py-2 font-medium text-[var(--ink-primary)]">
                                                  Chủ thắng (1)
                                                </td>
                                                <td className="px-2 py-2 text-right font-semibold text-[var(--ink-primary)]">
                                                  {hasValid1x2
                                                    ? formatPercent(prediction.prob_home)
                                                    : "—"}
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold text-[var(--accent-lavender)]">
                                                  {hasValid1x2
                                                    ? formatFairOdds(prediction.prob_home)
                                                    : "—"}
                                                </td>
                                              </tr>
                                              <tr>
                                                <td className="px-3 py-2 font-medium text-[var(--ink-primary)]">
                                                  Hòa (X)
                                                </td>
                                                <td className="px-2 py-2 text-right font-semibold text-[var(--ink-primary)]">
                                                  {hasValid1x2
                                                    ? formatPercent(prediction.prob_draw)
                                                    : "—"}
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold text-[var(--accent-lavender)]">
                                                  {hasValid1x2
                                                    ? formatFairOdds(prediction.prob_draw)
                                                    : "—"}
                                                </td>
                                              </tr>
                                              <tr>
                                                <td className="px-3 py-2 font-medium text-[var(--ink-primary)]">
                                                  Khách thắng (2)
                                                </td>
                                                <td className="px-2 py-2 text-right font-semibold text-[var(--ink-primary)]">
                                                  {hasValid1x2
                                                    ? formatPercent(prediction.prob_away)
                                                    : "—"}
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold text-[var(--accent-lavender)]">
                                                  {hasValid1x2
                                                    ? formatFairOdds(prediction.prob_away)
                                                    : "—"}
                                                </td>
                                              </tr>
                                              <tr>
                                                <td className="px-3 py-2 font-medium text-[var(--ink-primary)]">
                                                  BTTS Có / Không
                                                </td>
                                                <td className="px-2 py-2 text-right font-semibold text-[var(--ink-primary)]">
                                                  {formatPercent(prediction.prob_btts_yes)} /{" "}
                                                  {formatPercent(
                                                    complementProb(prediction.prob_btts_yes)
                                                  )}
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold text-[var(--accent-lavender)]">
                                                  {formatFairOdds(prediction.prob_btts_yes)} /{" "}
                                                  {formatFairOdds(
                                                    complementProb(prediction.prob_btts_yes)
                                                  )}
                                                </td>
                                              </tr>
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Metadata & link to dedicated match detail route */}
                                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-secondary)]">
                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <span className="tabular-nums">
                                          Cập nhật:{" "}
                                          <strong className="font-semibold text-[var(--ink-primary)]">
                                            {formatVietnamDateTime(prediction.calculated_at)}
                                          </strong>
                                        </span>
                                        <code className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] text-[var(--ink-primary)]">
                                          {prediction.model_version}
                                        </code>
                                        {prediction.is_locked && (
                                          <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-hit-soft)] px-2 py-0.5 font-semibold text-[var(--accent-hit)]">
                                            <Lock
                                              className="h-3 w-3 shrink-0"
                                              aria-hidden="true"
                                            />
                                            <span>Đã khóa</span>
                                          </span>
                                        )}
                                      </div>

                                      <Link
                                        href={`/match/${match.id}`}
                                        tabIndex={isAnalysisOpen ? 0 : -1}
                                        className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 font-semibold text-[var(--accent-lavender)] transition-[background-color] duration-150 hover:bg-[var(--accent-lavender-soft)]"
                                      >
                                        <span>Trang chi tiết</span>
                                        <ArrowUpRight
                                          className="h-3.5 w-3.5 shrink-0"
                                          aria-hidden="true"
                                        />
                                      </Link>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="mx-auto flex w-full max-w-[710px] flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--accent-warn-soft)] px-4 py-3 text-xs text-[var(--accent-warn)]">
                              <div>
                                <p className="font-semibold">
                                  Đang chờ cập nhật xác suất
                                </p>
                                <p className="mt-0.5 opacity-90">
                                  Chưa có dữ liệu dự đoán trước trận cho cặp đấu này.
                                </p>
                              </div>
                              <Link
                                href={`/match/${match.id}`}
                                tabIndex={isExpanded ? 0 : -1}
                                className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 font-semibold text-[var(--accent-warn)] underline-offset-2 hover:underline"
                              >
                                <span>Xem chi tiết</span>
                                <ArrowUpRight
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              </Link>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
