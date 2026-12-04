-- ============================================================================
-- soi-keo-tx-uy-tin (v1) — Supabase Schema Contract & RLS Policies
-- Idempotent: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Leagues (Top 5 European leagues: PL, PD, BL1, SA, FL1)
CREATE TABLE IF NOT EXISTS public.leagues (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    country TEXT NOT NULL,
    emblem_url TEXT
);

-- 2. Matches (upcoming & finished fixtures from football-data.org)
CREATE TABLE IF NOT EXISTS public.matches (
    id BIGINT PRIMARY KEY,
    league_code TEXT NOT NULL REFERENCES public.leagues(code) ON DELETE RESTRICT,
    season INT NOT NULL,
    matchday INT,
    utc_date TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL,
    home_team_id BIGINT,
    home_team_name TEXT NOT NULL,
    home_team_crest TEXT,
    away_team_id BIGINT,
    away_team_name TEXT NOT NULL,
    away_team_crest TEXT,
    home_goals INT,
    away_goals INT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Predictions (pre-match probabilities locked before kickoff + post-match eval)
CREATE TABLE IF NOT EXISTS public.predictions (
    id BIGSERIAL PRIMARY KEY,
    match_id BIGINT NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expected_home_goals DOUBLE PRECISION NOT NULL CHECK (expected_home_goals >= 0),
    expected_away_goals DOUBLE PRECISION NOT NULL CHECK (expected_away_goals >= 0),
    prob_home DOUBLE PRECISION NOT NULL CHECK (prob_home >= 0 AND prob_home <= 1),
    prob_draw DOUBLE PRECISION NOT NULL CHECK (prob_draw >= 0 AND prob_draw <= 1),
    prob_away DOUBLE PRECISION NOT NULL CHECK (prob_away >= 0 AND prob_away <= 1),
    prob_over_15 DOUBLE PRECISION NOT NULL CHECK (prob_over_15 >= 0 AND prob_over_15 <= 1),
    prob_over_25 DOUBLE PRECISION NOT NULL CHECK (prob_over_25 >= 0 AND prob_over_25 <= 1),
    prob_over_35 DOUBLE PRECISION NOT NULL CHECK (prob_over_35 >= 0 AND prob_over_35 <= 1),
    prob_btts_yes DOUBLE PRECISION NOT NULL CHECK (prob_btts_yes >= 0 AND prob_btts_yes <= 1),
    top_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
    actual_outcome TEXT CHECK (actual_outcome IS NULL OR actual_outcome IN ('H', 'D', 'A')),
    brier_1x2 DOUBLE PRECISION CHECK (brier_1x2 IS NULL OR (brier_1x2 >= 0 AND brier_1x2 <= 2)),
    hit_1x2 BOOLEAN,
    hit_over_25 BOOLEAN,
    hit_btts BOOLEAN,
    evaluated_at TIMESTAMPTZ,
    CONSTRAINT predictions_match_model_unique UNIQUE (match_id, model_version)
);

-- Indexes for web queries and pipeline lookups
CREATE INDEX IF NOT EXISTS idx_matches_league_date
    ON public.matches (league_code, utc_date);

CREATE INDEX IF NOT EXISTS idx_matches_status_date
    ON public.matches (status, utc_date);

CREATE INDEX IF NOT EXISTS idx_predictions_current_match
    ON public.predictions (is_current, match_id);

-- Row Level Security: public anon key can ONLY SELECT; writes require service_role/secret key
ALTER TABLE public.leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anon read leagues" ON public.leagues;
CREATE POLICY "Allow anon read leagues"
    ON public.leagues
    FOR SELECT
    TO anon
    USING (true);

DROP POLICY IF EXISTS "Allow anon read matches" ON public.matches;
CREATE POLICY "Allow anon read matches"
    ON public.matches
    FOR SELECT
    TO anon
    USING (true);

DROP POLICY IF EXISTS "Allow anon read predictions" ON public.predictions;
CREATE POLICY "Allow anon read predictions"
    ON public.predictions
    FOR SELECT
    TO anon
    USING (true);
