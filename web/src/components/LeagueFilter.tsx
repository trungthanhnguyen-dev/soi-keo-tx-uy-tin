import Link from "next/link";
import { LEAGUE_SHORT_LABELS, type LeagueCode } from "@/lib/types";

const FILTER_ORDER: readonly LeagueCode[] = ["PL", "PD", "SA", "BL1", "FL1"];

interface LeagueFilterProps {
  activeLeague?: LeagueCode;
}

const FILTER_ITEM_BASE =
  "inline-flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap rounded-xl border px-1.5 text-[12.5px] font-medium transition-[background-color,border-color,color] duration-150 min-[360px]:px-2.5 min-[360px]:text-sm sm:px-4";

const FILTER_ITEM_ACTIVE =
  "border-[var(--accent-pitch)] bg-[var(--accent-pitch-soft)] text-[var(--accent-pitch)]";

const FILTER_ITEM_INACTIVE =
  "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]";

export function LeagueFilter({ activeLeague }: LeagueFilterProps) {
  return (
    <nav
      aria-label="Lọc theo giải đấu"
      className="grid grid-cols-3 gap-1.5 min-[360px]:gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2"
    >
      <Link
        href="/"
        aria-current={!activeLeague ? "page" : undefined}
        className={`${FILTER_ITEM_BASE} ${
          !activeLeague ? FILTER_ITEM_ACTIVE : FILTER_ITEM_INACTIVE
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
            className={`${FILTER_ITEM_BASE} ${
              isActive ? FILTER_ITEM_ACTIVE : FILTER_ITEM_INACTIVE
            }`}
          >
            {LEAGUE_SHORT_LABELS[code]}
          </Link>
        );
      })}
    </nav>
  );
}
