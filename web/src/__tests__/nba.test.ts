import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatExpectedScore,
  formatMae,
  formatSignedPoints,
  formatSpreadLine,
} from "@/lib/format";
import {
  computeNbaAccuracySummary,
  getNbaAccuracySummary,
  getNbaEvaluatedHistory,
  getNbaMatchDetail,
  getNbaMatchesForVietnamDate,
  getNbaUpcomingMatchDates,
  getNbaUpcomingMatches,
  groupSportMatchesByVietnamDate,
  isMissingSportSchemaError,
  isValidTwoWayProbabilities,
  normalizeAccuracyTab,
  parseNbaEvaluationDetails,
  parseNbaGameIdParam,
  parseNbaMarkets,
  pickCurrentSportPrediction,
  toNbaUrlId,
} from "@/lib/sport-queries";
import * as supabaseModule from "@/lib/supabase";
import {
  NBA_SAMPLE_EVALUATED_ROW,
  NBA_SAMPLE_MATCH,
} from "@/__tests__/fixtures/nba";

describe("NBA formatters", () => {
  it("formats expected scores to 1 decimal and distinguishes 0 from missing", () => {
    expect(formatExpectedScore(117.44)).toBe("117.4");
    expect(formatExpectedScore(0)).toBe("0.0");
    expect(formatExpectedScore(null)).toBe("—");
    expect(formatExpectedScore(undefined)).toBe("—");
    expect(formatExpectedScore(Number.NaN)).toBe("—");
    expect(formatExpectedScore(-1)).toBe("—");
  });

  it("formats spread lines with opposite signs cleanly and avoids -0.0", () => {
    expect(formatSpreadLine(-6.5)).toBe("-6.5");
    expect(formatSpreadLine(6.5)).toBe("+6.5");
    expect(formatSpreadLine(4.5)).toBe("+4.5");
    expect(formatSpreadLine(-4.5)).toBe("-4.5");
    expect(formatSpreadLine(0)).toBe("0.0");
    expect(formatSpreadLine(-0)).toBe("0.0");
    expect(formatSpreadLine(-0.02)).toBe("0.0");
    expect(formatSpreadLine(null)).toBe("—");
    expect(formatSpreadLine(Number.NaN)).toBe("—");
  });

  it("formats signed point margins cleanly", () => {
    expect(formatSignedPoints(6.2)).toBe("+6.2");
    expect(formatSignedPoints(-3.5)).toBe("-3.5");
    expect(formatSignedPoints(8)).toBe("+8");
    expect(formatSignedPoints(-4)).toBe("-4");
    expect(formatSignedPoints(0)).toBe("0");
    expect(formatSignedPoints(null)).toBe("—");
  });

  it("formats MAE errors distinguishing 0 from missing", () => {
    expect(formatMae(0)).toBe("0.0 điểm");
    expect(formatMae(0.6)).toBe("0.6 điểm");
    expect(formatMae(9.44)).toBe("9.4 điểm");
    expect(formatMae(null)).toBe("—");
    expect(formatMae(-0.5)).toBe("—");
    expect(formatMae(Number.NaN)).toBe("—");
  });
});

describe("NBA URL id helpers and probabilities", () => {
  it("converts between URL gameId and sport_matches prefixed id", () => {
    expect(parseNbaGameIdParam("401910945")).toBe("nba:401910945");
    expect(parseNbaGameIdParam("demo_1")).toBe("nba:demo_1");
    expect(parseNbaGameIdParam("nba:401910945")).toBeNull();
    expect(parseNbaGameIdParam("../123")).toBeNull();
    expect(parseNbaGameIdParam("")).toBeNull();
    expect(toNbaUrlId("nba:401910945")).toBe("401910945");
    expect(toNbaUrlId("401910945")).toBe("401910945");
  });

  it("normalizes accuracy tab across string, string[], and undefined", () => {
    expect(normalizeAccuracyTab("nba")).toBe("nba");
    expect(normalizeAccuracyTab(" NBA ")).toBe("nba");
    expect(normalizeAccuracyTab(["nba"])).toBe("nba");
    expect(normalizeAccuracyTab(undefined)).toBe("football");
    expect(normalizeAccuracyTab("")).toBe("football");
    expect(normalizeAccuracyTab("football")).toBe("football");
    expect(normalizeAccuracyTab("tennis")).toBe("football");
    expect(normalizeAccuracyTab([])).toBe("football");
    expect(normalizeAccuracyTab(["nba", "football"])).toBe("football");
    expect(normalizeAccuracyTab(["nba", "nba"])).toBe("football");
  });

  it("validates two-way probabilities strictly around sum 1 ± 0.0001", () => {
    expect(isValidTwoWayProbabilities(0.6887, 0.3113)).toBe(true);
    expect(isValidTwoWayProbabilities(1, 0)).toBe(true);
    expect(isValidTwoWayProbabilities(0.5, 0.5001)).toBe(true);
    expect(isValidTwoWayProbabilities(0.9, 0.9)).toBe(false);
    expect(isValidTwoWayProbabilities(0.5, 0.4998)).toBe(false);
    expect(isValidTwoWayProbabilities(Number.NaN, 1)).toBe(false);
    expect(isValidTwoWayProbabilities(-0.1, 1.1)).toBe(false);
  });
});

