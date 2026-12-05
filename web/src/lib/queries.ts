import { formatVietnamDateGroup } from "@/lib/format";
import { getSupabaseClient } from "@/lib/supabase";
import {
  TOP_5_LEAGUE_CODES,
  type AccuracySummary,
  type EvaluatedMatchRow,
  type League,
  type LeagueCode,
  type MatchRow,
  type MatchWithPrediction,
  type Prediction,
  type TopScore,
} from "@/lib/types";

interface RawMatchWithJoins extends MatchRow {
  league?: League | League[] | null;
  predictions?: Prediction[] | null;
}

interface RawEvaluatedPredictionRow extends Prediction {
  match?: (MatchRow & { league?: League | League[] | null }) | (MatchRow & { league?: League | League[] | null })[] | null;
}

export function normalizeLeagueCode(
  raw: string | null | undefined
): LeagueCode | undefined {
  if (!raw) return undefined;
  const candidate = raw.trim().toUpperCase();
  return (TOP_5_LEAGUE_CODES as readonly string[]).includes(candidate)
    ? (candidate as LeagueCode)
    : undefined;
}

export function parseTopScores(raw: unknown): TopScore[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const valid: TopScore[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const candidate = item as Record<string, unknown>;
    const home = candidate.home;
    const away = candidate.away;
    const prob = candidate.prob;

    if (
      typeof home === "number" &&
      Number.isInteger(home) &&
      home >= 0 &&
      typeof away === "number" &&
      Number.isInteger(away) &&
      away >= 0 &&
      typeof prob === "number" &&
      Number.isFinite(prob) &&
      prob >= 0 &&
      prob <= 1
    ) {
      valid.push({ home, away, prob });
    }
  }

  return valid.sort((a, b) => b.prob - a.prob).slice(0, 6);
}

function normalizePrediction(pred: Prediction): Prediction {
  return {
    ...pred,
    top_scores: parseTopScores(pred.top_scores),
  };
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value;
}

export function pickCurrentPrediction(
  predictions: Prediction[] | null | undefined
): Prediction | null {
  if (!predictions || predictions.length === 0) {
    return null;
  }

  const currentRows = predictions.filter((p) => p.is_current === true);
  if (currentRows.length === 0) {
    return null;
  }

  const sorted = [...currentRows].sort((a, b) => {
    const timeA = Date.parse(a.calculated_at);
    const timeB = Date.parse(b.calculated_at);
    const validA = Number.isFinite(timeA) ? timeA : 0;
    const validB = Number.isFinite(timeB) ? timeB : 0;
    if (validB !== validA) return validB - validA;
    return b.id - a.id;
  });

  return normalizePrediction(sorted[0]);
}

function averageBoolean(values: Array<boolean | null | undefined>): number | null {
  let count = 0;
  let hits = 0;
  for (const value of values) {
    if (typeof value === "boolean") {
      count += 1;
      if (value) hits += 1;
    }
  }
  return count === 0 ? null : hits / count;
}

function averageFiniteNumber(
  values: Array<number | null | undefined>
): number | null {
  let count = 0;
  let sum = 0;
  for (const value of values) {
    if (typeof value === "number" && Number.isFinite(value)) {
      count += 1;
      sum += value;
    }
  }
  return count === 0 ? null : sum / count;
}

export function computeAccuracySummary(
  rows: Array<
    Pick<Prediction, "hit_1x2" | "hit_over_25" | "hit_btts" | "brier_1x2">
  >
): AccuracySummary {
  if (!rows || rows.length === 0) {
    return {
      total: 0,
      hit1x2Rate: null,
      hitOver25Rate: null,
      hitBttsRate: null,
      avgBrier1x2: null,
    };
  }

  return {
    total: rows.length,
    hit1x2Rate: averageBoolean(rows.map((r) => r.hit_1x2)),
    hitOver25Rate: averageBoolean(rows.map((r) => r.hit_over_25)),
    hitBttsRate: averageBoolean(rows.map((r) => r.hit_btts)),
    avgBrier1x2: averageFiniteNumber(rows.map((r) => r.brier_1x2)),
  };
}

export function groupMatchesByVietnamDate(
  matches: MatchWithPrediction[]
): Array<{ dateLabel: string; matches: MatchWithPrediction[] }> {
  const groupMap = new Map<string, MatchWithPrediction[]>();

  for (const match of matches) {
    const label = formatVietnamDateGroup(match.utc_date);
    const existing = groupMap.get(label);
    if (existing) {
      existing.push(match);
    } else {
      groupMap.set(label, [match]);
    }
  }

  return Array.from(groupMap.entries()).map(([dateLabel, items]) => ({
    dateLabel,
    matches: items,
  }));
}

function mapRawMatch(row: RawMatchWithJoins): MatchWithPrediction {
  const { league, predictions, ...matchFields } = row;
  return {
    ...matchFields,
    league: unwrapSingle(league),
    prediction: pickCurrentPrediction(predictions),
  };
}

export async function getUpcomingMatches(
  leagueCode?: string
): Promise<MatchWithPrediction[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return [];
  }

  try {
    let query = supabase
      .from("matches")
      .select("*, league:leagues(*), predictions(*)")
      .in("status", ["SCHEDULED", "TIMED"])
      .order("utc_date", { ascending: true });

    const normalized = normalizeLeagueCode(leagueCode);
    if (normalized) {
      query = query.eq("league_code", normalized);
    }

    const { data, error } = await query;
    if (error || !data) {
      return [];
    }

    return (data as unknown as RawMatchWithJoins[]).map(mapRawMatch);
  } catch {
    return [];
  }
}

export async function getMatchDetail(
  matchId: number
): Promise<MatchWithPrediction | null> {
  if (!Number.isInteger(matchId) || matchId <= 0) {
    return null;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase
      .from("matches")
      .select("*, league:leagues(*), predictions(*)")
      .eq("id", matchId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return mapRawMatch(data as unknown as RawMatchWithJoins);
  } catch {
    return null;
  }
}

export async function getEvaluatedHistory(
  limit = 20
): Promise<EvaluatedMatchRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return [];
  }

  const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit)));

  try {
    const { data, error } = await supabase
      .from("predictions")
      .select("*, match:matches(*, league:leagues(*))")
      .eq("is_current", true)
      .not("evaluated_at", "is", null)
      .order("evaluated_at", { ascending: false })
      .limit(safeLimit);

    if (error || !data) {
      return [];
    }

    const rows: EvaluatedMatchRow[] = [];
    for (const raw of data as unknown as RawEvaluatedPredictionRow[]) {
      const match = unwrapSingle(raw.match);
      if (!match) continue;
      const { match: _unusedMatch, ...predictionFields } = raw;
      void _unusedMatch;
      const { league, ...matchFields } = match;
      rows.push({
        prediction: normalizePrediction(predictionFields),
        match: {
          ...matchFields,
          league: unwrapSingle(league),
        },
      });
    }

    return rows;
  } catch {
    return [];
  }
}
