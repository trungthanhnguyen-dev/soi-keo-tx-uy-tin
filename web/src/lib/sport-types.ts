export type SportCategory = "sports" | "esports";

export type SportStatus =
  | "SCHEDULED"
  | "IN_PLAY"
  | "FINISHED"
  | "POSTPONED"
  | "CANCELED";

export type SportQueryStatus =
  | "ok"
  | "unconfigured"
  | "schema_missing"
  | "error";

export interface SportQueryResult<T> {
  status: SportQueryStatus;
  data: T;
  errorMessage?: string;
}

export interface SportLeague {
  code: string;
  category: SportCategory;
  sport: string;
  name: string;
  short_name: string;
  region: string | null;
  emblem_url: string | null;
  display_order: number;
  is_active: boolean;
}

export interface NbaMoneylineMarket {
  prob_home: number;
  prob_away: number;
}

export interface NbaSpreadLine {
  home_line: number;
  prob_home_cover: number;
  prob_away_cover: number;
}

export interface NbaSpreadMarket {
  fair_home_line: number;
  anchor_home_line: number;
  lines: NbaSpreadLine[];
}

export interface NbaTotalLine {
  line: number;
  prob_over: number;
  prob_under: number;
}

export interface NbaTotalMarket {
  fair_line: number;
  anchor_line: number;
  lines: NbaTotalLine[];
}

export interface NbaContext {
  home_rest_days: number | null;
  away_rest_days: number | null;
  home_b2b: boolean;
  away_b2b: boolean;
  neutral_site: boolean;
}

export interface NbaMarkets {
  expected_pace: number | null;
  expected_margin: number | null;
  expected_total: number | null;
  sigma_margin: number | null;
  sigma_total: number | null;
  context: NbaContext | null;
  moneyline: NbaMoneylineMarket | null;
  spread: NbaSpreadMarket | null;
  total: NbaTotalMarket | null;
}

export interface NbaEvaluationDetails {
  actual_margin: number | null;
  actual_total: number | null;
  margin_error: number | null;
  total_error: number | null;
  margin_zscore?: number;
  total_zscore?: number;
  hit_anchor_spread?: boolean;
  hit_anchor_total?: boolean;
}

export interface SportPrediction<
  TMarkets = NbaMarkets | null,
  TEval = NbaEvaluationDetails | null
> {
  id: number;
  match_id: string;
  model_version: string;
  is_current: boolean;
  is_locked: boolean;
  calculated_at: string;
  prob_home: number;
  prob_draw: number | null;
  prob_away: number;
  expected_home_score: number | null;
  expected_away_score: number | null;
  markets: TMarkets;
  actual_outcome: "H" | "D" | "A" | null;
  brier_winner: number | null;
  hit_winner: boolean | null;
  evaluation_details: TEval;
  evaluated_at: string | null;
}

export interface SportMatchRow {
  id: string;
  league_code: string;
  category: SportCategory;
  sport: string;
  season: number;
  stage: string | null;
  utc_date: string;
  status: SportStatus;
  neutral_site: boolean;
  home_team_id: string | null;
  home_team_name: string;
  home_team_short: string | null;
  home_team_crest: string | null;
  away_team_id: string | null;
  away_team_name: string;
  away_team_short: string | null;
  away_team_crest: string | null;
  home_score: number | null;
  away_score: number | null;
  periods: number | null;
  metadata: Record<string, unknown>;
  updated_at: string;
}

export interface NbaMatchWithPrediction extends SportMatchRow {
  league: SportLeague | null;
  prediction: SportPrediction<NbaMarkets | null, NbaEvaluationDetails | null> | null;
}

export interface NbaEvaluatedMatchRow {
  prediction: SportPrediction<NbaMarkets | null, NbaEvaluationDetails | null>;
  match: SportMatchRow & { league: SportLeague | null };
}

export interface NbaAccuracySummary {
  total: number;
  hitWinnerRate: number | null;
  avgBrierWinner: number | null;
  avgMarginError: number | null;
  avgTotalError: number | null;
}