describe("parseNbaMarkets and parseNbaEvaluationDetails", () => {
  it("parses valid NBA markets JSON and sorts lines ascending", () => {
    const raw = structuredClone(NBA_SAMPLE_MATCH.prediction!.markets)!;
    raw.spread!.lines = [...raw.spread!.lines].reverse();
    raw.total!.lines = [...raw.total!.lines].reverse();

    const parsed = parseNbaMarkets(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.expected_pace).toBe(99.4);
    expect(parsed?.context?.away_b2b).toBe(true);
    expect(parsed?.moneyline).toEqual({ prob_home: 0.6887, prob_away: 0.3113 });
    expect(parsed?.spread?.lines.map((l) => l.home_line)).toEqual([
      -10.5, -8.5, -6.5, -4.5, -2.5,
    ]);
    expect(parsed?.total?.lines.map((l) => l.line)).toEqual([
      222.5, 225.5, 228.5, 231.5, 234.5,
    ]);
  });

  it("drops corrupt sub-markets and returns null for completely invalid JSON", () => {
    expect(parseNbaMarkets(null)).toBeNull();
    expect(parseNbaMarkets("invalid")).toBeNull();
    expect(parseNbaMarkets([])).toBeNull();
    expect(parseNbaMarkets({})).toBeNull();

    const partial = parseNbaMarkets({
      expected_pace: 99,
      expected_margin: 4.2,
      expected_total: 224.0,
      sigma_margin: 12,
      sigma_total: 18,
      moneyline: { prob_home: 0.9, prob_away: 0.9 },
      spread: {
        fair_home_line: -4.2,
        anchor_home_line: -4.5,
        lines: [
          { home_line: -4.5, prob_home_cover: 0.9, prob_away_cover: 0.9 },
        ],
      },
      total: {
        fair_line: 224,
        anchor_line: 224.5,
        lines: [{ line: 224.5, prob_over: 0.5, prob_under: 0.5 }],
      },
    });
    expect(partial).not.toBeNull();
    expect(partial?.moneyline).toBeNull();
    expect(partial?.spread).toBeNull();
    expect(partial?.total?.anchor_line).toBe(224.5);
  });

  it("preserves zero values in evaluation_details and matches the 118-110 vs 228.6 sample", () => {
    const sample = parseNbaEvaluationDetails({
      actual_margin: 8,
      actual_total: 228,
      margin_error: 1.8,
      total_error: 0.6,
      hit_anchor_spread: true,
      hit_anchor_total: false,
    });
    expect(sample?.actual_total).toBe(228);
    expect(sample?.total_error).toBe(0.6);

    const zeroValues = parseNbaEvaluationDetails({
      actual_margin: 0,
      actual_total: 0,
      margin_error: 0,
      total_error: 0,
    });
    expect(zeroValues).toEqual({
      actual_margin: 0,
      actual_total: 0,
      margin_error: 0,
      total_error: 0,
    });

    expect(parseNbaEvaluationDetails(null)).toBeNull();
    expect(parseNbaEvaluationDetails({ actual_margin: "bad" })).toBeNull();
  });
});

