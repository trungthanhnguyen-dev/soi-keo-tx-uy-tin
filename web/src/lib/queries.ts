import {
  getUtcBoundsForVietnamDate,
  getVietnamDateKey,
  parseDateKey,
} from "@/lib/dates";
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

const UPCOMING_GRACE_MS = 2 * 60 * 60 * 1000;
const UPCOMING_MATCH_LIMIT = 100;
const UPCOMING_PAGE_SIZE = 1000;
const UPCOMING_MAX_PAGES = 50;
const ACCURACY_PAGE_SIZE = 1000;
const ACCURACY_MAX_PAGES = 50;

const EVALUATED_HISTORY_SELECT =
  "id, match_id, model_version, is_current, is_locked, calculated_at, expected_home_goals, expected_away_goals, prob_home, prob_draw, prob_away, prob_over_15, prob_over_25, prob_over_35, prob_btts_yes, actual_outcome, brier_1x2, hit_1x2, hit_over_25, hit_btts, evaluated_at, match:matches(id, league_code, season, matchday, utc_date, status, home_team_id, home_team_name, home_team_crest, away_team_id, away_team_name, away_team_crest, home_goals, away_goals, updated_at, league:leagues(code, name, country, emblem_url))";

interface RawMatchWithJoins extends MatchRow {
  league?: League | League[] | null;
  predictions?: Prediction[] | null;
}

interface RawEvaluatedPredictionRow extends Omit<Prediction, "top_scores"> {
  top_scores?: TopScore[] | null;
  match?:
    | (MatchRow & { league?: League | League[] | null })
    | (MatchRow & { league?: League | League[] | null })[]
    | null;
}

interface MetricProjectionRow {
  hit_1x2: boolean | null;
  hit_over_25: boolean | null;
  hit_btts: boolean | null;
  brier_1x2: number | null;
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

function normalizePrediction(pred: Omit<Prediction, "top_scores"> & { top_scores?: unknown }): Prediction {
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
  leagueCode?: string,
  now: Date = new Date()
): Promise<MatchWithPrediction[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return [];
  }

  const cutoffIso = new Date(now.getTime() - UPCOMING_GRACE_MS).toISOString();

  let query = supabase
    .from("matches")
    .select("*, league:leagues(*), predictions(*)")
    .in("status", ["SCHEDULED", "TIMED"])
    .gte("utc_date", cutoffIso)
    .order("utc_date", { ascending: true })
    .limit(UPCOMING_MATCH_LIMIT);

  const normalized = normalizeLeagueCode(leagueCode);
  if (normalized) {
    query = query.eq("league_code", normalized);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[queries] getUpcomingMatches failed:", error.message);
    throw new Error(`Không thể tải lịch thi đấu từ Supabase: ${error.message}`);
  }

  if (!data) {
    return [];
  }

  return (data as unknown as RawMatchWithJoins[]).map(mapRawMatch);
}

/**
 * Returns all unique Asia/Ho_Chi_Minh calendar dates (YYYY-MM-DD, sorted)
 * that have upcoming SCHEDULED/TIMED matches, paginating completely so dates
 * beyond the 100-match horizon are never dropped.
 */
export async function getUpcomingMatchDates(
  leagueCode?: string,
  now: Date = new Date()
): Promise<string[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return [];
  }

  const cutoffIso = new Date(now.getTime() - UPCOMING_GRACE_MS).toISOString();
  const normalized = normalizeLeagueCode(leagueCode);
  const dateSet = new Set<string>();

  for (let page = 0; page < UPCOMING_MAX_PAGES; page += 1) {
    const from = page * UPCOMING_PAGE_SIZE;
    const to = from + UPCOMING_PAGE_SIZE - 1;

    let query = supabase
      .from("matches")
      .select("id, utc_date")
      .in("status", ["SCHEDULED", "TIMED"])
      .gte("utc_date", cutoffIso)
      .order("utc_date", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);

    if (normalized) {
      query = query.eq("league_code", normalized);
    }

    const { data, error } = await query;
    if (error) {
      console.error("[queries] getUpcomingMatchDates failed:", error.message);
      throw new Error(`Không thể tải danh sách ngày thi đấu từ Supabase: ${error.message}`);
    }

    const batch = (data as unknown as Array<{ id: number; utc_date: string }> | null) ?? [];
    for (const row of batch) {
      const key = getVietnamDateKey(row.utc_date);
      if (key) {
        dateSet.add(key);
      }
    }

    if (batch.length < UPCOMING_PAGE_SIZE) {
      break;
    }
  }

  return [...dateSet].sort();
}

