import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("React", React);

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => React.createElement("a", { href, ...rest }, children),
}));

import { MatchAccordionList } from "@/components/MatchAccordionList";
import type { MatchWithPrediction } from "@/lib/types";

const sampleMatch: MatchWithPrediction = {
  id: 101,
  league_code: "PL",
  season: 2026,
  matchday: 30,
  utc_date: "2026-03-14T11:30:00Z",
  status: "SCHEDULED",
  home_team_id: 57,
  home_team_name: "Arsenal",
  home_team_crest: null,
  away_team_id: 61,
  away_team_name: "Chelsea",
  away_team_crest: null,
  home_goals: null,
  away_goals: null,
  updated_at: "2026-03-14T06:00:00Z",
  league: { code: "PL", name: "Premier League", country: "England", emblem_url: null },
  prediction: {
    id: 1,
    match_id: 101,
    model_version: "dixon_coles_v2",
    is_current: true,
    is_locked: true,
    calculated_at: "2026-03-14T05:00:00Z",
    expected_home_goals: 1.89,
    expected_away_goals: 1.07,
    prob_home: 0.57,
    prob_draw: 0.22,
    prob_away: 0.21,
    prob_over_15: 0.81,
    prob_over_25: 0.57,
    prob_over_35: 0.34,
    prob_btts_yes: 0.56,
    top_scores: [
      { home: 1, away: 1, prob: 0.12 },
      { home: 2, away: 1, prob: 0.11 },
      { home: 1, away: 0, prob: 0.09 },
      { home: 2, away: 0, prob: 0.08 },
      { home: 0, away: 1, prob: 0.06 },
      { home: 2, away: 2, prob: 0.05 },
    ],
    actual_outcome: null,
    brier_1x2: null,
    hit_1x2: null,
    hit_over_25: null,
    hit_btts: null,
    evaluated_at: null,
  },
};

const noPredMatch: MatchWithPrediction = {
  ...sampleMatch,
  id: 100,
  utc_date: "2026-03-14T09:00:00Z",
  home_team_name: "Newcastle",
  away_team_name: "Tottenham",
  prediction: null,
};

describe("MatchAccordionList rendering", () => {
  it("expands the first match with prediction by default and renders inline analysis markup", () => {
    const html = renderToStaticMarkup(
      React.createElement(MatchAccordionList, {
        resetKey: "2026-03-14:ALL",
        groups: [
          {
            leagueCode: "PL",
            matchday: 30,
            matches: [noPredMatch, sampleMatch],
          },
        ],
      })
    );

    expect(html).toContain("Premier League");
    expect(html).toContain("Vòng 30");
    // noPredMatch should stay collapsed while sampleMatch (first with prediction) is expanded
    expect(html).toContain('aria-controls="match-panel-100"');
    expect(html).toContain('id="match-panel-100" data-open="false"');
    expect(html).toContain('id="match-panel-101" data-open="true"');
    expect(html).toContain("Chủ thắng");
    expect(html).toContain("57%");
    expect(html).toContain("22%");
    expect(html).toContain("21%");
    expect(html).toContain("1.89 – 1.07");
    expect(html).toContain("1–1");
    expect(html).toContain("Xem phân tích");
    expect(html).toContain("Tỉ số (6 tỉ số có xác suất cao nhất)");
    expect(html).toContain("Tài / Xỉu 1.5, 2.5, 3.5");
    expect(html).toContain("Fair Odds 1X2 &amp; BTTS");
    expect(html).toContain('href="/match/101"');
    expect(html).toContain("Đã khóa");
    expect(html).toContain("analysis-toggle-btn");
    // Ensure missing prediction match never fabricates 0%
    expect(html).toContain("Đang chờ cập nhật xác suất");
  });

  it("rounds 1X2 integer labels via largest remainder to avoid 101% and syncs aria-label", () => {
    const html = renderToStaticMarkup(
      React.createElement(MatchAccordionList, {
        resetKey: "2027-01-02:PL",
        groups: [
          {
            leagueCode: "PL",
            matchday: 19,
            matches: [
              {
                ...sampleMatch,
                id: 202,
                home_team_name: "Leeds United FC",
                away_team_name: "Everton FC",
                prediction: {
                  ...sampleMatch.prediction!,
                  prob_home: 0.5066,
                  prob_draw: 0.2856,
                  prob_away: 0.2078,
                },
              },
            ],
          },
        ],
      })
    );

    expect(html).toContain(
      'aria-label="Xác suất 1X2: Chủ thắng 51%, Hòa 28%, Khách thắng 21%"'
    );
    expect(html).not.toContain(">29%<");
  });
});