describe("computeNbaAccuracySummary and grouping", () => {
  it("computes accuracy metrics preserving 0 and ignoring missing values", () => {
    const summary = computeNbaAccuracySummary([
      {
        hit_winner: true,
        brier_winner: 0,
        evaluation_details: {
          actual_margin: 8,
          actual_total: 228,
          margin_error: 0,
          total_error: 0.6,
        },
      },
      {
        hit_winner: false,
        brier_winner: 0.5,
        evaluation_details: {
          actual_margin: -4,
          actual_total: 210,
          margin_error: 6,
          total_error: 1.4,
        },
      },
      {
        hit_winner: null,
        brier_winner: null,
        evaluation_details: null,
      },
    ]);

    expect(summary.total).toBe(3);
    expect(summary.hitWinnerRate).toBeCloseTo(0.5, 6);
    expect(summary.avgBrierWinner).toBeCloseTo(0.25, 6);
    expect(summary.avgMarginError).toBeCloseTo(3.0, 6);
    expect(summary.avgTotalError).toBeCloseTo(1.0, 6);

    expect(computeNbaAccuracySummary([])).toEqual({
      total: 0,
      hitWinnerRate: null,
      avgBrierWinner: null,
      avgMarginError: null,
      avgTotalError: null,
    });
  });

  it("picks current sport prediction by latest calculated_at then largest id", () => {
    const p1 = { ...NBA_SAMPLE_MATCH.prediction!, id: 1, is_current: false };
    const p2 = {
      ...NBA_SAMPLE_MATCH.prediction!,
      id: 2,
      calculated_at: "2026-12-27T01:00:00Z",
    };
    const p3 = {
      ...NBA_SAMPLE_MATCH.prediction!,
      id: 9,
      calculated_at: "2026-12-27T01:00:00Z",
    };
    expect(pickCurrentSportPrediction([p1, p2, p3])?.id).toBe(9);
    expect(pickCurrentSportPrediction([p1])).toBeNull();
  });

  it("groups NBA matches by Vietnam date", () => {
    const grouped = groupSportMatchesByVietnamDate([NBA_SAMPLE_MATCH]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].dateLabel).toBe("Thứ Hai, 28/12/2026");
    expect(grouped[0].matches[0].id).toBe("nba:401910945");
  });
});

