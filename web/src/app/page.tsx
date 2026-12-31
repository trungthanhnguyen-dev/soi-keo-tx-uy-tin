import Link from "next/link";
import { AlertCircle, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { DateStrip } from "@/components/DateStrip";
import { LeagueFilter } from "@/components/LeagueFilter";
import { MatchAccordionList } from "@/components/MatchAccordionList";
import { TacticalPitchSvg } from "@/components/TacticalPitchSvg";
import {
  buildSevenDayWindow,
  findAdjacentDatesOutsideWindow,
  formatMonthYearVi,
  getVietnamDateKey,
  parseDateKey,
  pickDefaultDateKey,
} from "@/lib/dates";
import {
  getMatchesForVietnamDate,
  getUpcomingMatchDates,
  normalizeLeagueCode,
} from "@/lib/queries";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  LEAGUE_DISPLAY_NAMES,
  type LeagueCode,
  type MatchWithPrediction,
} from "@/lib/types";

export const revalidate = 300;

const LEAGUE_ORDER: readonly LeagueCode[] = ["PL", "PD", "SA", "BL1", "FL1"];

interface HomePageProps {
  searchParams: Promise<{ league?: string; date?: string }>;
}

function groupByLeague(matches: MatchWithPrediction[]) {
  const map = new Map<LeagueCode, MatchWithPrediction[]>();
  for (const match of matches) {
    const existing = map.get(match.league_code);
    if (existing) {
      existing.push(match);
    } else {
      map.set(match.league_code, [match]);
    }
  }

  return LEAGUE_ORDER.filter((code) => map.has(code)).map((code) => {
    const items = [...(map.get(code) ?? [])].sort((a, b) => {
      const ta = Date.parse(a.utc_date);
      const tb = Date.parse(b.utc_date);
      const va = Number.isFinite(ta) ? ta : 0;
      const vb = Number.isFinite(tb) ? tb : 0;
      if (va !== vb) return va - vb;
      return a.id - b.id;
    });

    const matchdays = new Set(
      items
        .map((m) => m.matchday)
        .filter((d): d is number => typeof d === "number" && Number.isInteger(d))
    );

    return {
      leagueCode: code,
      matchday: matchdays.size === 1 ? [...matchdays][0] : null,
      matches: items,
    };
  });
}

