"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Lock } from "lucide-react";
import { TeamCrest } from "@/components/TeamCrest";
import { TwoWayProbabilityBar } from "@/components/TwoWayProbabilityBar";
import {
  formatExpectedScore,
  formatFairOdds,
  formatPercent,
  formatSpreadLine,
  formatVietnamDateTime,
  formatVietnamTime,
} from "@/lib/format";
import { isValidTwoWayProbabilities, toNbaUrlId } from "@/lib/sport-queries";
import { resolveMatchBarColors } from "@/lib/team-colors";
import type { NbaMatchWithPrediction } from "@/lib/sport-types";

interface NbaAccordionListProps {
  matches: NbaMatchWithPrediction[];
  resetKey: string;
}

function getDefaultExpandedId(
  matches: NbaMatchWithPrediction[]
): string | null {
  for (const match of matches) {
    if (match.prediction) {
      return match.id;
    }
  }
  return null;
}

function formatStageLabel(stage: string | null): string | null {
  if (stage === "PLAY_IN") return "Play-In";
  if (stage === "PLAYOFFS") return "Playoffs";
  return null;
}

export function NbaAccordionList({ matches, resetKey }: NbaAccordionListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(() =>
    getDefaultExpandedId(matches)
  );
  const [openAnalysisId, setOpenAnalysisId] = useState<string | null>(null);

  useEffect(() => {
    setExpandedId(getDefaultExpandedId(matches));
    setOpenAnalysisId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const handleToggleRow = (matchId: string) => {
    setExpandedId((prev) => {
      if (prev === matchId) {
        setOpenAnalysisId(null);
        return null;
      }
      setOpenAnalysisId(null);
      return matchId;
    });
  };

  const handleToggleAnalysis = (matchId: string) => {
    setOpenAnalysisId((prev) => (prev === matchId ? null : matchId));
  };

  return (
    <section aria-label="NBA" className="surface-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 md:px-5 md:py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex h-[18px] items-center rounded-[3px] bg-[#263C85] px-1.5 text-[10px] font-bold tracking-wide text-[#F7F6FF] ring-1 ring-white/15"
          >
            NBA
          </span>
          <h2 className="text-[14.5px] font-bold text-[var(--ink-primary)] md:text-[15.5px]">
            Bóng rổ Mỹ
          </h2>
        </div>

        <span className="shrink-0 whitespace-nowrap text-[12.5px] font-medium text-[var(--ink-secondary)] tabular-nums">
          {matches.length} trận
        </span>
      </div>

      <div className="divide-y divide-[var(--border-subtle)]">
        {matches.map((match) => {
          const isExpanded = expandedId === match.id;
          const isAnalysisOpen = isExpanded && openAnalysisId === match.id;
          const rowPanelId = `nba-panel-${toNbaUrlId(match.id)}`;
          const analysisPanelId = `nba-analysis-${toNbaUrlId(match.id)}`;
          const { prediction } = match;
          const markets = prediction?.markets ?? null;
          const spread = markets?.spread ?? null;
          const total = markets?.total ?? null;
          const homeShort = match.home_team_short?.trim() || "Chủ";
          const awayShort = match.away_team_short?.trim() || "Khách";
          const probHome = markets?.moneyline?.prob_home ?? prediction?.prob_home;
          const probAway = markets?.moneyline?.prob_away ?? prediction?.prob_away;
          const hasValidMoneyline =
            prediction !== null && isValidTwoWayProbabilities(probHome, probAway);
          const spreadHomeLine =
            spread?.anchor_home_line ?? spread?.fair_home_line ?? null;
          const totalLine = total?.anchor_line ?? total?.fair_line ?? null;
          const colors = resolveMatchBarColors(
            match.home_team_name,
            match.away_team_name
          );
          const stageLabel = formatStageLabel(match.stage);
          const timeText = formatVietnamTime(match.utc_date);
          const hasScore =
            match.home_score != null &&
            match.away_score != null &&
            (match.status === "FINISHED" || match.status === "IN_PLAY");

          return (
            <article
              key={match.id}
              className={`transition-[background-color] duration-150 ${
                isExpanded ? "match-row-selected" : ""
              }`}
            >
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
                {/* Desktop */}
                <div className="hidden items-center gap-3 md:grid md:grid-cols-[20px_minmax(0,1fr)_82px_minmax(0,1fr)_20px]">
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
                        isExpanded ? "text-[17px]" : "text-[14.5px]"
                      }`}
                    >
                      {hasScore
                        ? `${match.home_score}–${match.away_score}`
                        : timeText}
                    </span>
                    {stageLabel && (
                      <span className="mt-0.5 block text-[10.5px] font-medium text-[var(--accent-lavender)]">
                        {stageLabel}
                      </span>
                    )}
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

                {/* Mobile */}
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
                          <span className="max-w-full text-[13px] font-semibold leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                            {match.home_team_name}
                          </span>
                        </div>

                        <div className="flex flex-col items-center justify-center pt-3">
                          <span className="text-[15.5px] font-bold leading-none text-[var(--ink-primary)] tabular-nums">
                            {hasScore
                              ? `${match.home_score}–${match.away_score}`
                              : timeText}
                          </span>
                        </div>

                        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                          <TeamCrest
                            name={match.away_team_name}
                            src={match.away_team_crest}
                            size="lg"
                          />
                          <span className="max-w-full text-[13px] font-semibold leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                            {match.away_team_name}
                          </span>
                        </div>
                      </div>
                      <ChevronDown
                        className="disclosure-chevron absolute right-0 top-3.5 h-4 w-4 shrink-0 rotate-180 text-[var(--ink-secondary)]"
                        aria-hidden="true"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-[54px_minmax(0,1fr)_18px] items-center gap-3">
                      <span className="text-[14px] font-bold text-[var(--ink-primary)] tabular-nums">
                        {hasScore
                          ? `${match.home_score}–${match.away_score}`
                          : timeText}
                      </span>

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <TeamCrest
                            name={match.home_team_name}
                            src={match.home_team_crest}
                            size="xs"
                          />
                          <span className="min-w-0 text-[13.5px] font-medium leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
                            {match.home_team_name}
                          </span>
                        </div>
                        <div className="flex min-w-0 items-center gap-2">
                          <TeamCrest
                            name={match.away_team_name}
                            src={match.away_team_crest}
                            size="xs"
                          />
                          <span className="min-w-0 text-[13.5px] font-medium leading-snug text-[var(--ink-primary)] [overflow-wrap:break-word]">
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
                        {hasValidMoneyline ? (
                          <TwoWayProbabilityBar
                            homeLabel={`${homeShort} thắng`}
                            awayLabel={`${awayShort} thắng`}
                            probHome={probHome}
                            probAway={probAway}
                            homeColor={colors.home}
                            awayColor={colors.away}
                            wholeNumbers
                          />
                        ) : (
                          <div className="rounded-lg bg-[var(--accent-warn-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-warn)]">
                            Chưa có xác suất đội thắng hợp lệ
                          </div>
                        )}

                        <div className="mt-3 grid grid-cols-2 gap-y-2.5 text-center tabular-nums md:grid-cols-3 md:gap-y-0">
                          <div className="border-r border-[var(--border-subtle)] px-2">
                            <p className="text-[11.5px] font-medium text-[var(--ink-secondary)] md:text-[12px]">
                              Chấp điểm
                            </p>
                            <p className="mt-0.5 text-[15px] font-bold text-[var(--ink-primary)] md:text-[16px]">
                              {spreadHomeLine !== null
                                ? `${homeShort} ${formatSpreadLine(spreadHomeLine)}`
                                : "—"}
                            </p>
                          </div>

                          <div className="px-2 md:border-r md:border-[var(--border-subtle)]">
                            <p className="text-[11.5px] font-medium text-[var(--ink-secondary)] md:text-[12px]">
                              Tài/Xỉu
                            </p>
                            <p className="mt-0.5 text-[15px] font-bold text-[var(--ink-primary)] md:text-[16px]">
                              {formatExpectedScore(totalLine)}
                            </p>
                          </div>

                          <div className="col-span-2 border-t border-[var(--border-subtle)] px-2 pt-2.5 md:col-span-1 md:border-t-0 md:pt-0">
                            <p className="text-[11.5px] font-medium text-[var(--ink-secondary)] md:text-[12px]">
                              Điểm dự đoán
                            </p>
                            <p className="mt-0.5 whitespace-nowrap text-[15px] font-bold text-[var(--ink-primary)] md:text-[16px]">
                              {formatExpectedScore(prediction.expected_home_score)}{" "}
                              –{" "}
                              {formatExpectedScore(prediction.expected_away_score)}
                            </p>
                          </div>
                        </div>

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
                              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                  <h3 className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                                    Kèo chấp điểm (Spread)
                                  </h3>
                                  {spread ? (
                                    <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                                      <table className="w-full border-collapse text-xs tabular-nums">
                                        <thead>
                                          <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-secondary)]">
                                            <th className="px-3 py-2 text-left font-medium">
                                              Mốc
                                            </th>
                                            <th className="px-2 py-2 text-right font-medium">
                                              {homeShort}
                                            </th>
                                            <th className="px-3 py-2 text-right font-medium">
                                              {awayShort}
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[var(--border-subtle)]">
                                          {spread.lines.map((line) => (
                                            <tr key={line.home_line}>
                                              <td className="px-3 py-2 font-bold text-[var(--ink-primary)]">
                                                {homeShort}{" "}
                                                {formatSpreadLine(line.home_line)}
                                              </td>
                                              <td className="px-2 py-2 text-right">
                                                {formatPercent(line.prob_home_cover)}{" "}
                                                <span className="text-[var(--ink-secondary)]">
                                                  ({formatFairOdds(line.prob_home_cover)})
                                                </span>
                                              </td>
                                              <td className="px-3 py-2 text-right">
                                                {formatPercent(line.prob_away_cover)}{" "}
                                                <span className="text-[var(--ink-secondary)]">
                                                  ({formatFairOdds(line.prob_away_cover)})
                                                </span>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  ) : (
                                    <p className="text-xs text-[var(--ink-secondary)]">
                                      Chưa có dữ liệu kèo chấp hợp lệ.
                                    </p>
                                  )}
                                </div>

                                <div className="space-y-2">
                                  <h3 className="text-[12.5px] font-semibold text-[var(--ink-primary)]">
                                    Tài / Xỉu tổng điểm (Total)
                                  </h3>
                                  {total ? (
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
                                          {total.lines.map((line) => (
                                            <tr key={line.line}>
                                              <td className="px-3 py-2 font-bold text-[var(--ink-primary)]">
                                                {formatExpectedScore(line.line)}
                                              </td>
                                              <td className="px-2 py-2 text-right">
                                                {formatPercent(line.prob_over)}{" "}
                                                <span className="text-[var(--ink-secondary)]">
                                                  ({formatFairOdds(line.prob_over)})
                                                </span>
                                              </td>
                                              <td className="px-3 py-2 text-right">
                                                {formatPercent(line.prob_under)}{" "}
                                                <span className="text-[var(--ink-secondary)]">
                                                  ({formatFairOdds(line.prob_under)})
                                                </span>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  ) : (
                                    <p className="text-xs text-[var(--ink-secondary)]">
                                      Chưa có dữ liệu Tài/Xỉu hợp lệ.
                                    </p>
                                  )}
                                </div>
                              </div>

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
                                  href={`/sports/nba/${toNbaUrlId(match.id)}`}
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
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--accent-warn-soft)] px-4 py-3 text-xs text-[var(--accent-warn)]">
                        <div>
                          <p className="font-semibold">
                            Đang chờ cập nhật xác suất
                          </p>
                          <p className="mt-0.5 opacity-90">
                            Chưa có dữ liệu mô hình cho trận NBA này.
                          </p>
                        </div>
                        <Link
                          href={`/sports/nba/${toNbaUrlId(match.id)}`}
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
}
