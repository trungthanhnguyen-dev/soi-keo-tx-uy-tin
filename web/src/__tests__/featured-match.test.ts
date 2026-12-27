import { describe, expect, it } from "vitest";
import {
  isValid1x2Probabilities,
  pickFeaturedMatch,
} from "@/lib/featured-match";
import type { MatchWithPrediction, Prediction } from "@/lib/types";

const ok: Prediction = {
  id: 10,
  match_id: 1,
  model_version: "dixon_coles_v1",
  is_current: true,
  is_locked: false,
  calculated_at: "2026-12-26T10:00:00Z",
  expected_home_goals: 1.5,
  expected_away_goals: 1.2,
  prob_home: 0.45,
  prob_draw: 0.27,
  prob_away: 0.28,
  prob_over_15: 0.78,
  prob_over_25: 0.54,
  prob_over_35: 0.31,
  prob_btts_yes: 0.52,
  top_scores: [{ home: 1, away: 1, prob: 0.12 }],
  actual_outcome: null,
  brier_1x2: null,
  hit_1x2: null,
  hit_over_25: null,
  hit_btts: null,
  evaluated_at: null,
};

function game(
  id: number,
  utcDate: string,
  prediction: Prediction | null
): MatchWithPrediction {
  return {
    id,
    league_code: "PL",
    season: 2026,
    matchday: 17,
    utc_date: utcDate,
    status: "SCHEDULED",
    home_team_id: id * 10 + 1,
    home_team_name: `Home Team ${id}`,
    home_team_crest: null,
    away_team_id: id * 10 + 2,
    away_team_name: `Away Team ${id}`,
    away_team_crest: null,
    home_goals: null,
    away_goals: null,
    updated_at: "2026-12-26T10:00:00Z",
    league: {
      code: "PL",
      name: "Premier League",
      country: "England",
      emblem_url: null,
    },
    prediction: prediction ? { ...prediction, match_id: id } : null,
  };
}

describe("pickFeaturedMatch", () => {
  const now = new Date("2026-12-26T17:00:00Z");
  const past = "2026-12-26T16:59:59Z";
  const soon = "2026-12-26T17:30:00Z";
  const late = "2026-12-26T20:00:00Z";

  it("chọn giờ gần nhất và ID nhỏ hơn khi trùng giờ mà không mutate mảng gốc", () => {
    const rows = [game(1, late, ok), game(8, soon, ok), game(3, soon, ok)];
    expect(pickFeaturedMatch(rows, now)?.id).toBe(3);
    expect(rows.map((m) => m.id)).toEqual([1, 8, 3]);
  });

  it("bỏ qua trận đã qua, đã đến giờ, thiếu dự đoán hoặc xác suất lỗi", () => {
    const rows = [
      game(1, past, ok),
      game(2, now.toISOString(), ok),
      game(3, soon, null),
      game(4, soon, { ...ok, prob_draw: NaN }),
      game(5, soon, { ...ok, prob_home: -0.05 }),
      game(6, soon, { ...ok, prob_away: 1.01 }),
      game(7, soon, { ...ok, prob_home: Infinity }),
      game(8, soon, { ...ok, is_current: false }),
      game(9, "invalid-date", ok),
    ];
    expect(pickFeaturedMatch(rows, now)).toBeNull();
    expect(pickFeaturedMatch([], now)).toBeNull();
  });

  it("chọn trận hợp lệ phía sau khi trận sớm hơn thiếu dự đoán hoặc đã qua giờ", () => {
    const rows = [
      game(1, past, ok),
      game(2, soon, null),
      game(3, late, ok),
    ];
    expect(pickFeaturedMatch(rows, now)?.id).toBe(3);
  });

  it("bỏ qua bộ xác suất 1X2 toàn 0 vì không hợp lệ", () => {
    const rows = [
      game(1, soon, { ...ok, prob_home: 0, prob_draw: 0, prob_away: 0 }),
    ];
    expect(pickFeaturedMatch(rows, now)).toBeNull();
  });

  it("từ chối bộ xác suất 1X2 có tổng khác 1 (như 0.9 / 0.9 / 0.9) và chọn trận hợp lệ sau", () => {
    const invalidHighSum = game(1, soon, {
      ...ok,
      prob_home: 0.9,
      prob_draw: 0.9,
      prob_away: 0.9,
    });
    const invalidLowSum = game(2, soon, {
      ...ok,
      prob_home: 0.5,
      prob_draw: 0.25,
      prob_away: 0.2498,
    });
    const validLater = game(3, late, ok);

    expect(isValid1x2Probabilities(invalidHighSum.prediction!)).toBe(false);
    expect(isValid1x2Probabilities(invalidLowSum.prediction!)).toBe(false);
    expect(
      isValid1x2Probabilities({
        prob_home: 0.5,
        prob_draw: 0.25,
        prob_away: 0.2502,
      })
    ).toBe(false);
    expect(
      isValid1x2Probabilities({
        prob_home: 0.3333,
        prob_draw: 0.3333,
        prob_away: 0.3333,
      })
    ).toBe(true);
    expect(pickFeaturedMatch([invalidHighSum], now)).toBeNull();
    expect(pickFeaturedMatch([invalidHighSum, invalidLowSum, validLater], now)?.id).toBe(3);
  });

  it("chấp nhận xác suất hợp lệ có chứa một cửa bằng 0 và từ chối mốc now không hợp lệ", () => {
    const zeroDraw = game(5, soon, {
      ...ok,
      prob_home: 0.6,
      prob_draw: 0,
      prob_away: 0.4,
    });
    expect(isValid1x2Probabilities(zeroDraw.prediction!)).toBe(true);
    expect(pickFeaturedMatch([zeroDraw], now)?.id).toBe(5);
    expect(pickFeaturedMatch([zeroDraw], new Date("invalid"))).toBeNull();
  });
});
