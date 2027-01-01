import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DateStrip } from "@/components/DateStrip";
import { NbaAccordionList } from "@/components/NbaAccordionList";
import { SportStatusNotice } from "@/components/SportStatusNotice";
import { TacticalCourtSvg } from "@/components/TacticalPitchSvg";
import {
  buildSevenDayWindow,
  findAdjacentDatesOutsideWindow,
  formatMonthYearVi,
  getVietnamDateKey,
  parseDateKey,
  pickDefaultDateKey,
} from "@/lib/dates";
import {
  getNbaMatchesForVietnamDate,
  getNbaUpcomingMatchDates,
} from "@/lib/sport-queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Lịch thi đấu NBA | Soi Kèo TX Uy Tín",
  description:
    "Lịch thi đấu NBA theo giờ Việt Nam cùng xác suất đội thắng, kèo chấp điểm và tài/xỉu tổng điểm.",
};

interface NbaSchedulePageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function NbaSchedulePage({
  searchParams,
}: NbaSchedulePageProps) {
  const params = await searchParams;
  const requestedDateKey = parseDateKey(params.date);
  const now = new Date();
  const todayDateKey = getVietnamDateKey(now) ?? "2026-12-31";

  const datesResult = await getNbaUpcomingMatchDates(now);
  const availableDateKeys = datesResult.status === "ok" ? datesResult.data : [];

  const selectedDateKey =
    requestedDateKey ?? pickDefaultDateKey(availableDateKeys, todayDateKey);
  const dayResult =
    datesResult.status === "ok"
      ? await getNbaMatchesForVietnamDate(selectedDateKey, now)
      : { status: datesResult.status, data: [], errorMessage: datesResult.errorMessage };

  const windowDays = buildSevenDayWindow(selectedDateKey, -3);
  const { prevDateKey, nextDateKey } = findAdjacentDatesOutsideWindow(
    availableDateKeys,
    windowDays
  );
  const matchesForDay = dayResult.status === "ok" ? dayResult.data : [];
  const monthYearLabel = formatMonthYearVi(selectedDateKey);

  return (
    <div>
      <section className="hero-band relative overflow-hidden bg-[var(--bg-header)] text-[var(--header-ink)]">
        <div className="page-shell relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[59px] left-[146px] right-0 top-0 z-0 overflow-hidden opacity-60 min-[380px]:left-auto min-[380px]:w-[230px] min-[380px]:opacity-85 sm:right-0 sm:w-[400px] md:bottom-[50px] md:w-[540px] md:opacity-90"
          >
            <TacticalCourtSvg />
          </div>

          <div className="relative z-10 flex flex-col justify-end gap-1.5 pb-3.5 pt-4 sm:pb-4 sm:pt-5 md:flex-row md:items-baseline md:justify-start md:gap-4 md:pb-5 md:pt-6">
            <h1 className="display-title text-[var(--header-ink)]">
              Lịch thi đấu NBA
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

              {(prevDateKey || nextDateKey) && (
                <div className="flex items-center gap-1 md:hidden">
                  {prevDateKey && (
                    <Link
                      href={`/sports/nba?date=${prevDateKey}`}
                      aria-label={`Ngày có trận trước đó (${prevDateKey})`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-white/10 text-[var(--header-ink)]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                  {nextDateKey && (
                    <Link
                      href={`/sports/nba?date=${nextDateKey}`}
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

          <div className="relative z-10">
            <DateStrip
              basePath="/sports/nba"
              days={windowDays}
              selectedDateKey={selectedDateKey}
              availableDateKeys={availableDateKeys}
              prevDateKey={prevDateKey}
              nextDateKey={nextDateKey}
            />
          </div>
        </div>
      </section>

      <div className="page-shell space-y-3 pb-3 pt-3 md:space-y-3.5 md:pt-4">
        {dayResult.status !== "ok" ? (
          <SportStatusNotice
            status={dayResult.status}
            scopeLabel="NBA"
            errorMessage={dayResult.errorMessage}
          />
        ) : matchesForDay.length === 0 ? (
          <div className="space-y-4">
            <SportStatusNotice
              status="empty"
              scopeLabel="NBA"
              emptyTitle="Chưa có trận NBA trong ngày này"
              emptyDescription={`Hiện chưa có lịch thi đấu NBA vào ngày ${selectedDateKey}.`}
            />
            {availableDateKeys.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {availableDateKeys.slice(0, 3).map((dk) => (
                  <Link
                    key={dk}
                    href={`/sports/nba?date=${dk}`}
                    className="inline-flex min-h-9 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--accent-lavender)] transition-[border-color] duration-150 hover:border-[var(--accent-lavender)]"
                  >
                    Xem ngày {dk.split("-").reverse().join("/")}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <NbaAccordionList
            matches={matchesForDay}
            resetKey={selectedDateKey}
          />
        )}
      </div>
    </div>
  );
}
