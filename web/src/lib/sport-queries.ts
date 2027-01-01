import {
  getUtcBoundsForVietnamDate,
  getVietnamDateKey,
  parseDateKey,
} from "@/lib/dates";
import { formatVietnamDateGroup } from "@/lib/format";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  NbaAccuracySummary,
  NbaContext,
  NbaEvaluatedMatchRow,
  NbaEvaluationDetails,
  NbaMarkets,
  NbaMatchWithPrediction,
  NbaMoneylineMarket,
  NbaSpreadLine,
  NbaSpreadMarket,
  NbaTotalLine,
  NbaTotalMarket,
  SportLeague,
  SportMatchRow,
  SportPrediction,
  SportQueryResult,
} from "@/lib/sport-types";

const NBA_LEAGUE_CODE = "NBA";
const NBA_UPCOMING_GRACE_MS = 3 * 60 * 60 * 1000;
const NBA_UPCOMING_LIMIT = 100;
const NBA_PAGE_SIZE = 1000;
const NBA_MAX_PAGES = 50;
const NBA_ACCURACY_PAGE_SIZE = 1000;
const NBA_ACCURACY_MAX_PAGES = 50;
const TWO_WAY_SUM_TOLERANCE = 1e-4;

const NBA_EVALUATED_HISTORY_SELECT =
  "id, match_id, model_version, is_current, is_locked, calculated_at, prob_home, prob_draw, prob_away, expected_home_score, expected_away_score, markets, actual_outcome, brier_winner, hit_winner, evaluation_details, evaluated_at, match:sport_matches!inner(*, league:sport_leagues(*))";

interface RawSportPrediction extends Omit<SportPrediction<unknown, unknown>, "markets" | "evaluation_details"> {
  markets?: unknown;
  evaluation_details?: unknown;
}

interface RawSportMatchWithJoins extends SportMatchRow {
  league?: SportLeague | SportLeague[] | null;
  predictions?: RawSportPrediction[] | null;
}

interface RawNbaEvaluatedRow extends RawSportPrediction {
  match?:
    | (SportMatchRow & { league?: SportLeague | SportLeague[] | null })
    | (SportMatchRow & { league?: SportLeague | SportLeague[] | null })[]
    | null;
}

