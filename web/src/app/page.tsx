import { AlertCircle, Calendar } from "lucide-react";
import { FeaturedMatch } from "@/components/FeaturedMatch";
import { LeagueFilter } from "@/components/LeagueFilter";
import { MatchCard } from "@/components/MatchCard";
import { pickFeaturedMatch } from "@/lib/featured-match";
import {
  getUpcomingMatches,
  groupMatchesByVietnamDate,
  normalizeLeagueCode,
} from "@/lib/queries";
import { isSupabaseConfigured } from "@/lib/supabase";
import { LEAGUE_DISPLAY_NAMES } from "@/lib/types";

export const revalidate = 300;

interface HomePageProps {
  searchParams: Promise<{ league?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const activeLeague = normalizeLeagueCode(params.league);
  const configured = isSupabaseConfigured();
  const now = new Date();
  const matches = configured ? await getUpcomingMatches(activeLeague, now) : [];
  const grouped = groupMatchesByVietnamDate(matches);

  const firstGroup = grouped[0];
  const featured = firstGroup ? pickFeaturedMatch(firstGroup.matches, now) : null;

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="space-y-1.5">
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[28px] [overflow-wrap:break-word]">
            Lịch thi đấu và xác suất trước trận
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            {activeLeague
              ? `Đang lọc giải ${LEAGUE_DISPLAY_NAMES[activeLeague]}, giờ hiển thị theo Việt Nam (UTC+7).`
              : "Top 5 giải vô địch châu Âu. Xác suất suy ra từ cùng một ma trận tỉ số, giờ Việt Nam (UTC+7)."}
          </p>
        </div>

        <LeagueFilter activeLeague={activeLeague} />
      </section>

      {!configured && (
        <div
          role="status"
          className="cobalt-card flex items-start gap-3 border border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] p-4 text-sm text-[var(--accent-warn)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold">Chưa cấu hình kết nối Supabase</p>
            <p className="text-xs leading-relaxed">
              Tạo file <code>web/.env.local</code> từ{" "}
              <code>web/.env.example</code> và điền{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> cùng{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (Publishable key) để
              tải dữ liệu trận đấu.
            </p>
          </div>
        </div>
      )}

      {configured && grouped.length === 0 ? (
        <div className="cobalt-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
          <Calendar
            className="mx-auto h-8 w-8 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <h2 className="mt-3 text-base font-semibold text-[var(--ink-primary)]">
            Chưa có trận sắp đá
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">
            {activeLeague
              ? `Hiện chưa có lịch thi đấu sắp tới cho ${LEAGUE_DISPLAY_NAMES[activeLeague]}.`
              : "Hệ thống chưa có trận đấu sắp tới trong cơ sở dữ liệu."}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map((group, groupIndex) => {
            const isFirstGroup = groupIndex === 0;
            const groupFeatured = isFirstGroup ? featured : null;
            const regularMatches = groupFeatured
              ? group.matches.filter((m) => m.id !== groupFeatured.id)
              : group.matches;
            const gridClasses =
              regularMatches.length === 2
                ? "adaptive-group-2"
                : "grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3";

            return (
              <section key={group.dateLabel} className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                  <h2 className="inline-flex min-w-0 items-center gap-2 text-base font-bold tracking-[-0.01em] text-[var(--ink-primary)]">
                    <Calendar
                      className="h-4 w-4 shrink-0 text-[var(--accent-pitch)]"
                      aria-hidden="true"
                    />
                    <span className="[overflow-wrap:break-word]">
                      {group.dateLabel}
                    </span>
                  </h2>
                  <span className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                    {group.matches.length} trận
                  </span>
                </div>

                {groupFeatured && <FeaturedMatch match={groupFeatured} />}

                {regularMatches.length > 0 && (
                  <div className="space-y-3">
                    {groupFeatured && (
                      <div className="flex items-center justify-between gap-2 pt-2">
                        <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                          <Calendar
                            className="h-4 w-4 shrink-0 text-[var(--accent-pitch)]"
                            aria-hidden="true"
                          />
                          <span>Các trận khác</span>
                        </h3>
                        <span className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--ink-muted)] tabular-nums">
                          {regularMatches.length} trận
                        </span>
                      </div>
                    )}

                    {regularMatches.length === 1 ? (
                      <div className="adaptive-group-1">
                        <MatchCard match={regularMatches[0]} layout="horizontal" />
                      </div>
                    ) : (
                      <div className={gridClasses}>
                        {regularMatches.map((match) => (
                          <MatchCard key={match.id} match={match} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
