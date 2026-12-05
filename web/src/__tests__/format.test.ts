import { describe, expect, it } from "vitest";
import {
  formatExpectedGoals,
  formatFairOdds,
  formatPercent,
  formatVietnamDateGroup,
  formatVietnamDateTime,
  formatVietnamTime,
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