interface NbaMetricProjectionRow {
  hit_winner: boolean | null;
  brier_winner: number | null;
  evaluation_details?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nonNegativeFiniteOrNull(value: unknown): number | null {
  const num = finiteNumberOrNull(value);
  return num !== null && num >= 0 ? num : null;
}

function nonNegativeIntOrNull(value: unknown): number | null {
  const num = nonNegativeFiniteOrNull(value);
  return num !== null && Number.isInteger(num) ? num : null;
}

function isValidUnitProbability(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

export function isValidTwoWayProbabilities(
  probHome: unknown,
  probAway: unknown
): boolean {
  if (!isValidUnitProbability(probHome) || !isValidUnitProbability(probAway)) {
    return false;
  }
  return Math.abs(probHome + probAway - 1) <= TWO_WAY_SUM_TOLERANCE;
}

export function parseNbaGameIdParam(rawGameId: string | null | undefined): string | null {
  if (!rawGameId) return null;
  const trimmed = rawGameId.trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return null;
  }
  return `nba:${trimmed}`;
}

export function toNbaUrlId(matchId: string): string {
  return matchId.startsWith("nba:") ? matchId.slice(4) : matchId;
}

export function normalizeAccuracyTab(
  raw: string | readonly string[] | undefined
): "football" | "nba" {
  const single = Array.isArray(raw) ? (raw.length === 1 ? raw[0] : undefined) : raw;
  if (typeof single !== "string") {
    return "football";
  }
  return single.trim().toLowerCase() === "nba" ? "nba" : "football";
}

function parseNbaContext(raw: unknown): NbaContext | null {
  if (!isRecord(raw)) {
    return null;
  }
  return {
    home_rest_days: nonNegativeIntOrNull(raw.home_rest_days),
    away_rest_days: nonNegativeIntOrNull(raw.away_rest_days),
    home_b2b: raw.home_b2b === true,
    away_b2b: raw.away_b2b === true,
    neutral_site: raw.neutral_site === true,
  };
}

function parseNbaMoneyline(raw: unknown): NbaMoneylineMarket | null {
  if (!isRecord(raw)) return null;
  if (!isValidTwoWayProbabilities(raw.prob_home, raw.prob_away)) {
    return null;
  }
  return {
    prob_home: raw.prob_home as number,
    prob_away: raw.prob_away as number,
  };
}

function parseNbaSpread(raw: unknown): NbaSpreadMarket | null {
  if (!isRecord(raw)) return null;
  const fairHomeLine = finiteNumberOrNull(raw.fair_home_line);
  const anchorHomeLine = finiteNumberOrNull(raw.anchor_home_line);
  if (fairHomeLine === null || anchorHomeLine === null || !Array.isArray(raw.lines)) {
    return null;
  }

  const lines: NbaSpreadLine[] = [];
  for (const item of raw.lines) {
    if (!isRecord(item)) continue;
    const homeLine = finiteNumberOrNull(item.home_line);
    if (
      homeLine === null ||
      !isValidTwoWayProbabilities(item.prob_home_cover, item.prob_away_cover)
    ) {
      continue;
    }
    lines.push({
      home_line: homeLine,
      prob_home_cover: item.prob_home_cover as number,
      prob_away_cover: item.prob_away_cover as number,
    });
  }

  if (lines.length === 0) {
    return null;
  }

  lines.sort((a, b) => a.home_line - b.home_line);
  return {
    fair_home_line: fairHomeLine,
    anchor_home_line: anchorHomeLine,
    lines,
  };
}

function parseNbaTotal(raw: unknown): NbaTotalMarket | null {
  if (!isRecord(raw)) return null;
  const fairLine = nonNegativeFiniteOrNull(raw.fair_line);
  const anchorLine = nonNegativeFiniteOrNull(raw.anchor_line);
  if (fairLine === null || anchorLine === null || !Array.isArray(raw.lines)) {
    return null;
  }

  const lines: NbaTotalLine[] = [];
  for (const item of raw.lines) {
    if (!isRecord(item)) continue;
    const line = nonNegativeFiniteOrNull(item.line);
    if (line === null || !isValidTwoWayProbabilities(item.prob_over, item.prob_under)) {
      continue;
    }
    lines.push({
      line,
      prob_over: item.prob_over as number,
      prob_under: item.prob_under as number,
    });
  }

  if (lines.length === 0) {
    return null;
  }

  lines.sort((a, b) => a.line - b.line);
  return {
    fair_line: fairLine,
    anchor_line: anchorLine,
    lines,
  };
}

export function parseNbaMarkets(raw: unknown): NbaMarkets | null {
  if (!isRecord(raw)) {
    return null;
  }

  const moneyline = parseNbaMoneyline(raw.moneyline);
  const spread = parseNbaSpread(raw.spread);
  const total = parseNbaTotal(raw.total);
  const context = parseNbaContext(raw.context);

  const expectedPace = nonNegativeFiniteOrNull(raw.expected_pace);
  const expectedMargin = finiteNumberOrNull(raw.expected_margin);
  const expectedTotal = nonNegativeFiniteOrNull(raw.expected_total);
  const sigmaMargin = nonNegativeFiniteOrNull(raw.sigma_margin);
  const sigmaTotal = nonNegativeFiniteOrNull(raw.sigma_total);

  if (
    !moneyline &&
    !spread &&
    !total &&
    !context &&
    expectedPace === null &&
    expectedMargin === null &&
    expectedTotal === null
  ) {
    return null;
  }

  return {
    expected_pace: expectedPace,
    expected_margin: expectedMargin,
    expected_total: expectedTotal,
    sigma_margin: sigmaMargin,
    sigma_total: sigmaTotal,
    context,
    moneyline,
    spread,
    total,
  };
}

export function parseNbaEvaluationDetails(
  raw: unknown
): NbaEvaluationDetails | null {
  if (!isRecord(raw)) {
    return null;
  }

  const actualMargin = finiteNumberOrNull(raw.actual_margin);
  const actualTotal = nonNegativeFiniteOrNull(raw.actual_total);
  const marginError = nonNegativeFiniteOrNull(raw.margin_error);
  const totalError = nonNegativeFiniteOrNull(raw.total_error);
  const marginZscore = finiteNumberOrNull(raw.margin_zscore);
  const totalZscore = finiteNumberOrNull(raw.total_zscore);
  const hitAnchorSpread =
    typeof raw.hit_anchor_spread === "boolean" ? raw.hit_anchor_spread : undefined;
  const hitAnchorTotal =
    typeof raw.hit_anchor_total === "boolean" ? raw.hit_anchor_total : undefined;

  if (
    actualMargin === null &&
    actualTotal === null &&
    marginError === null &&
    totalError === null &&
    hitAnchorSpread === undefined &&
    hitAnchorTotal === undefined
  ) {
    return null;
  }

  const result: NbaEvaluationDetails = {
    actual_margin: actualMargin,
    actual_total: actualTotal,
    margin_error: marginError,
    total_error: totalError,
  };

  if (marginZscore !== null) result.margin_zscore = marginZscore;
  if (totalZscore !== null) result.total_zscore = totalZscore;
  if (hitAnchorSpread !== undefined) result.hit_anchor_spread = hitAnchorSpread;
  if (hitAnchorTotal !== undefined) result.hit_anchor_total = hitAnchorTotal;

  return result;
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value;
}

function normalizeSportPrediction(
  raw: RawSportPrediction
): SportPrediction<NbaMarkets | null, NbaEvaluationDetails | null> {
  return {
    ...raw,
    markets: parseNbaMarkets(raw.markets),
    evaluation_details: parseNbaEvaluationDetails(raw.evaluation_details),
  };
}

export function pickCurrentSportPrediction(
  predictions: RawSportPrediction[] | null | undefined
): SportPrediction<NbaMarkets | null, NbaEvaluationDetails | null> | null {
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

  return normalizeSportPrediction(sorted[0]);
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

function averageBoundedFinite(
  values: Array<number | null | undefined>,
  min: number,
  max?: number
): number | null {
  let count = 0;
  let sum = 0;
  for (const value of values) {
    if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value >= min &&
      (max === undefined || value <= max)
    ) {
      count += 1;
      sum += value;
    }
  }
  return count === 0 ? null : sum / count;
}

export function computeNbaAccuracySummary(
  rows: NbaMetricProjectionRow[]
): NbaAccuracySummary {
  if (!rows || rows.length === 0) {
    return {
      total: 0,
      hitWinnerRate: null,
      avgBrierWinner: null,
      avgMarginError: null,
      avgTotalError: null,
    };
  }

  const evals = rows.map((row) => parseNbaEvaluationDetails(row.evaluation_details));

  return {
    total: rows.length,
    hitWinnerRate: averageBoolean(rows.map((r) => r.hit_winner)),
    avgBrierWinner: averageBoundedFinite(
      rows.map((r) => r.brier_winner),
      0,
      2
    ),
    avgMarginError: averageBoundedFinite(
      evals.map((e) => e?.margin_error ?? null),
      0
    ),
    avgTotalError: averageBoundedFinite(
      evals.map((e) => e?.total_error ?? null),
      0
    ),
  };
}

export function groupSportMatchesByVietnamDate<
  T extends Pick<SportMatchRow, "utc_date">
>(matches: readonly T[]): Array<{ dateLabel: string; matches: T[] }> {
  const groupMap = new Map<string, T[]>();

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

export function isMissingSportSchemaError(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = error.code ?? "";
  if (code === "42P01" || code === "PGRST205" || code === "PGRST200") {
    return true;
  }

  const message = error.message ?? "";
  return (
    /relation .*sport_(leagues|matches|predictions).* does not exist/i.test(message) ||
    /could not find the table .*sport_(leagues|matches|predictions).* in the schema cache/i.test(
      message
    ) ||
    /could not find a relationship between .*sport_/i.test(message)
  );
}

function classifySupabaseError<T>(
  error: { code?: string; message: string },
  fallbackData: T
): SportQueryResult<T> {
  if (isMissingSportSchemaError(error)) {
    return {
      status: "schema_missing",
      data: fallbackData,
      errorMessage: error.message,
    };
  }
  return {
    status: "error",
    data: fallbackData,
    errorMessage: error.message,
  };
}

function mapRawSportMatch(row: RawSportMatchWithJoins): NbaMatchWithPrediction {
  const { league, predictions, ...matchFields } = row;
  return {
    ...matchFields,
    league: unwrapSingle(league),
    prediction: pickCurrentSportPrediction(predictions),
  };
}

export async function getNbaUpcomingMatches(
  now: Date = new Date()
): Promise<SportQueryResult<NbaMatchWithPrediction[]>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { status: "unconfigured", data: [] };
  }

