import Link from "next/link";
import {
  LEAGUE_DISPLAY_NAMES,
  LEAGUE_FILTER_LABELS,
  type LeagueCode,
} from "@/lib/types";

const FILTER_ORDER: readonly LeagueCode[] = ["PL", "PD", "SA", "BL1", "FL1"];

interface LeagueFilterProps {
  activeLeague?: LeagueCode;
  selectedDateKey?: string;
  matchCount: number;
}

function buildFilterHref(league?: LeagueCode, dateKey?: string): string {
  const params = new URLSearchParams();
  if (league) params.set("league", league);
  if (dateKey) params.set("date", dateKey);
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

export function LeagueFilter({
  activeLeague,
  selectedDateKey,
  matchCount,
}: LeagueFilterProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 min-[360px]:gap-x-3">
      <nav
        aria-label="Lọc theo giải đấu"
        className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-[360px]:gap-x-3.5 sm:gap-x-5"
      >
        <Link
          href={buildFilterHref(undefined, selectedDateKey)}
          aria-current={!activeLeague ? "page" : undefined}
          className={`text-filter-tab min-h-8 text-[12px] font-medium min-[360px]:text-[13px] ${
            !activeLeague ? "text-filter-tab--active" : ""
          }`}
        >
          Tất cả
        </Link>

        {FILTER_ORDER.map((code) => {
          const isActive = activeLeague === code;
          return (
            <Link
              key={code}
              href={buildFilterHref(code, selectedDateKey)}
              aria-current={isActive ? "page" : undefined}
              title={LEAGUE_DISPLAY_NAMES[code]}
              className={`text-filter-tab min-h-8 text-[12px] font-medium min-[360px]:text-[13px] ${
                isActive ? "text-filter-tab--active" : ""
              }`}
            >
              {LEAGUE_FILTER_LABELS[code]}
            </Link>
          );
        })}
      </nav>

      <span className="ml-auto shrink-0 whitespace-nowrap text-[12px] font-medium text-[var(--ink-secondary)] tabular-nums min-[360px]:text-[12.5px]">
        {matchCount} trận
      </span>
    </div>
  );
}
