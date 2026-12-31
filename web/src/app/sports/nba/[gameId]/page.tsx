import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { NbaMatchDetailView } from "@/components/NbaMatchDetailView";
import { SportStatusNotice } from "@/components/SportStatusNotice";
import {
  getNbaMatchDetail,
  parseNbaGameIdParam,
} from "@/lib/sport-queries";

export const revalidate = 300;

interface NbaMatchDetailPageProps {
  params: Promise<{ gameId: string }>;
}

export async function generateMetadata({
  params,
}: NbaMatchDetailPageProps): Promise<Metadata> {
  const { gameId } = await params;
  const matchId = parseNbaGameIdParam(gameId);
  if (!matchId) {
    return { title: "Không tìm thấy trận NBA | Soi Kèo TX Uy Tín" };
  }

  const result = await getNbaMatchDetail(matchId);
  if (result.status !== "ok" || !result.data) {
    return { title: "Chi tiết trận NBA | Soi Kèo TX Uy Tín" };
  }

  return {
    title: `${result.data.home_team_name} vs ${result.data.away_team_name} | NBA | Soi Kèo TX Uy Tín`,
    description: `Xác suất đội thắng, kèo chấp điểm, tài/xỉu tổng điểm và Fair Odds trận NBA ${result.data.home_team_name} gặp ${result.data.away_team_name}.`,
  };
}

export default async function NbaMatchDetailPage({
  params,
}: NbaMatchDetailPageProps) {
  const { gameId } = await params;
  const matchId = parseNbaGameIdParam(gameId);
  if (!matchId) {
    notFound();
  }

  const result = await getNbaMatchDetail(matchId);

  if (result.status !== "ok") {
    return (
      <div className="page-shell space-y-5 py-6">
        <Link
          href="/sports/nba"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--ink-secondary)] transition-[background-color,border-color,color] duration-150 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Quay lại NBA</span>
        </Link>

        <SportStatusNotice
          status={result.status}
          scopeLabel="NBA"
          errorMessage={result.errorMessage}
        />
      </div>
    );
  }

  if (!result.data) {
    notFound();
  }

  return <NbaMatchDetailView match={result.data} />;
}
