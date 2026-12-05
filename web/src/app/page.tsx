import { AlertCircle, Calendar } from "lucide-react";
import { LeagueFilter } from "@/components/LeagueFilter";
import { MatchCard } from "@/components/MatchCard";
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
  const matches = configured ? await getUpcomingMatches(activeLeague) : [];
  const grouped = groupMatchesByVietnamDate(matches);

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl [overflow-wrap:break-word]">
            Lịch thi đấu &amp; xác suất trước trận
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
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
          className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-warn-soft)] p-4 text-sm text-[var(--accent-warn)]"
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
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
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
        <div className="space-y-7">
          {grouped.map((group) => (
            <section key={group.dateLabel} className="space-y-3">
              <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                  {group.dateLabel}
                </h2>
                <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                  {group.matches.length} trận
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {group.matches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
