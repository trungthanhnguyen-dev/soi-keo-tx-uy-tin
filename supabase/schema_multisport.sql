-- ============================================================================
-- soi-keo-tx-uy-tin (v2 Multi-Sport) — Additive Supabase Schema & RLS Policies
-- Completely isolated from v1 football tables (leagues, matches, predictions).
-- Idempotent: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Multi-sport leagues catalog (3-level taxonomy: category -> sport -> code)
CREATE TABLE IF NOT EXISTS public.sport_leagues (
    code TEXT PRIMARY KEY,
    category TEXT NOT NULL CHECK (category IN ('sports', 'esports')),
    sport TEXT NOT NULL,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    region TEXT,
    emblem_url TEXT,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 2. Multi-sport fixtures & results (prefixed TEXT id prevents cross-sport collisions)
CREATE TABLE IF NOT EXISTS public.sport_matches (
    id TEXT PRIMARY KEY,
    league_code TEXT NOT NULL REFERENCES public.sport_leagues(code) ON DELETE RESTRICT,
    category TEXT NOT NULL CHECK (category IN ('sports', 'esports')),
    sport TEXT NOT NULL,
    season INT NOT NULL,
    stage TEXT,
    utc_date TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('SCHEDULED', 'IN_PLAY', 'FINISHED', 'POSTPONED', 'CANCELED')),
    neutral_site BOOLEAN NOT NULL DEFAULT FALSE,
    home_team_id TEXT,
    home_team_name TEXT NOT NULL,
    home_team_short TEXT,
    home_team_crest TEXT,
    away_team_id TEXT,
    away_team_name TEXT NOT NULL,
    away_team_short TEXT,
    away_team_crest TEXT,
    home_score INT,
    away_score INT,
    periods INT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Multi-sport pre-match predictions (locked before start) & post-match evaluations
CREATE TABLE IF NOT EXISTS public.sport_predictions (
    id BIGSERIAL PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES public.sport_matches(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prob_home DOUBLE PRECISION NOT NULL CHECK (prob_home >= 0 AND prob_home <= 1),
    prob_draw DOUBLE PRECISION CHECK (prob_draw IS NULL OR (prob_draw >= 0 AND prob_draw <= 1)),
    prob_away DOUBLE PRECISION NOT NULL CHECK (prob_away >= 0 AND prob_away <= 1),
    expected_home_score DOUBLE PRECISION CHECK (expected_home_score IS NULL OR expected_home_score >= 0),
    expected_away_score DOUBLE PRECISION CHECK (expected_away_score IS NULL OR expected_away_score >= 0),
    markets JSONB NOT NULL DEFAULT '{}'::jsonb,
    actual_outcome TEXT CHECK (actual_outcome IS NULL OR actual_outcome IN ('H', 'D', 'A')),
    brier_winner DOUBLE PRECISION CHECK (brier_winner IS NULL OR (brier_winner >= 0 AND brier_winner <= 2)),
    hit_winner BOOLEAN,
    evaluation_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    evaluated_at TIMESTAMPTZ,
    CONSTRAINT sport_predictions_match_model_unique UNIQUE (match_id, model_version),
    CONSTRAINT sport_predictions_probs_sum_one CHECK (
        ABS(prob_home + COALESCE(prob_draw, 0) + prob_away - 1.0) <= 1e-4
    )
);

-- Indexes for web navigation, schedule loading, and accuracy pages
CREATE INDEX IF NOT EXISTS idx_sport_matches_nav
    ON public.sport_matches (category, sport, league_code, utc_date);

CREATE INDEX IF NOT EXISTS idx_sport_matches_status_date
    ON public.sport_matches (status, utc_date);

CREATE INDEX IF NOT EXISTS idx_sport_predictions_current_match
    ON public.sport_predictions (is_current, match_id);

CREATE INDEX IF NOT EXISTS idx_sport_predictions_evaluated
    ON public.sport_predictions (evaluated_at DESC)
    WHERE is_current = TRUE AND evaluated_at IS NOT NULL;

-- Row Level Security: public anon / publishable key can ONLY SELECT
ALTER TABLE public.sport_leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sport_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sport_predictions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anon read sport_leagues" ON public.sport_leagues;
CREATE POLICY "Allow anon read sport_leagues"
    ON public.sport_leagues
    FOR SELECT
    TO anon
    USING (true);

DROP POLICY IF EXISTS "Allow anon read sport_matches" ON public.sport_matches;
CREATE POLICY "Allow anon read sport_matches"
    ON public.sport_matches
    FOR SELECT
    TO anon
    USING (true);

DROP POLICY IF EXISTS "Allow anon read sport_predictions" ON public.sport_predictions;
CREATE POLICY "Allow anon read sport_predictions"
    ON public.sport_predictions
    FOR SELECT
    TO anon
    USING (true);
