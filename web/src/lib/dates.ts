const VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh";
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const WEEKDAY_SHORT_VI: readonly string[] = [
  "CN",
  "Hai",
  "Ba",
  "Tư",
  "Năm",
  "Sáu",
  "Bảy",
];

const vnDatePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: VIETNAM_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export interface DateWindowDay {
  dateKey: string;
  weekdayShort: string;
  dayNumber: number;
  month: number;
  year: number;
}

export function getVietnamDateKey(
  input: Date | string | null | undefined
): string | null {
  if (!input) return null;
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return null;

  const parts: Record<string, string> = {};
  for (const part of vnDatePartsFormatter.formatToParts(date)) {
    if (part.type !== "literal") {
      parts[part.type] = part.value;
    }
  }
  if (!parts.year || !parts.month || !parts.day) return null;
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function parseDateKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = DATE_KEY_PATTERN.exec(trimmed);
  if (!match) return null;

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

function dateKeyToUtcMidnightMs(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map((v) => Number.parseInt(v, 10));
  return Date.UTC(y, m - 1, d);
}

function utcMidnightMsToDateKey(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  return utcMidnightMsToDateKey(dateKeyToUtcMidnightMs(dateKey) + deltaDays * DAY_MS);
}

export function buildDateWindowDay(dateKey: string): DateWindowDay {
  const ms = dateKeyToUtcMidnightMs(dateKey);
  const dt = new Date(ms);
  return {
    dateKey,
    weekdayShort: WEEKDAY_SHORT_VI[dt.getUTCDay()] ?? "",
    dayNumber: dt.getUTCDate(),
    month: dt.getUTCMonth() + 1,
    year: dt.getUTCFullYear(),
  };
}

/**
 * Returns 7 consecutive calendar days in Asia/Ho_Chi_Minh centered on `anchorDateKey`
 * (offset -3..+3) so the active date sits prominently inside the strip.
 */
export function buildSevenDayWindow(
  anchorDateKey: string,
  offsetStart = -3
): DateWindowDay[] {
  const days: DateWindowDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    days.push(buildDateWindowDay(shiftDateKey(anchorDateKey, offsetStart + i)));
  }
  return days;
}

export function formatMonthYearVi(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return "";
  const [y, m] = parsed.split("-").map((v) => Number.parseInt(v, 10));
  return `Tháng ${m}, ${y}`;
}

/**
 * Computes exact UTC ISO start (inclusive) and end (exclusive) for a given
 * Vietnam calendar date (UTC+7, no DST).
 */
export function getUtcBoundsForVietnamDate(dateKey: string): {
  startIso: string;
  endIso: string;
} {
  const startMs = dateKeyToUtcMidnightMs(dateKey) - VN_OFFSET_MS;
  return {
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(startMs + DAY_MS).toISOString(),
  };
}

/**
 * Chooses the default active date when no ?date query parameter is provided:
 * prefer today if it has matches, otherwise the earliest upcoming date with matches,
 * falling back to today when there are no matches at all.
 */
export function pickDefaultDateKey(
  availableDateKeys: readonly string[],
  todayDateKey: string
): string {
  if (availableDateKeys.length === 0) {
    return todayDateKey;
  }
  if (availableDateKeys.includes(todayDateKey)) {
    return todayDateKey;
  }
  return availableDateKeys[0];
}

export function findAdjacentDatesOutsideWindow(
  availableDateKeys: readonly string[],
  windowDays: readonly DateWindowDay[]
): { prevDateKey: string | null; nextDateKey: string | null } {
  if (availableDateKeys.length === 0 || windowDays.length === 0) {
    return { prevDateKey: null, nextDateKey: null };
  }
  const firstKey = windowDays[0].dateKey;
  const lastKey = windowDays[windowDays.length - 1].dateKey;

  let prevDateKey: string | null = null;
  let nextDateKey: string | null = null;

  for (const key of availableDateKeys) {
    if (key < firstKey) {
      prevDateKey = key;
    } else if (key > lastKey && nextDateKey === null) {
      nextDateKey = key;
      break;
    }
  }

  return { prevDateKey, nextDateKey };
}
