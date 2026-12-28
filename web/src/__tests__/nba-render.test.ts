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

import { NbaAccuracySection } from "@/components/NbaAccuracySection";
import { NbaMatchCard } from "@/components/NbaMatchCard";
import { NbaMatchDetailView } from "@/components/NbaMatchDetailView";
import { SportStatusNotice } from "@/components/SportStatusNotice";
import { computeNbaAccuracySummary } from "@/lib/sport-queries";
import {
  NBA_SAMPLE_EVALUATED_ROW,
  NBA_SAMPLE_MATCH,
} from "@/__tests__/fixtures/nba";

describe("NBA fixture HTML rendering", () => {
  it("renders NbaMatchCard with clean /sports/nba/401910945 URL, B2B badge, and metrics", () => {
    const html = renderToStaticMarkup(
      React.createElement(NbaMatchCard, { match: NBA_SAMPLE_MATCH })
    );
    expect(html).toContain('href="/sports/nba/401910945"');
    expect(html).toContain("Boston Celtics");
    expect(html).toContain("Los Angeles Lakers");
    expect(html).toContain("B2B");
    expect(html).toContain("BOS -6.5");
    expect(html).toContain("228.5");
    expect(html).toContain("117.4 – 111.2");

    const pendingHtml = renderToStaticMarkup(
      React.createElement(NbaMatchCard, {
        match: { ...NBA_SAMPLE_MATCH, prediction: null },
      })
    );
    expect(pendingHtml).toContain("Đang chờ cập nhật xác suất");

    const liveHorizontalHtml = renderToStaticMarkup(
      React.createElement(NbaMatchCard, {
        match: { ...NBA_SAMPLE_MATCH, status: "IN_PLAY" },
        layout: "horizontal",
      })
    );
    expect(liveHorizontalHtml).toContain("Đang đấu");
  });

  it("renders opposite spread signs, anchor highlight, lock, neutral site, and OT on detail view", () => {
    const html = renderToStaticMarkup(
      React.createElement(NbaMatchDetailView, { match: NBA_SAMPLE_MATCH })
    );
    expect(html).toContain("BOS -6.5");
    expect(html).toContain("LAL +6.5");
    expect(html).toContain("BOS -10.5");
    expect(html).toContain("LAL +10.5");
    expect(html).toContain("Trung tâm");
    expect(html).toContain("Đã khóa trước giờ bóng ném");
    expect(html).toContain("B2B");
    expect(html).toContain("Nghỉ 2 ngày");
    expect(html).toContain("Nghỉ 0 ngày");
    expect(html).toContain("228.6");
    expect(html).toContain("99.4");

    const positiveSpreadMatch = {
      ...NBA_SAMPLE_MATCH,
      prediction: {
        ...NBA_SAMPLE_MATCH.prediction!,
        markets: {
          ...NBA_SAMPLE_MATCH.prediction!.markets!,
          spread: {
            fair_home_line: 4.5,
            anchor_home_line: 4.5,
            lines: [
              {
                home_line: 4.5,
                prob_home_cover: 0.5,
                prob_away_cover: 0.5,
              },
            ],
          },
        },
      },
    };
    const posHtml = renderToStaticMarkup(
      React.createElement(NbaMatchDetailView, { match: positiveSpreadMatch })
    );
    expect(posHtml).toContain("BOS +4.5");
    expect(posHtml).toContain("LAL -4.5");

    const finishedHtml = renderToStaticMarkup(
      React.createElement(NbaMatchDetailView, {
        match: {
          ...NBA_SAMPLE_EVALUATED_ROW.match,
          prediction: NBA_SAMPLE_EVALUATED_ROW.prediction,
        },
      })
    );
    expect(finishedHtml).toContain("118 – 110");
    expect(finishedHtml).toContain("OT");
    expect(finishedHtml).toContain("Sân trung lập");
    expect(finishedHtml).toContain("Kết thúc");
  });

  it("guards invalid moneyline probabilities and missing sub-markets on detail view", () => {
    const html = renderToStaticMarkup(
      React.createElement(NbaMatchDetailView, {
        match: {
          ...NBA_SAMPLE_MATCH,
          prediction: {
            ...NBA_SAMPLE_MATCH.prediction!,
            prob_home: 0.9,
            prob_away: 0.9,
            markets: null,
          },
        },
      })
    );
    expect(html).toContain("Chưa có xác suất đội thắng hợp lệ");
    expect(html).toContain("Chưa có dữ liệu kèo chấp hợp lệ");
    expect(html).toContain("Chưa có dữ liệu Tài/Xỉu hợp lệ");
  });

  it("renders NBA accuracy section with 118-110 vs 228.6 => 0.6 điểm and distinguishes 0 from missing", () => {
    const sampleSummary = computeNbaAccuracySummary([
      NBA_SAMPLE_EVALUATED_ROW.prediction,
    ]);
    const html = renderToStaticMarkup(
      React.createElement(NbaAccuracySection, {
        summary: sampleSummary,
        recentRows: [NBA_SAMPLE_EVALUATED_ROW],
      })
    );
    expect(html).toContain("118 – 110");
    expect(html).toContain("228.6");
    expect(html).toContain("228");
    expect(html).toContain("0.6 điểm");
    expect(html).toContain("1.8 điểm");
    expect(html).toContain("Đúng");
    expect(html).toContain("OT");
    expect(html).toContain('href="/sports/nba/401910945"');

    const zeroSummary = computeNbaAccuracySummary([
      {
        hit_winner: false,
        brier_winner: 0,
        evaluation_details: {
          actual_margin: 0,
          actual_total: 0,
          margin_error: 0,
          total_error: 0,
        },
      },
    ]);
    const zeroHtml = renderToStaticMarkup(
      React.createElement(NbaAccuracySection, {
        summary: zeroSummary,
        recentRows: [
          {
            match: { ...NBA_SAMPLE_EVALUATED_ROW.match, periods: 4 },
            prediction: {
              ...NBA_SAMPLE_EVALUATED_ROW.prediction,
              hit_winner: false,
              brier_winner: 0,
              evaluation_details: {
                actual_margin: 0,
                actual_total: 0,
                margin_error: 0,
                total_error: 0,
              },
            },
          },
        ],
      })
    );
    expect(zeroHtml).toContain("0.000");
    expect(zeroHtml).toContain("0.0 điểm");
    expect(zeroHtml).toContain("Sai");

    const missingHtml = renderToStaticMarkup(
      React.createElement(NbaAccuracySection, {
        summary: computeNbaAccuracySummary([
          {
            hit_winner: null,
            brier_winner: null,
            evaluation_details: null,
          },
        ]),
        recentRows: [
          {
            match: NBA_SAMPLE_EVALUATED_ROW.match,
            prediction: {
              ...NBA_SAMPLE_EVALUATED_ROW.prediction,
              hit_winner: null,
              brier_winner: null,
              evaluation_details: null,
            },
          },
        ],
      })
    );
    expect(missingHtml).toContain("Chưa chấm");
    expect(missingHtml).toContain("—");
  });

  it("distinguishes unconfigured, schema_missing, error, and empty notices", () => {
    expect(
      renderToStaticMarkup(
        React.createElement(SportStatusNotice, { status: "unconfigured" })
      )
    ).toContain("Chưa cấu hình kết nối Supabase");

    expect(
      renderToStaticMarkup(
        React.createElement(SportStatusNotice, { status: "schema_missing" })
      )
    ).toContain("Dữ liệu NBA chưa được cung cấp");

    expect(
      renderToStaticMarkup(
        React.createElement(SportStatusNotice, {
          status: "error",
          errorMessage: "timeout",
        })
      )
    ).toContain("timeout");

    expect(
      renderToStaticMarkup(
        React.createElement(SportStatusNotice, {
          status: "empty",
          emptyTitle: "Chưa có trận NBA sắp đá",
        })
      )
    ).toContain("Chưa có trận NBA sắp đá");
  });
});
