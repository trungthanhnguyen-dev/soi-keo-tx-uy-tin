import { describe, expect, it } from "vitest";
import {
  buildSevenDayWindow,
  findAdjacentDatesOutsideWindow,
  formatMonthYearVi,
  getUtcBoundsForVietnamDate,
  getVietnamDateKey,
  parseDateKey,
  pickDefaultDateKey,
  shiftDateKey,
} from "@/lib/dates";

describe("Vietnam calendar date helpers", () => {
  it("converts UTC timestamps into Asia/Ho_Chi_Minh YYYY-MM-DD across midnight", () => {
    expect(getVietnamDateKey("2026-12-31T16:59:59Z")).toBe("2026-12-31");
    expect(getVietnamDateKey("2026-12-31T17:00:00Z")).toBe("2027-01-01");
    expect(getVietnamDateKey("invalid")).toBeNull();
    expect(getVietnamDateKey(null)).toBeNull();
  });

  it("validates strict YYYY-MM-DD date keys", () => {
    expect(parseDateKey("2026-12-31")).toBe("2026-12-31");
    expect(parseDateKey(" 2027-01-05 ")).toBe("2027-01-05");
    expect(parseDateKey("2026-02-30")).toBeNull();
    expect(parseDateKey("2026-13-01")).toBeNull();
    expect(parseDateKey("not-a-date")).toBeNull();
  });

  it("shifts dates across month and year boundaries cleanly", () => {
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("builds a 7-day window centered on the anchor date with Vietnamese short weekdays", () => {
    const days = buildSevenDayWindow("2026-03-14", -3);
    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({ dateKey: "2026-03-11", weekdayShort: "Tư", dayNumber: 11 });
    expect(days[3]).toMatchObject({ dateKey: "2026-03-14", weekdayShort: "Bảy", dayNumber: 14 });
    expect(days[4]).toMatchObject({ dateKey: "2026-03-15", weekdayShort: "CN", dayNumber: 15 });
    expect(days[6]).toMatchObject({ dateKey: "2026-03-17", weekdayShort: "Ba", dayNumber: 17 });
  });

  it("formats Vietnamese month and year heading", () => {
    expect(formatMonthYearVi("2026-03-14")).toBe("Tháng 3, 2026");
    expect(formatMonthYearVi("2026-12-31")).toBe("Tháng 12, 2026");
    expect(formatMonthYearVi("invalid")).toBe("");
  });

  it("computes exact UTC bounds for a Vietnam day (UTC+7)", () => {
    expect(getUtcBoundsForVietnamDate("2027-01-01")).toEqual({
      startIso: "2026-12-31T17:00:00.000Z",
      endIso: "2027-01-01T17:00:00.000Z",
    });
  });

  it("selects default date preferring today if available, else earliest available", () => {
    expect(pickDefaultDateKey(["2026-12-31", "2027-01-02"], "2026-12-31")).toBe("2026-12-31");
    expect(pickDefaultDateKey(["2027-01-02", "2027-01-03"], "2026-12-31")).toBe("2027-01-02");
    expect(pickDefaultDateKey([], "2026-12-31")).toBe("2026-12-31");
  });

  it("finds adjacent available dates outside the active 7-day window", () => {
    const windowDays = buildSevenDayWindow("2026-03-14", -3);
    expect(
      findAdjacentDatesOutsideWindow(
        ["2026-03-01", "2026-03-10", "2026-03-14", "2026-03-20", "2026-03-25"],
        windowDays
      )
    ).toEqual({ prevDateKey: "2026-03-10", nextDateKey: "2026-03-20" });

    expect(
      findAdjacentDatesOutsideWindow(["2026-03-14", "2026-03-15"], windowDays)
    ).toEqual({ prevDateKey: null, nextDateKey: null });
  });
});