function buildPageHref(dateKey: string, league?: LeagueCode): string {
  const params = new URLSearchParams();
  if (league) params.set("league", league);
  params.set("date", dateKey);
  return `/?${params.toString()}`;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const activeLeague = normalizeLeagueCode(params.league);
  const requestedDateKey = parseDateKey(params.date);
  const configured = isSupabaseConfigured();
  const now = new Date();
  const todayDateKey = getVietnamDateKey(now) ?? "2026-12-31";

  // Fetch ALL upcoming Vietnam date keys separately (paginated, no 100-match cap)
  const availableDateKeys = configured
    ? await getUpcomingMatchDates(activeLeague, now)
    : [];

  const selectedDateKey =
    requestedDateKey ?? pickDefaultDateKey(availableDateKeys, todayDateKey);

  // Fetch ALL upcoming matches for the exact selected Vietnam date (paginated, deduped)
  const matchesForSelectedDate = configured
    ? await getMatchesForVietnamDate(selectedDateKey, activeLeague, now)
    : [];

  const windowDays = buildSevenDayWindow(selectedDateKey, -3);
  const { prevDateKey, nextDateKey } = findAdjacentDatesOutsideWindow(
    availableDateKeys,
    windowDays
  );

  const leagueGroups = groupByLeague(matchesForSelectedDate);
  const monthYearLabel = formatMonthYearVi(selectedDateKey);

  return (
    <div>
      {/* Seamless solid purple hero band with tactical pitch SVG and flush 7-day strip */}
      <section className="hero-band relative overflow-hidden bg-[var(--bg-header)] text-[var(--header-ink)]">
        <div className="page-shell relative">
          {/* Decorative tilted pitch SVG anchored strictly right so it never crosses 320px text */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[59px] left-[146px] right-0 top-0 z-0 overflow-hidden opacity-60 min-[380px]:left-auto min-[380px]:w-[230px] min-[380px]:opacity-85 sm:right-0 sm:w-[400px] md:bottom-[50px] md:w-[540px] md:opacity-90"
          >
            <TacticalPitchSvg />
          </div>

          {/* Hero heading & dynamic month/year */}
          <div className="relative z-10 flex flex-col justify-end gap-1.5 pb-3.5 pt-4 sm:pb-4 sm:pt-5 md:flex-row md:items-baseline md:justify-start md:gap-4 md:pb-5 md:pt-6">
            <h1 className="display-title text-[var(--header-ink)]">
              Lịch thi đấu
            </h1>
            <div className="flex items-center justify-between gap-2 md:justify-start">
              <div className="flex items-center gap-3 md:gap-4">
                <span
                  aria-hidden="true"
                  className="hidden h-5 w-px bg-white/30 md:block"
                />
                <span className="whitespace-nowrap rounded bg-[var(--bg-header)]/60 pr-1 text-[13px] font-medium text-[var(--header-ink-muted)] min-[380px]:bg-transparent min-[380px]:pr-0 min-[380px]:text-[13.5px] md:text-[15px]">
                  {monthYearLabel}
                </span>
              </div>

              {/* Mobile out-of-window date arrows */}
              {(prevDateKey || nextDateKey) && (
                <div className="flex items-center gap-1 md:hidden">
                  {prevDateKey && (
                    <Link
                      href={buildPageHref(prevDateKey, activeLeague)}
                      aria-label={`Ngày có trận trước đó (${prevDateKey})`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white/10 text-[var(--header-ink)]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                  {nextDateKey && (
                    <Link
                      href={buildPageHref(nextDateKey, activeLeague)}
                      aria-label={`Ngày có trận tiếp theo (${nextDateKey})`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white/10 text-[var(--header-ink)]"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 7-day strip flush with bottom edge of purple header */}
          <div className="relative z-10">
            <DateStrip
              basePath="/"
              days={windowDays}
              selectedDateKey={selectedDateKey}
              availableDateKeys={availableDateKeys}
              prevDateKey={prevDateKey}
              nextDateKey={nextDateKey}
              extraQuery={{ league: activeLeague }}
            />
          </div>
        </div>
      </section>

      {/* Main content area */}
      <div className="page-shell space-y-3 pb-3 pt-3 md:space-y-3.5 md:pt-4">
        <LeagueFilter
          activeLeague={activeLeague}
          selectedDateKey={selectedDateKey}
          matchCount={matchesForSelectedDate.length}
        />

        {!configured ? (
          <div
            role="status"
            className="surface-card flex items-start gap-3 border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] p-4 text-sm text-[var(--accent-warn)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Chưa cấu hình kết nối Supabase</p>
              <p className="text-xs leading-relaxed">
                Tạo file <code>web/.env.local</code> từ{" "}
                <code>web/.env.example</code> và điền{" "}
                <code>NEXT_PUBLIC_SUPABASE_URL</code> cùng{" "}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> để tải dữ liệu trận
                đấu.
              </p>
            </div>
          </div>
        ) : leagueGroups.length === 0 ? (
          <div className="surface-card px-6 py-12 text-center">
            <Calendar
              className="mx-auto h-7 w-7 text-[var(--ink-secondary)]"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-[15px] font-semibold text-[var(--ink-primary)]">
              Chưa có trận trong ngày này
            </h2>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              {activeLeague
                ? `Hiện chưa có lịch ${LEAGUE_DISPLAY_NAMES[activeLeague]} vào ngày ${selectedDateKey}.`
                : `Hiện chưa có lịch thi đấu vào ngày ${selectedDateKey}.`}
            </p>
            {availableDateKeys.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {availableDateKeys.slice(0, 3).map((dk) => (
                  <Link
                    key={dk}
                    href={buildPageHref(dk, activeLeague)}
                    className="inline-flex min-h-9 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--accent-lavender)] transition-[border-color] duration-150 hover:border-[var(--accent-lavender)]"
                  >
                    Xem ngày {dk.split("-").reverse().join("/")}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <MatchAccordionList
            groups={leagueGroups}
            resetKey={`${selectedDateKey}:${activeLeague ?? "ALL"}`}
          />
        )}
      </div>
    </div>
  );
}
