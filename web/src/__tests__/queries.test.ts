import { afterEach, describe, expect, it, vi } from "vitest";
import {
  computeAccuracySummary,
  getAccuracySummary,
  getEvaluatedHistory,
  getMatchDetail,
  getMatchesForVietnamDate,
  getUpcomingMatchDates,
  getUpcomingMatches,
  groupMatchesByVietnamDate,
  normalizeLeagueCode,
  parseTopScores,
  pickCurrentPrediction,
} from "@/lib/queries";
import * as supabaseModule from "@/lib/supabase";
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
    expect(await getAccuracySummary()).toEqual({
      total: 0,
      hit1x2Rate: null,
      hitOver25Rate: null,
      hitBttsRate: null,
      avgBrier1x2: null,
    });
  });
});

describe("Supabase query execution, filters, mapping, and error handling", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function createBuilder(result: { data: unknown; error: unknown }) {
    const calls: Array<{ method: string; args: unknown[] }> = [];
    const builder: Record<string, unknown> = {
      then(
        resolve: (value: { data: unknown; error: unknown }) => void,
        reject?: (reason?: unknown) => void
      ) {
        return Promise.resolve(result).then(resolve, reject);
      },
    };
    for (const method of [
      "select",
      "in",
      "eq",
      "gte",
      "lt",
      "not",
      "order",
      "limit",
      "range",
      "maybeSingle",
    ]) {
      builder[method] = (...args: unknown[]) => {
        calls.push({ method, args });
        return builder;
      };
    }
    return { builder, calls };
  }

  it("applies utc_date cutoff, limit(100), league filter, and maps joined rows in getUpcomingMatches", async () => {
    const { builder, calls } = createBuilder({
      data: [
        {
          id: 900001,
          league_code: "PL",
          season: 2026,
          matchday: 15,
          utc_date: "2026-12-06T15:00:00Z",
          status: "SCHEDULED",
          home_team_id: 57,
          home_team_name: "Arsenal FC",
          home_team_crest: null,
          away_team_id: 61,
          away_team_name: "Chelsea FC",
          away_team_crest: null,
          home_goals: null,
          away_goals: null,
          updated_at: "2026-12-05T10:00:00Z",
          league: [
            { code: "PL", name: "Premier League", country: "England", emblem_url: null },
          ],
          predictions: [
            makePrediction({ id: 1, is_current: false }),
            makePrediction({ id: 2, is_current: true }),
          ],
        },
      ],
      error: null,
    });

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue({
      from: () => builder,
    } as never);

    const fixedNow = new Date("2026-12-06T12:00:00.000Z");
    const rows = await getUpcomingMatches("pl", fixedNow);

    expect(rows).toHaveLength(1);
    expect(rows[0].league?.code).toBe("PL");
    expect(rows[0].prediction?.id).toBe(2);

    expect(calls).toContainEqual({
      method: "gte",
      args: ["utc_date", "2026-12-06T10:00:00.000Z"],
    });
    expect(calls).toContainEqual({ method: "eq", args: ["league_code", "PL"] });
    expect(calls).toContainEqual({ method: "limit", args: [100] });
  });

  it("throws when Supabase returns an error so ISR preserves stale cache instead of showing empty/404", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { builder } = createBuilder({
      data: null,
      error: { message: "connection timeout" },
    });

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue({
      from: () => builder,
    } as never);

    await expect(getUpcomingMatches()).rejects.toThrow("connection timeout");
    await expect(getMatchDetail(900001)).rejects.toThrow("connection timeout");
    await expect(getEvaluatedHistory(20)).rejects.toThrow("connection timeout");
    await expect(getAccuracySummary()).rejects.toThrow("connection timeout");
    expect(errorSpy).toHaveBeenCalled();
  });

  it("omits top_scores JSONB and filters orphan rows in getEvaluatedHistory", async () => {
    const { builder, calls } = createBuilder({
      data: [
        {
          ...makePrediction({
            id: 50,
            evaluated_at: "2026-12-04T10:00:00Z",
            hit_1x2: true,
          }),
          match: null,
        },
        {
          ...makePrediction({
            id: 51,
            evaluated_at: "2026-12-04T09:00:00Z",
            hit_1x2: false,
          }),
          match: {
            id: 900006,
            league_code: "FL1",
            season: 2026,
            matchday: 14,
            utc_date: "2026-12-03T19:45:00Z",
            status: "FINISHED",
            home_team_id: 524,
            home_team_name: "PSG",
            home_team_crest: null,
            away_team_id: 516,
            away_team_name: "Marseille",
            away_team_crest: null,
            home_goals: 1,
            away_goals: 1,
            updated_at: "2026-12-04T00:00:00Z",
            league: { code: "FL1", name: "Ligue 1", country: "France", emblem_url: null },
          },
        },
      ],
      error: null,
    });

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue({
      from: () => builder,
    } as never);

    const history = await getEvaluatedHistory(20);
    expect(history).toHaveLength(1);
    expect(history[0].match.id).toBe(900006);

    const selectCall = calls.find((c) => c.method === "select");
    const selectStr = String(selectCall?.args[0] ?? "");
    expect(selectStr).not.toMatch(/^\s*\*/);
    expect(selectStr).not.toContain("top_scores");
  });

  it("paginates across 1000-row pages in getAccuracySummary for full-season totals", async () => {
    const page1 = Array.from({ length: 1000 }, () => ({
      hit_1x2: true,
      hit_over_25: true,
      hit_btts: false,
      brier_1x2: 0.2,
    }));
    const page2 = [
      { hit_1x2: false, hit_over_25: true, hit_btts: true, brier_1x2: 0.6 },
      { hit_1x2: false, hit_over_25: false, hit_btts: true, brier_1x2: 0.4 },
    ];
    let callIndex = 0;

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue({
      from: () => {
        const result =
          callIndex === 0
            ? { data: page1, error: null }
            : { data: page2, error: null };
        callIndex += 1;
        return createBuilder(result).builder;
      },
    } as never);

    const summary = await getAccuracySummary();
    expect(summary.total).toBe(1002);
    expect(summary.hit1x2Rate).toBeCloseTo(1000 / 1002, 6);
    expect(summary.hitOver25Rate).toBeCloseTo(1001 / 1002, 6);
    expect(summary.hitBttsRate).toBeCloseTo(2 / 1002, 6);
    expect(callIndex).toBe(2);
  });

  it("returns all 3 matches on 2027-02-19 VN even when 99 earlier scheduled matches exist (102 total, unfiltered and league-filtered)", async () => {
    const makeRow = (id: number, utcDate: string, leagueCode: "PL" | "PD" = "PL") => ({
      id,
      league_code: leagueCode,
      season: 2026,
      matchday: 25,
      utc_date: utcDate,
      status: "SCHEDULED",
      home_team_id: id * 10 + 1,
      home_team_name: `Home ${id}`,
      home_team_crest: null,
      away_team_id: id * 10 + 2,
      away_team_name: `Away ${id}`,
      away_team_crest: null,
      home_goals: null,
      away_goals: null,
      updated_at: "2026-12-31T00:00:00Z",
      league: { code: leagueCode, name: leagueCode, country: "", emblem_url: null },
      predictions: [],
    });

    const allRows = [
      // 99 matches before 2027-02-19 00:00 VN (= 2027-02-18T17:00:00Z)
      ...Array.from({ length: 99 }, (_, idx) => {
        const day = 1 + Math.floor(idx / 10);
        const utc = `2027-02-${String(day).padStart(2, "0")}T12:00:00Z`;
        return makeRow(idx + 1, utc, idx % 2 === 0 ? "PL" : "PD");
      }),
      // 3 matches on 2027-02-19 VN (spanning UTC midnight boundary)
      makeRow(100, "2027-02-18T17:30:00Z", "PL"), // 00:30 VN 19/02
      makeRow(101, "2027-02-19T12:00:00Z", "PL"), // 19:00 VN 19/02
      makeRow(102, "2027-02-19T16:45:00Z", "PD"), // 23:45 VN 19/02
      // 1 match on 2027-02-20 VN (must NOT leak into 19/02)
      makeRow(103, "2027-02-19T17:00:00Z", "PL"), // 00:00 VN 20/02
    ];

    const createFilterableClient = () => ({
      from: () => {
        const filters: Array<(row: (typeof allRows)[number]) => boolean> = [];
        let rangeStart = 0;
        let rangeEnd = Number.POSITIVE_INFINITY;
        const execute = () => {
          const filtered = allRows
            .filter((r) => filters.every((fn) => fn(r)))
            .sort((a, b) => Date.parse(a.utc_date) - Date.parse(b.utc_date) || a.id - b.id);
          return { data: filtered.slice(rangeStart, rangeEnd + 1), error: null };
        };
        const builder: Record<string, unknown> = {
          select: () => builder,
          in: (col: string, vals: string[]) => {
            filters.push((r) => vals.includes(String((r as Record<string, unknown>)[col])));
            return builder;
          },
          eq: (col: string, val: string) => {
            filters.push((r) => String((r as Record<string, unknown>)[col]) === val);
            return builder;
          },
          gte: (col: string, val: string) => {
            const bound = Date.parse(val);
            filters.push((r) => Date.parse(String((r as Record<string, unknown>)[col])) >= bound);
            return builder;
          },
          lt: (col: string, val: string) => {
            const bound = Date.parse(val);
            filters.push((r) => Date.parse(String((r as Record<string, unknown>)[col])) < bound);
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
          ) => Promise.resolve(execute()).then(resolve, reject),
        };
        return builder;
      },
    });

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue(
      createFilterableClient() as never
    );

    const now = new Date("2027-01-31T00:00:00Z");
    const datesAll = await getUpcomingMatchDates(undefined, now);
    expect(datesAll).toContain("2027-02-19");
    expect(datesAll).toContain("2027-02-20");

    const dayAll = await getMatchesForVietnamDate("2027-02-19", undefined, now);
    expect(dayAll.map((m) => m.id)).toEqual([100, 101, 102]);

    const dayPl = await getMatchesForVietnamDate("2027-02-19", "PL", now);
    expect(dayPl.map((m) => m.id)).toEqual([100, 101]);

    // Empty day & past cutoff guard
    expect(await getMatchesForVietnamDate("2027-02-28", undefined, now)).toEqual([]);
    expect(await getMatchesForVietnamDate("2027-01-01", undefined, now)).toEqual([]);
  });

  it("paginates getUpcomingMatchDates and getMatchesForVietnamDate beyond 1000 rows without duplicates", async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => ({
      id: i + 1,
      league_code: "PL",
      season: 2026,
      matchday: 20,
      utc_date: "2027-02-28T18:00:00Z", // 01:00 VN 2027-03-01 (month-end rollover!)
      status: "SCHEDULED",
      home_team_id: 1,
      home_team_name: "Home",
      home_team_crest: null,
      away_team_id: 2,
      away_team_name: "Away",
      away_team_crest: null,
      home_goals: null,
      away_goals: null,
      updated_at: "2026-12-31T00:00:00Z",
      league: null,
      predictions: [],
    }));
    const page2 = [
      // Duplicate id 1000 from concurrent shift must be deduplicated
      page1[999],
      { ...page1[0], id: 1001, utc_date: "2027-03-01T10:00:00Z" },
    ];
    let callIdx = 0;

    vi.spyOn(supabaseModule, "getSupabaseClient").mockReturnValue({
      from: () => {
        const res = callIdx === 0 ? { data: page1, error: null } : { data: page2, error: null };
        callIdx += 1;
        return createBuilder(res).builder;
      },
    } as never);

    const rows = await getMatchesForVietnamDate("2027-03-01");
    expect(rows).toHaveLength(1001);
    expect(callIdx).toBe(2);
  });
});
