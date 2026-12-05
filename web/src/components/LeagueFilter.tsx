import Link from "next/link";
import {
  LEAGUE_SHORT_LABELS,
  type LeagueCode,
} from "@/lib/types";

const FILTER_ORDER: readonly LeagueCode[] = ["PL", "PD", "SA", "BL1", "FL1"];

interface LeagueFilterProps {
  activeLeague?: LeagueCode;
}

export function LeagueFilter({ activeLeague }: LeagueFilterProps) {
  return (
    <nav
      aria-label="Lọc theo giải đấu"
      className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      <Link
        href="/"
        aria-current={!activeLeague ? "page" : undefined}
        className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow] duration-150 ${
          !activeLeague
            ? "reef-gradient-fill border-transparent text-white shadow-xs"
            : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
        }`}
      >
        Tất cả
      </Link>

      {FILTER_ORDER.map((code) => {
        const isActive = activeLeague === code;
        return (
          <Link
            key={code}
            href={`/?league=${code}`}
            aria-current={isActive ? "page" : undefined}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow] duration-150 ${
              isActive
                ? "reef-gradient-fill border-transparent text-white shadow-xs"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            }`}
          >
            {LEAGUE_SHORT_LABELS[code]}
          </Link>
        );
      })}
    </nav>
  );
}
