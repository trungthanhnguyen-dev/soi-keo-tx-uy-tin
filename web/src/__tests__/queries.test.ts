import { afterEach, describe, expect, it } from "vitest";
import {
  computeAccuracySummary,
  getEvaluatedHistory,
  getMatchDetail,
  getUpcomingMatches,
  groupMatchesByVietnamDate,
  normalizeLeagueCode,
  parseTopScores,
  pickCurrentPrediction,
} from "@/lib/queries";
import type { MatchWithPrediction, Prediction } from "@/lib/types";

function makePrediction(overrides: Partial<Prediction> = {}): Prediction {
  return {
    id: 1,
    match_id: 900001,
    model_version: "dixon_coles_v1",
    is_current: true,
    is_locked: false,
    calculated_at: "2026-12-05T10:00:00Z",
    expected_home_goals: 1.82,
    expected_away_goals: 1.14,
    prob_home: 0.52,
    prob_draw: 0.26,
    prob_away: 0.22,
    prob_over_15: 0.79,
    prob_over_25: 0.58,
    prob_over_35: 0.34,
    prob_btts_yes: 0.55,
    top_scores: [{ home: 1, away: 1, prob: 0.121 }],
    actual_outcome: null,
    brier_1x2: null,
    hit_1x2: null,
    hit_over_25: null,
    hit_btts: null,
    evaluated_at: null,
    ...overrides,
  };
}

describe("pickCurrentPrediction", () => {
  it("returns null for empty, null, undefined, or non-current predictions", () => {
    expect(pickCurrentPrediction([])).toBeNull();
    expect(pickCurrentPrediction(null)).toBeNull();
    expect(pickCurrentPrediction(undefined)).toBeNull();
    expect(
      pickCurrentPrediction([makePrediction({ is_current: false })])
    ).toBeNull();
  });

  it("picks the current prediction and breaks ties by latest calculated_at", () => {
    const oldPoisson = makePrediction({
      id: 1,
      model_version: "poisson_v1",
      is_current: false,
      calculated_at: "2026-12-04T12:00:00Z",
    });
    const earlierCurrent = makePrediction({
      id: 2,
      model_version: "dixon_coles_v1",
      is_current: true,
      calculated_at: "2026-12-05T06:00:00Z",
    });
    const latestCurrent = makePrediction({
      id: 3,
      model_version: "dixon_coles_v2",
      is_current: true,
      calculated_at: "2026-12-05T11:00:00Z",
    });

    expect(
      pickCurrentPrediction([oldPoisson, earlierCurrent, latestCurrent])?.id
    ).toBe(3);
  });
});

describe("computeAccuracySummary", () => {
  it("returns zero total and null metrics when there are no evaluated predictions", () => {
    expect(computeAccuracySummary([])).toEqual({
      total: 0,
      hit1x2Rate: null,
      hitOver25Rate: null,
      hitBttsRate: null,
      avgBrier1x2: null,
    });
  });

  it("computes accurate hit rates and average Brier score across evaluated rows", () => {
    const rows = [
      makePrediction({
        id: 10,
        actual_outcome: "H",
        brier_1x2: 0.245,
        hit_1x2: true,
        hit_over_25: true,
        hit_btts: true,
        evaluated_at: "2026-12-03T10:00:00Z",
      }),
      makePrediction({
        id: 11,
        actual_outcome: "D",
        brier_1x2: 0.8168,
        hit_1x2: false,
        hit_over_25: true,
        hit_btts: true,
        evaluated_at: "2026-12-02T10:00:00Z",
      }),
    ];

    const summary = computeAccuracySummary(rows);
    expect(summary.total).toBe(2);
    expect(summary.hit1x2Rate).toBeCloseTo(0.5, 6);
    expect(summary.hitOver25Rate).toBeCloseTo(1.0, 6);
    expect(summary.hitBttsRate).toBeCloseTo(1.0, 6);
    expect(summary.avgBrier1x2).toBeCloseTo(0.5309, 6);
  });

  it("handles rows with partially null metric fields without producing NaN", () => {
    const rows = [
      makePrediction({
        id: 20,
        brier_1x2: null,
        hit_1x2: true,
        hit_over_25: null,
        hit_btts: false,
        evaluated_at: "2026-12-03T10:00:00Z",
      }),
    ];

    const summary = computeAccuracySummary(rows);
    expect(summary.total).toBe(1);
    expect(summary.hit1x2Rate).toBe(1);
    expect(summary.hitOver25Rate).toBeNull();
    expect(summary.hitBttsRate).toBe(0);
    expect(summary.avgBrier1x2).toBeNull();
  });
});

