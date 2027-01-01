import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DateWindowDay } from "@/lib/dates";

interface DateStripProps {
  basePath: string;
  days: readonly DateWindowDay[];
  selectedDateKey: string;
  availableDateKeys: readonly string[];
  prevDateKey: string | null;
  nextDateKey: string | null;
  extraQuery?: Record<string, string | undefined>;
}

function buildHref(
  basePath: string,
  dateKey: string,
  extraQuery?: Record<string, string | undefined>
): string {
  const params = new URLSearchParams();
  if (extraQuery) {
    for (const [k, v] of Object.entries(extraQuery)) {
      if (v) params.set(k, v);
    }
  }
  params.set("date", dateKey);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function DateStrip({
  basePath,
  days,
  selectedDateKey,
  availableDateKeys,
  prevDateKey,
  nextDateKey,
  extraQuery,
}: DateStripProps) {
  const availableSet = new Set(availableDateKeys);
  const showArrows = prevDateKey !== null || nextDateKey !== null;

  return (
    <div className="relative flex items-end gap-1">
      {showArrows && (
        <div className="hidden pb-2.5 md:block">
          {prevDateKey ? (
            <Link
              href={buildHref(basePath, prevDateKey, extraQuery)}
              aria-label={`Chuyển về ngày có trận trước đó (${prevDateKey})`}
              title="Ngày có trận trước đó"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--header-ink-muted)] transition-[background-color,color] duration-150 hover:bg-white/10 hover:text-[var(--header-ink)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <span className="inline-flex h-8 w-8" aria-hidden="true" />
          )}
        </div>
      )}

      <nav
        aria-label="Chọn ngày thi đấu"
        className="grid flex-1 grid-cols-7 gap-[3px]"
      >
        {days.map((day) => {
          const isSelected = day.dateKey === selectedDateKey;
          const hasMatches = availableSet.has(day.dateKey);

          return (
            <Link
              key={day.dateKey}
              href={buildHref(basePath, day.dateKey, extraQuery)}
              aria-current={isSelected ? "date" : undefined}
              aria-label={`${day.weekdayShort}, ngày ${day.dayNumber}/${day.month}/${day.year}${hasMatches ? "" : " (chưa có trận)"}`}
              className={`date-tab flex min-h-[59px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-center md:min-h-[50px] md:flex-row md:gap-1.5 md:px-2 md:py-2.5 ${
                isSelected ? "date-tab--active" : ""
              }`}
            >
              <span
                className={`text-[11px] leading-none md:text-[12px] ${
                  isSelected
                    ? "font-semibold text-[var(--ink-primary)]"
                    : "font-medium text-[var(--header-ink-muted)]"
                }`}
              >
                {day.weekdayShort}
              </span>
              <span
                className={`tabular-nums leading-none text-[15px] md:text-[17px] ${
                  isSelected
                    ? "font-bold text-[var(--accent-lavender)]"
                    : hasMatches
                      ? "font-bold text-[var(--header-ink)]"
                      : "font-semibold text-[var(--header-ink-muted)]"
                }`}
              >
                {day.dayNumber}
              </span>
            </Link>
          );
        })}
      </nav>

      {showArrows && (
        <div className="hidden pb-2.5 md:block">
          {nextDateKey ? (
            <Link
              href={buildHref(basePath, nextDateKey, extraQuery)}
              aria-label={`Chuyển sang ngày có trận tiếp theo (${nextDateKey})`}
              title="Ngày có trận tiếp theo"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--header-ink-muted)] transition-[background-color,color] duration-150 hover:bg-white/10 hover:text-[var(--header-ink)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <span className="inline-flex h-8 w-8" aria-hidden="true" />
          )}
        </div>
      )}
    </div>
  );
}
