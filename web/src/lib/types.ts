export type LeagueCode = "PL" | "PD" | "BL1" | "SA" | "FL1";

export const TOP_5_LEAGUE_CODES: readonly LeagueCode[] = [
  "PL",
  "PD",
  "BL1",
  "SA",
  "FL1",
] as const;

export const LEAGUE_SHORT_LABELS: Record<LeagueCode, string> = {
  PL: "NHA",
  PD: "La Liga",
  SA: "Serie A",
  BL1: "Bundesliga",
  FL1: "Ligue 1",
};

export const LEAGUE_DISPLAY_NAMES: Record<LeagueCode, string> = {
  PL: "Ngoại Hạng Anh",
  PD: "La Liga",
  SA: "Serie A",
  BL1: "Bundesliga",
  FL1: "Ligue 1",
};

export const LEAGUE_FILTER_LABELS: Record<LeagueCode, string> = {
  PL: "Anh",
  PD: "Tây Ban Nha",
  SA: "Ý",
  BL1: "Đức",
  FL1: "Pháp",
};

export const LEAGUE_OFFICIAL_NAMES: Record<LeagueCode, string> = {
  PL: "Premier League",
  PD: "La Liga",
  SA: "Serie A",
  BL1: "Bundesliga",
  FL1: "Ligue 1",
};

export interface League {
  code: LeagueCode;
  name: string;
  country: string;
  emblem_url: string | null;
}

export interface TopScore {
  home: number;
  away: number;
  prob: number;
}

export interface Prediction {
  id: number;
  match_id: number;
  model_version: string;
  is_current: boolean;
  is_locked: boolean;
  calculated_at: string;
  expected_home_goals: number;
  expected_away_goals: number;
  prob_home: number;
  prob_draw: number;
  prob_away: number;
  prob_over_15: number;
  prob_over_25: number;
  prob_over_35: number;
  prob_btts_yes: number;
  top_scores: TopScore[];
  actual_outcome: "H" | "D" | "A" | null;
  brier_1x2: number | null;
  hit_1x2: boolean | null;
  hit_over_25: boolean | null;
  hit_btts: boolean | null;
  evaluated_at: string | null;
}

export interface MatchRow {
  id: number;
  league_code: LeagueCode;
  season: number;
  matchday: number | null;
  utc_date: string;
  status: string;
  home_team_id: number | null;
  home_team_name: string;
  home_team_crest: string | null;
  away_team_id: number | null;
  away_team_name: string;
  away_team_crest: string | null;
  home_goals: number | null;
  away_goals: number | null;
  updated_at: string;
}

export interface MatchWithPrediction extends MatchRow {
  league: League | null;
  prediction: Prediction | null;
}

export interface EvaluatedMatchRow {
  prediction: Prediction;
  match: MatchRow & { league: League | null };
}

export interface AccuracySummary {
  total: number;
  hit1x2Rate: number | null;
  hitOver25Rate: number | null;
  hitBttsRate: number | null;
  avgBrier1x2: number | null;
}
