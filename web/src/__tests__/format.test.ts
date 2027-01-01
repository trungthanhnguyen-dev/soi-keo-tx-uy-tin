import { describe, expect, it } from "vitest";
import {
  complementProb,
  formatBrier,
  formatExpectedGoals,
  formatFairOdds,
  formatPercent,
  formatVietnamDateGroup,
  formatVietnamDateTime,
  formatVietnamTime,
  formatWholePercent,
  getBinaryPick,
  getTop1x2Pick,
  roundPercentagesToHundred,
} from "@/lib/format";

describe("formatPercent", () => {
  it("formats standard probability to 1 decimal percentage", () => {
    expect(formatPercent(0.5234)).toBe("52.3%");
    expect(formatPercent(0)).toBe("0.0%");
    expect(formatPercent(1)).toBe("100.0%");
  });

  it("returns em dash for null, undefined, NaN, or out-of-range values", () => {
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(undefined)).toBe("—");
    expect(formatPercent(Number.NaN)).toBe("—");
    expect(formatPercent(Number.POSITIVE_INFINITY)).toBe("—");
    expect(formatPercent(-0.1)).toBe("—");
    expect(formatPercent(1.2)).toBe("—");
  });

  it("formats whole percentages for compact summaries without inventing 0 for missing data", () => {
    expect(formatWholePercent(0.574)).toBe("57%");
    expect(formatWholePercent(0.216)).toBe("22%");
    expect(formatWholePercent(0)).toBe("0%");
    expect(formatWholePercent(null)).toBe("—");
    expect(formatWholePercent(undefined)).toBe("—");
    expect(formatWholePercent(Number.NaN)).toBe("—");
  });

  it("rounds 1X2 and 2-way probabilities via largest remainder to always sum to 100%", () => {
    // Naive rounding of 50.66 + 28.56 + 20.78 gave 51 + 29 + 21 = 101%
    const leedsEverton = roundPercentagesToHundred([0.5066, 0.2856, 0.2078]);
    expect(leedsEverton).toEqual([51, 28, 21]);
    expect((leedsEverton[0] ?? 0) + (leedsEverton[1] ?? 0) + (leedsEverton[2] ?? 0)).toBe(100);

    // Naive rounding of 33.4 + 33.3 + 33.3 gives 33 + 33 + 33 = 99%
    const sum99 = roundPercentagesToHundred([0.334, 0.333, 0.333]);
    expect(sum99).toEqual([34, 33, 33]);
    expect((sum99[0] ?? 0) + (sum99[1] ?? 0) + (sum99[2] ?? 0)).toBe(100);

    // Exact equal thirds
    const equalThirds = roundPercentagesToHundred([1 / 3, 1 / 3, 1 / 3]);
    expect(equalThirds).toEqual([34, 33, 33]);

    // Contains 0%
    expect(roundPercentagesToHundred([0.6, 0, 0.4])).toEqual([60, 0, 40]);

    // 2-way NBA probabilities (tie on .5 remainder goes to larger raw value)
    expect(roundPercentagesToHundred([0.504, 0.496])).toEqual([50, 50]);
    expect(roundPercentagesToHundred([0.335, 0.665])).toEqual([33, 67]);

    // Missing or invalid entries stay null (never coerced to 0)
    expect(roundPercentagesToHundred([null, 0.4, 0.6])).toEqual([null, 40, 60]);
    expect(roundPercentagesToHundred([Number.NaN, undefined, -0.1])).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe("formatFairOdds", () => {
  it("converts valid probabilities to fair odds with 2 decimal places", () => {
    expect(formatFairOdds(0.5)).toBe("2.00");
    expect(formatFairOdds(0.52)).toBe("1.92");
    expect(formatFairOdds(1)).toBe("1.00");
  });

  it("safely returns em dash for zero, near-zero, null, NaN, or invalid probabilities", () => {
    expect(formatFairOdds(0)).toBe("—");
    expect(formatFairOdds(0.0001)).toBe("—");
    expect(formatFairOdds(0.0049)).toBe("—");
    expect(formatFairOdds(null)).toBe("—");
    expect(formatFairOdds(undefined)).toBe("—");
    expect(formatFairOdds(Number.NaN)).toBe("—");
    expect(formatFairOdds(Number.POSITIVE_INFINITY)).toBe("—");
    expect(formatFairOdds(-0.2)).toBe("—");
    expect(formatFairOdds(1.05)).toBe("—");
  });
});

describe("Vietnam timezone formatters", () => {
  it("converts UTC ISO timestamp to Asia/Ho_Chi_Minh HH:mm time", () => {
    expect(formatVietnamTime("2026-12-05T12:30:00Z")).toBe("19:30");
    expect(formatVietnamTime("2026-12-05T17:30:00Z")).toBe("00:30");
    expect(formatVietnamTime("invalid-date")).toBe("—");
  });

  it("groups dates in Vietnam timezone across UTC midnight boundary", () => {
    expect(formatVietnamDateGroup("2026-12-05T12:30:00Z")).toBe(
      "Thứ Bảy, 05/12/2026"
    );
    expect(formatVietnamDateGroup("2026-12-05T17:30:00Z")).toBe(
      "Chủ Nhật, 06/12/2026"
    );
    expect(formatVietnamDateGroup("invalid-date")).toBe("—");
  });

  it("formats compact Vietnam date-time for timestamps", () => {
    expect(formatVietnamDateTime("2026-12-05T11:05:00Z")).toBe("05/12 18:05");
    expect(formatVietnamDateTime(null)).toBe("—");
  });
});

describe("formatExpectedGoals", () => {
  it("formats expected goals with 2 decimals and guards invalid inputs", () => {
    expect(formatExpectedGoals(1.824)).toBe("1.82");
    expect(formatExpectedGoals(0)).toBe("0.00");
    expect(formatExpectedGoals(null)).toBe("—");
    expect(formatExpectedGoals(Number.NaN)).toBe("—");
    expect(formatExpectedGoals(-1)).toBe("—");
  });
});

describe("complementProb, formatBrier, and getTop1x2Pick", () => {
  it("computes clamped complement probability safely", () => {
    expect(complementProb(0.58)).toBeCloseTo(0.42, 6);
    expect(complementProb(1)).toBe(0);
    expect(complementProb(0)).toBe(1);
    expect(complementProb(null)).toBeNull();
    expect(complementProb(1.2)).toBeNull();
  });

  it("formats Brier scores to 3 decimals and rejects invalid values", () => {
    expect(formatBrier(0)).toBe("0.000");
    expect(formatBrier(0.245)).toBe("0.245");
    expect(formatBrier(0.8168)).toBe("0.817");
    expect(formatBrier(null)).toBe("—");
    expect(formatBrier(Number.NaN)).toBe("—");
    expect(formatBrier(-0.1)).toBe("—");
  });

  it("identifies the highest probability 1X2 pick", () => {
    expect(
      getTop1x2Pick({ prob_home: 0.6, prob_draw: 0.25, prob_away: 0.15 })
    ).toEqual({ code: "H", label: "Chủ", prob: 0.6 });
    expect(
      getTop1x2Pick({ prob_home: 0.25, prob_draw: 0.45, prob_away: 0.3 })
    ).toEqual({ code: "D", label: "Hòa", prob: 0.45 });
    expect(
      getTop1x2Pick({ prob_home: 0.2, prob_draw: 0.25, prob_away: 0.55 })
    ).toEqual({ code: "A", label: "Khách", prob: 0.55 });
  });

  it("derives the favored side and probability for binary O/U and BTTS markets", () => {
    expect(getBinaryPick(0.58, "Tài", "Xỉu")).toEqual({
      label: "Tài",
      prob: 0.58,
    });
    const underPick = getBinaryPick(0.46, "Tài", "Xỉu");
    expect(underPick.label).toBe("Xỉu");
    expect(underPick.prob).toBeCloseTo(0.54, 6);

    const bttsNoPick = getBinaryPick(0.35, "Có", "Không");
    expect(bttsNoPick.label).toBe("Không");
    expect(bttsNoPick.prob).toBeCloseTo(0.65, 6);

    expect(getBinaryPick(0.5, "Có", "Không")).toEqual({
      label: "Có",
      prob: 0.5,
    });
  });
});
