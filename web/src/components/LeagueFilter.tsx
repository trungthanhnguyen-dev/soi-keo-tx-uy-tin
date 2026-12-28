import Link from "next/link";
import { LEAGUE_SHORT_LABELS, type LeagueCode } from "@/lib/types";

const FILTER_ORDER: readonly LeagueCode[] = ["PL", "PD", "SA", "BL1", "FL1"];

interface LeagueFilterProps {
  activeLeague?: LeagueCode;
}

const FILTER_ITEM_BASE =
  "league-tab inline-flex min-h-11 min-w-11 items-center justify-center whitespace-nowrap px-1.5 text-[12.5px] font-medium min-[360px]:px-2.5 min-[360px]:text-sm sm:px-4";

export function LeagueFilter({ activeLeague }: LeagueFilterProps) {
  return (
    <nav
      aria-label="Lọc theo giải đấu"
      className="league-tab-bar grid grid-cols-3 gap-1.5 pb-0 min-[360px]:gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-1"
    >
      <Link
        href="/"
        aria-current={!activeLeague ? "page" : undefined}
        className={`${FILTER_ITEM_BASE} ${!activeLeague ? "league-tab--active" : ""}`}
      >
        Tất cả
      </Link>

      {FILTER_ORDER.map((code) => {
        const isActive = activeLeague === code;
        const shortLabel = LEAGUE_SHORT_LABELS[code];
        return (
          <Link
            key={code}
            href={`/?league=${code}`}
            aria-current={isActive ? "page" : undefined}
            className={`${FILTER_ITEM_BASE} ${isActive ? "league-tab--active" : ""}`}
          >
            {code === "PL" ? (
              <>
                <span className="league-pl-short">{shortLabel}</span>
                <span className="league-pl-full">Ngoại hạng Anh</span>
              </>
            ) : (
              shortLabel
            )}
          </Link>
        );
      })}
    </nav>
  );
}