  const cutoffIso = new Date(now.getTime() - NBA_UPCOMING_GRACE_MS).toISOString();

  try {
    const { data, error } = await supabase
      .from("sport_matches")
      .select("*, league:sport_leagues(*), predictions:sport_predictions(*)")
      .eq("league_code", NBA_LEAGUE_CODE)
      .in("status", ["SCHEDULED", "IN_PLAY"])
      .gte("utc_date", cutoffIso)
      .order("utc_date", { ascending: true })
      .limit(NBA_UPCOMING_LIMIT);

    if (error) {
      return classifySupabaseError(error, []);
    }

    const rows = (data as unknown as RawSportMatchWithJoins[] | null) ?? [];
    return {
      status: "ok",
      data: rows.map(mapRawSportMatch),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kết nối Supabase";
    return { status: "error", data: [], errorMessage: message };
  }
}

/**
 * Returns all unique Asia/Ho_Chi_Minh dates (sorted) that have upcoming NBA
 * SCHEDULED/IN_PLAY games, paginating past the 100-game horizon.
 */
export async function getNbaUpcomingMatchDates(
  now: Date = new Date()
): Promise<SportQueryResult<string[]>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { status: "unconfigured", data: [] };
  }

  const cutoffIso = new Date(now.getTime() - NBA_UPCOMING_GRACE_MS).toISOString();
  const dateSet = new Set<string>();

  try {
    for (let page = 0; page < NBA_MAX_PAGES; page += 1) {
      const from = page * NBA_PAGE_SIZE;
      const to = from + NBA_PAGE_SIZE - 1;

      const { data, error } = await supabase
        .from("sport_matches")
        .select("id, utc_date")
        .eq("league_code", NBA_LEAGUE_CODE)
        .in("status", ["SCHEDULED", "IN_PLAY"])
        .gte("utc_date", cutoffIso)
        .order("utc_date", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to);

      if (error) {
        return classifySupabaseError(error, []);
      }

      const batch = (data as unknown as Array<{ id: string; utc_date: string }> | null) ?? [];
      for (const row of batch) {
        const key = getVietnamDateKey(row.utc_date);
        if (key) {
          dateSet.add(key);
        }
      }

      if (batch.length < NBA_PAGE_SIZE) {
        break;
      }
    }

    return {
      status: "ok",
      data: [...dateSet].sort(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kết nối Supabase";
    return { status: "error", data: [], errorMessage: message };
  }
}

/**
 * Fetches ALL upcoming/live NBA games falling on a specific Asia/Ho_Chi_Minh
 * calendar date, preserving the 3-hour grace cutoff and deduplicating by id.
 */
export async function getNbaMatchesForVietnamDate(
  rawDateKey: string,
  now?: Date
): Promise<SportQueryResult<NbaMatchWithPrediction[]>> {
  const dateKey = parseDateKey(rawDateKey);
  if (!dateKey) {
    return { status: "ok", data: [] };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { status: "unconfigured", data: [] };
  }

  const { startIso, endIso } = getUtcBoundsForVietnamDate(dateKey);
  let effectiveStartIso = startIso;
  if (now) {
    const cutoffMs = now.getTime() - NBA_UPCOMING_GRACE_MS;
    const startMs = Date.parse(startIso);
    const endMs = Date.parse(endIso);
    if (cutoffMs >= endMs) {
      return { status: "ok", data: [] };
    }
    if (cutoffMs > startMs) {
      effectiveStartIso = new Date(cutoffMs).toISOString();
    }
  }

  const byId = new Map<string, NbaMatchWithPrediction>();

  try {
    for (let page = 0; page < NBA_MAX_PAGES; page += 1) {
      const from = page * NBA_PAGE_SIZE;
      const to = from + NBA_PAGE_SIZE - 1;

      const { data, error } = await supabase
        .from("sport_matches")
        .select("*, league:sport_leagues(*), predictions:sport_predictions(*)")
        .eq("league_code", NBA_LEAGUE_CODE)
        .in("status", ["SCHEDULED", "IN_PLAY"])
        .gte("utc_date", effectiveStartIso)
        .lt("utc_date", endIso)
        .order("utc_date", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to);

      if (error) {
        return classifySupabaseError(error, []);
      }

      const batch = (data as unknown as RawSportMatchWithJoins[] | null) ?? [];
      for (const raw of batch) {
        const mapped = mapRawSportMatch(raw);
        byId.set(mapped.id, mapped);
      }

      if (batch.length < NBA_PAGE_SIZE) {
        break;
      }
    }

    const rows = [...byId.values()].sort((a, b) => {
      const ta = Date.parse(a.utc_date);
      const tb = Date.parse(b.utc_date);
      const va = Number.isFinite(ta) ? ta : 0;
      const vb = Number.isFinite(tb) ? tb : 0;
      if (va !== vb) return va - vb;
      return a.id.localeCompare(b.id);
    });

    return { status: "ok", data: rows };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kết nối Supabase";
    return { status: "error", data: [], errorMessage: message };
  }
}

export async function getNbaMatchDetail(
  matchId: string
): Promise<SportQueryResult<NbaMatchWithPrediction | null>> {
  if (!matchId || !matchId.startsWith("nba:")) {
    return { status: "ok", data: null };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { status: "unconfigured", data: null };
  }

  try {
    const { data, error } = await supabase
      .from("sport_matches")
      .select("*, league:sport_leagues(*), predictions:sport_predictions(*)")
      .eq("id", matchId)
      .eq("league_code", NBA_LEAGUE_CODE)
      .maybeSingle();

    if (error) {
      return classifySupabaseError(error, null);
    }

    if (!data) {
      return { status: "ok", data: null };
    }

    return {
      status: "ok",
      data: mapRawSportMatch(data as unknown as RawSportMatchWithJoins),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kết nối Supabase";
    return { status: "error", data: null, errorMessage: message };
  }
}

export async function getNbaEvaluatedHistory(
  limit = 20
): Promise<SportQueryResult<NbaEvaluatedMatchRow[]>> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { status: "unconfigured", data: [] };
  }

  const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit)));

  try {
    const { data, error } = await supabase
      .from("sport_predictions")
      .select(NBA_EVALUATED_HISTORY_SELECT)
      .eq("is_current", true)
      .eq("match.league_code", NBA_LEAGUE_CODE)
      .not("evaluated_at", "is", null)
      .order("evaluated_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(safeLimit);

    if (error) {
      return classifySupabaseError(error, []);
    }

    const rawRows = (data as unknown as RawNbaEvaluatedRow[] | null) ?? [];
    const rows: NbaEvaluatedMatchRow[] = [];
    for (const raw of rawRows) {
      const match = unwrapSingle(raw.match);
      if (!match) continue;
      const { match: _unusedMatch, ...predictionFields } = raw;
      void _unusedMatch;
      const { league, ...matchFields } = match;
      rows.push({
        prediction: normalizeSportPrediction(predictionFields),
        match: {
          ...matchFields,
          league: unwrapSingle(league),
        },
      });
    }

    return { status: "ok", data: rows };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kết nối Supabase";
    return { status: "error", data: [], errorMessage: message };
  }
}