/**
 * Fetches ALL upcoming SCHEDULED/TIMED matches falling on a specific
 * Asia/Ho_Chi_Minh calendar date, paginating cleanly and deduplicating by id.
 * When `now` is provided, preserves the same upcoming cutoff (now - 2h) as
 * getUpcomingMatches so past matches are excluded consistently.
 */
export async function getMatchesForVietnamDate(
  rawDateKey: string,
  leagueCode?: string,
  now?: Date
): Promise<MatchWithPrediction[]> {
  const dateKey = parseDateKey(rawDateKey);
  if (!dateKey) {
    return [];
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return [];
  }

  const { startIso, endIso } = getUtcBoundsForVietnamDate(dateKey);
  let effectiveStartIso = startIso;
  if (now) {
    const cutoffMs = now.getTime() - UPCOMING_GRACE_MS;
    const startMs = Date.parse(startIso);
    const endMs = Date.parse(endIso);
    if (cutoffMs >= endMs) {
      return [];
    }
    if (cutoffMs > startMs) {
      effectiveStartIso = new Date(cutoffMs).toISOString();
    }
  }

  const normalized = normalizeLeagueCode(leagueCode);
  const byId = new Map<number, MatchWithPrediction>();

  for (let page = 0; page < UPCOMING_MAX_PAGES; page += 1) {
    const from = page * UPCOMING_PAGE_SIZE;
    const to = from + UPCOMING_PAGE_SIZE - 1;

    let query = supabase
      .from("matches")
      .select("*, league:leagues(*), predictions(*)")
      .in("status", ["SCHEDULED", "TIMED"])
      .gte("utc_date", effectiveStartIso)
      .lt("utc_date", endIso)
      .order("utc_date", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to);

    if (normalized) {
      query = query.eq("league_code", normalized);
    }

    const { data, error } = await query;
    if (error) {
      console.error("[queries] getMatchesForVietnamDate failed:", error.message);
      throw new Error(`Không thể tải lịch thi đấu theo ngày từ Supabase: ${error.message}`);
    }

    const batch = (data as unknown as RawMatchWithJoins[] | null) ?? [];
    for (const raw of batch) {
      const mapped = mapRawMatch(raw);
      byId.set(mapped.id, mapped);
    }

    if (batch.length < UPCOMING_PAGE_SIZE) {
      break;
    }
  }

  return [...byId.values()].sort((a, b) => {
    const ta = Date.parse(a.utc_date);
    const tb = Date.parse(b.utc_date);
    const va = Number.isFinite(ta) ? ta : 0;
    const vb = Number.isFinite(tb) ? tb : 0;
    if (va !== vb) return va - vb;
    return a.id - b.id;
  });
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

  const { data, error } = await supabase
    .from("matches")
    .select("*, league:leagues(*), predictions(*)")
    .eq("id", matchId)
    .maybeSingle();

  if (error) {
    console.error("[queries] getMatchDetail failed:", error.message);
    throw new Error(`Không thể tải chi tiết trận đấu từ Supabase: ${error.message}`);
  }

  if (!data) {
    return null;
  }

  return mapRawMatch(data as unknown as RawMatchWithJoins);
}

export async function getEvaluatedHistory(
  limit = 20
): Promise<EvaluatedMatchRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return [];
  }

  const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit)));

  const { data, error } = await supabase
    .from("predictions")
    .select(EVALUATED_HISTORY_SELECT)
    .eq("is_current", true)
    .not("evaluated_at", "is", null)
    .order("evaluated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(safeLimit);

  if (error) {
    console.error("[queries] getEvaluatedHistory failed:", error.message);
    throw new Error(`Không thể tải lịch sử chấm điểm từ Supabase: ${error.message}`);
  }

  if (!data) {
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
}

export async function getAccuracySummary(): Promise<AccuracySummary> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return computeAccuracySummary([]);
  }

  const metricRows: MetricProjectionRow[] = [];

  for (let page = 0; page < ACCURACY_MAX_PAGES; page += 1) {
    const from = page * ACCURACY_PAGE_SIZE;
    const to = from + ACCURACY_PAGE_SIZE - 1;

    const { data, error } = await supabase
      .from("predictions")
      .select("hit_1x2, hit_over_25, hit_btts, brier_1x2")
      .eq("is_current", true)
      .not("evaluated_at", "is", null)
      .order("id", { ascending: true })
      .range(from, to);

    if (error) {
      console.error("[queries] getAccuracySummary failed:", error.message);
      throw new Error(`Không thể tổng hợp độ chính xác từ Supabase: ${error.message}`);
    }

    const batch = (data as unknown as MetricProjectionRow[] | null) ?? [];
    metricRows.push(...batch);

    if (batch.length < ACCURACY_PAGE_SIZE) {
      break;
    }
  }

  return computeAccuracySummary(metricRows);
}