describe("parseTopScores", () => {
  it("filters malformed entries, sorts descending, and limits to 6 items", () => {
    expect(parseTopScores(null)).toEqual([]);
    expect(parseTopScores("bad")).toEqual([]);

    const parsed = parseTopScores([
      { home: 0, away: 0, prob: 0.05 },
      { home: 1, away: 1, prob: 0.14 },
      { home: "x", away: 1, prob: 0.2 },
      { home: 2, away: 1, prob: 0.12 },
      { home: 1, away: 0, prob: 0.11 },
      { home: 2, away: 0, prob: 0.09 },
      { home: 0, away: 1, prob: 0.08 },
      { home: 2, away: 2, prob: 0.07 },
    ]);

    expect(parsed).toHaveLength(6);
    expect(parsed[0]).toEqual({ home: 1, away: 1, prob: 0.14 });
    expect(parsed[5]).toEqual({ home: 2, away: 2, prob: 0.07 });
  });
});

describe("normalizeLeagueCode", () => {
  it("normalizes valid Top 5 league codes and rejects others", () => {
    expect(normalizeLeagueCode("PL")).toBe("PL");
    expect(normalizeLeagueCode(" bl1 ")).toBe("BL1");
    expect(normalizeLeagueCode("ALL")).toBeUndefined();
    expect(normalizeLeagueCode("")).toBeUndefined();
    expect(normalizeLeagueCode(undefined)).toBeUndefined();
  });
});

describe("groupMatchesByVietnamDate", () => {
  it("groups matches by Asia/Ho_Chi_Minh date label preserving order", () => {
    const baseMatch: MatchWithPrediction = {
      id: 1,
      league_code: "PL",
      season: 2026,
      matchday: 15,
      utc_date: "2026-12-05T12:30:00Z",
      status: "SCHEDULED",
      home_team_id: 57,
      home_team_name: "Arsenal FC",
      home_team_crest: null,
      away_team_id: 61,
      away_team_name: "Chelsea FC",
      away_team_crest: null,
      home_goals: null,
      away_goals: null,
      updated_at: "2026-12-04T10:00:00Z",
      league: null,
      prediction: null,
    };

    const groups = groupMatchesByVietnamDate([
      { ...baseMatch, id: 1, utc_date: "2026-12-05T12:30:00Z" },
      { ...baseMatch, id: 2, utc_date: "2026-12-05T15:00:00Z" },
      { ...baseMatch, id: 3, utc_date: "2026-12-05T17:30:00Z" },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].dateLabel).toBe("Thứ Bảy, 05/12/2026");
    expect(groups[0].matches.map((m) => m.id)).toEqual([1, 2]);
    expect(groups[1].dateLabel).toBe("Chủ Nhật, 06/12/2026");
    expect(groups[1].matches.map((m) => m.id)).toEqual([3]);
  });
});

describe("query functions without Supabase configuration", () => {
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  afterEach(() => {
    if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
  });

  it("return safe empty fallbacks instead of throwing when env vars are unset", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    expect(await getUpcomingMatches()).toEqual([]);
    expect(await getMatchDetail(900001)).toBeNull();
    expect(await getMatchDetail(Number.NaN)).toBeNull();
    expect(await getEvaluatedHistory(20)).toEqual([]);
  });
});