describe("Supabase status handling for sport_* queries", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("detects missing sport_* schema errors cleanly", () => {
    expect(isMissingSportSchemaError({ code: "42P01", message: "" })).toBe(true);
    expect(isMissingSportSchemaError({ code: "PGRST205", message: "" })).toBe(true);
    expect(
      isMissingSportSchemaError({
        code: "XX000",
        message: 'relation "public.sport_matches" does not exist',
      })
    ).toBe(true);
    expect(
      isMissingSportSchemaError({
        code: "PGRST301",
        message: "JWT expired",
      })
    ).toBe(false);
  });

  it("returns unconfigured when Supabase client is null", async () => {
    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue(null);
    expect((await getNbaUpcomingMatches()).status).toBe("unconfigured");
    expect((await getNbaMatchDetail("nba:401910945")).status).toBe("unconfigured");
    expect((await getNbaAccuracySummary()).status).toBe("unconfigured");
    expect((await getNbaEvaluatedHistory(20)).status).toBe("unconfigured");
  });

  it("maps missing table error to schema_missing and network error to error", async () => {
    const makeMockClient = (error: { code?: string; message: string }) => ({
      from: () => ({
        select: () => ({
          eq: () => ({
            in: () => ({
              gte: () => ({
                order: () => ({
                  limit: async () => ({ data: null, error }),
                }),
              }),
            }),
            eq: () => ({
              maybeSingle: async () => ({ data: null, error }),
            }),
          }),
        }),
      }),
    });

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue(
      makeMockClient({
        code: "PGRST205",
        message: "Could not find the table 'public.sport_matches' in the schema cache",
      }) as never
    );
    expect((await getNbaUpcomingMatches()).status).toBe("schema_missing");
    expect((await getNbaMatchDetail("nba:401910945")).status).toBe("schema_missing");

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue(
      makeMockClient({ code: "500", message: "connection timeout" }) as never
    );
    const errResult = await getNbaUpcomingMatches();
    expect(errResult.status).toBe("error");
    expect(errResult.errorMessage).toContain("connection timeout");
  });

  it("returns normalized fixture rows when mocked Supabase succeeds", async () => {
    const mockRow = {
      ...NBA_SAMPLE_MATCH,
      predictions: [NBA_SAMPLE_MATCH.prediction!],
    };
    const mockClient = {
      from: () => ({
        select: () => ({
          eq: () => ({
            in: () => ({
              gte: () => ({
                order: () => ({
                  limit: async () => ({ data: [mockRow], error: null }),
                }),
              }),
            }),
            eq: () => ({
              maybeSingle: async () => ({ data: mockRow, error: null }),
            }),
            not: () => ({
              order: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        ...NBA_SAMPLE_EVALUATED_ROW.prediction,
                        match: NBA_SAMPLE_EVALUATED_ROW.match,
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
    };

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue(
      mockClient as never
    );

    const schedule = await getNbaUpcomingMatches(new Date("2026-12-27T00:00:00Z"));
    expect(schedule.status).toBe("ok");
    expect(schedule.data[0].id).toBe("nba:401910945");
    expect(schedule.data[0].prediction?.markets?.spread?.anchor_home_line).toBe(-6.5);

    const detail = await getNbaMatchDetail("nba:401910945");
    expect(detail.status).toBe("ok");
    expect(detail.data?.home_team_name).toBe("Boston Celtics");
  });

  it("paginates NBA date discovery and daily fetch cleanly beyond 100 games without losing rows", async () => {
    const allGames = [
      ...Array.from({ length: 99 }, (_, idx) => ({
        ...NBA_SAMPLE_MATCH,
        id: `nba:${1000 + idx}`,
        utc_date: `2027-02-${String(1 + Math.floor(idx / 10)).padStart(2, "0")}T12:00:00Z`,
        predictions: [],
      })),
      { ...NBA_SAMPLE_MATCH, id: "nba:2001", utc_date: "2027-02-18T17:30:00Z", predictions: [] },
      { ...NBA_SAMPLE_MATCH, id: "nba:2002", utc_date: "2027-02-19T02:00:00Z", predictions: [] },
      { ...NBA_SAMPLE_MATCH, id: "nba:2003", utc_date: "2027-02-19T16:30:00Z", predictions: [] },
    ];

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue({
      from: () => {
        const filters: Array<(r: (typeof allGames)[number]) => boolean> = [];
        let rangeStart = 0;
        let rangeEnd = Number.POSITIVE_INFINITY;
        const builder: Record<string, unknown> = {
          select: () => builder,
          eq: (col: string, val: string) => {
            filters.push((r) => String((r as unknown as Record<string, unknown>)[col]) === val);
            return builder;
          },
          in: (col: string, vals: string[]) => {
            filters.push((r) => vals.includes(String((r as unknown as Record<string, unknown>)[col])));
            return builder;
          },
          gte: (col: string, val: string) => {
            const bound = Date.parse(val);
            filters.push((r) => Date.parse(String((r as unknown as Record<string, unknown>)[col])) >= bound);
            return builder;
          },
          lt: (col: string, val: string) => {
            const bound = Date.parse(val);
            filters.push((r) => Date.parse(String((r as unknown as Record<string, unknown>)[col])) < bound);
            return builder;
          },
          order: () => builder,
          range: (from: number, to: number) => {
            rangeStart = from;
            rangeEnd = to;
            return builder;
          },
          then: (
            resolve: (v: { data: unknown; error: unknown }) => void,
            reject?: (reason?: unknown) => void
          ) => {
            const filtered = allGames
              .filter((r) => filters.every((fn) => fn(r)))
              .sort((a, b) => Date.parse(a.utc_date) - Date.parse(b.utc_date) || a.id.localeCompare(b.id));
            return Promise.resolve({
              data: filtered.slice(rangeStart, rangeEnd + 1),
              error: null,
            }).then(resolve, reject);
          },
        };
        return builder;
      },
    } as never);

    const now = new Date("2027-01-31T00:00:00Z");
    const datesRes = await getNbaUpcomingMatchDates(now);
    expect(datesRes.status).toBe("ok");
    expect(datesRes.data).toContain("2027-02-19");

    const dayRes = await getNbaMatchesForVietnamDate("2027-02-19", now);
    expect(dayRes.status).toBe("ok");
    expect(dayRes.data.map((g) => g.id)).toEqual([
      "nba:2001",
      "nba:2002",
      "nba:2003",
    ]);
  });
});