export async function getNbaAccuracySummary(): Promise<
  SportQueryResult<NbaAccuracySummary>
> {
  const emptySummary = computeNbaAccuracySummary([]);
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { status: "unconfigured", data: emptySummary };
  }

  const metricRows: NbaMetricProjectionRow[] = [];

  try {
    for (let page = 0; page < NBA_ACCURACY_MAX_PAGES; page += 1) {
      const from = page * NBA_ACCURACY_PAGE_SIZE;
      const to = from + NBA_ACCURACY_PAGE_SIZE - 1;

      const { data, error } = await supabase
        .from("sport_predictions")
        .select(
          "hit_winner, brier_winner, evaluation_details, match:sport_matches!inner(league_code)"
        )
        .eq("is_current", true)
        .eq("match.league_code", NBA_LEAGUE_CODE)
        .not("evaluated_at", "is", null)
        .order("id", { ascending: true })
        .range(from, to);

      if (error) {
        return classifySupabaseError(error, emptySummary);
      }

      const batch = (data as unknown as NbaMetricProjectionRow[] | null) ?? [];
      metricRows.push(...batch);

      if (batch.length < NBA_ACCURACY_PAGE_SIZE) {
        break;
      }
    }

    return {
      status: "ok",
      data: computeNbaAccuracySummary(metricRows),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi kết nối Supabase";
    return { status: "error", data: emptySummary, errorMessage: message };
  }
}
