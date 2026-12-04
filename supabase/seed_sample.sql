-- ============================================================================
-- soi-keo-tx-uy-tin (v1) — Sample Seed Data for Parallel Web Development
-- Idempotent (ON CONFLICT DO NOTHING).
-- Expected counts after running:
--   leagues:     5 rows (PL, PD, BL1, SA, FL1)
--   matches:     6 rows (4 SCHEDULED future, 2 FINISHED past)
--   predictions: 5 rows (3 upcoming with predictions, 1 upcoming pending, 2 evaluated)
-- ============================================================================

-- 1. Seed 5 European leagues
INSERT INTO public.leagues (code, name, country, emblem_url)
VALUES
    ('PL',  'Premier League', 'England', 'https://crests.football-data.org/PL.png'),
    ('PD',  'La Liga',        'Spain',   'https://crests.football-data.org/PD.png'),
    ('BL1', 'Bundesliga',     'Germany', 'https://crests.football-data.org/BL1.png'),
    ('SA',  'Serie A',        'Italy',   'https://crests.football-data.org/SA.png'),
    ('FL1', 'Ligue 1',        'France',  'https://crests.football-data.org/FL1.png')
ON CONFLICT (code) DO NOTHING;

-- 2. Seed 6 sample matches (4 SCHEDULED future + 2 FINISHED past)
INSERT INTO public.matches (
    id, league_code, season, matchday, utc_date, status,
    home_team_id, home_team_name, home_team_crest,
    away_team_id, away_team_name, away_team_crest,
    home_goals, away_goals, updated_at
)
VALUES
    -- Upcoming #1 (has prediction)
    (
        900001, 'PL', 2026, 15,
        (date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') + INTERVAL '1 day 12 hours 30 minutes',
        'SCHEDULED',
        57, 'Arsenal FC', 'https://crests.football-data.org/57.png',
        61, 'Chelsea FC', 'https://crests.football-data.org/61.png',
        NULL, NULL, NOW()
    ),
    -- Upcoming #2 (has prediction)
    (
        900002, 'PD', 2026, 15,
        (date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') + INTERVAL '1 day 20 hours',
        'SCHEDULED',
        86, 'Real Madrid CF', 'https://crests.football-data.org/86.png',
        81, 'FC Barcelona',   'https://crests.football-data.org/81.png',
        NULL, NULL, NOW()
    ),
    -- Upcoming #3 (has prediction)
    (
        900003, 'SA', 2026, 15,
        (date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') + INTERVAL '2 days 14 hours',
        'SCHEDULED',
        108, 'FC Internazionale Milano', 'https://crests.football-data.org/108.png',
        98,  'AC Milan',                 'https://crests.football-data.org/98.png',
        NULL, NULL, NOW()
    ),
    -- Upcoming #4 (INTENTIONALLY has NO prediction to test pending UI state)
    (
        900004, 'BL1', 2026, 13,
        (date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') + INTERVAL '2 days 17 hours 30 minutes',
        'SCHEDULED',
        5, 'FC Bayern München', 'https://crests.football-data.org/5.png',
        4, 'Borussia Dortmund', 'https://crests.football-data.org/4.png',
        NULL, NULL, NOW()
    ),
    -- Finished #1 (evaluated: Home win 2-1)
    (
        900005, 'PL', 2026, 14,
        (date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') - INTERVAL '2 days' + INTERVAL '15 hours',
        'FINISHED',
        64, 'Liverpool FC',   'https://crests.football-data.org/64.png',
        58, 'Aston Villa FC', 'https://crests.football-data.org/58.png',
        2, 1, NOW()
    ),
    -- Finished #2 (evaluated: Draw 1-1)
    (
        900006, 'FL1', 2026, 14,
        (date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') - INTERVAL '3 days' + INTERVAL '19 hours 45 minutes',
        'FINISHED',
        524, 'Paris Saint-Germain FC', 'https://crests.football-data.org/524.png',
        516, 'Olympique de Marseille', 'https://crests.football-data.org/516.png',
        1, 1, NOW()
    )
ON CONFLICT (id) DO NOTHING;

-- 3. Seed 5 predictions (3 upcoming + 2 evaluated finished; match 900004 intentionally omitted)
INSERT INTO public.predictions (
    match_id, model_version, is_current, is_locked, calculated_at,
    expected_home_goals, expected_away_goals,
    prob_home, prob_draw, prob_away,
    prob_over_15, prob_over_25, prob_over_35, prob_btts_yes,
    top_scores,
    actual_outcome, brier_1x2, hit_1x2, hit_over_25, hit_btts, evaluated_at
)
VALUES
    -- Match 900001: Arsenal vs Chelsea (upcoming)
    (
        900001, 'dixon_coles_v1', TRUE, FALSE, NOW() - INTERVAL '1 hour',
        1.82, 1.14,
        0.520, 0.260, 0.220,
        0.790, 0.580, 0.340, 0.550,
        '[
            {"home": 1, "away": 1, "prob": 0.121},
            {"home": 2, "away": 1, "prob": 0.114},
            {"home": 1, "away": 0, "prob": 0.102},
            {"home": 2, "away": 0, "prob": 0.098},
            {"home": 2, "away": 2, "prob": 0.067},
            {"home": 0, "away": 1, "prob": 0.061}
        ]'::jsonb,
        NULL, NULL, NULL, NULL, NULL, NULL
    ),
    -- Match 900002: Real Madrid vs Barcelona (upcoming)
    (
        900002, 'dixon_coles_v1', TRUE, FALSE, NOW() - INTERVAL '1 hour',
        1.75, 1.48,
        0.440, 0.250, 0.310,
        0.830, 0.640, 0.410, 0.630,
        '[
            {"home": 1, "away": 1, "prob": 0.112},
            {"home": 2, "away": 1, "prob": 0.105},
            {"home": 1, "away": 2, "prob": 0.089},
            {"home": 2, "away": 2, "prob": 0.081},
            {"home": 2, "away": 0, "prob": 0.072},
            {"home": 1, "away": 0, "prob": 0.068}
        ]'::jsonb,
        NULL, NULL, NULL, NULL, NULL, NULL
    ),
    -- Match 900003: Inter vs AC Milan (upcoming)
    (
        900003, 'dixon_coles_v1', TRUE, FALSE, NOW() - INTERVAL '1 hour',
        1.55, 1.02,
        0.490, 0.280, 0.230,
        0.730, 0.490, 0.260, 0.490,
        '[
            {"home": 1, "away": 0, "prob": 0.128},
            {"home": 1, "away": 1, "prob": 0.124},
            {"home": 2, "away": 0, "prob": 0.101},
            {"home": 2, "away": 1, "prob": 0.098},
            {"home": 0, "away": 0, "prob": 0.079},
            {"home": 0, "away": 1, "prob": 0.074}
        ]'::jsonb,
        NULL, NULL, NULL, NULL, NULL, NULL
    ),
    -- Match 900005: Liverpool 2-1 Aston Villa (finished & evaluated)
    -- brier_1x2 = (0.60 - 1)^2 + (0.25 - 0)^2 + (0.15 - 0)^2 = 0.245
    (
        900005, 'dixon_coles_v1', TRUE, TRUE, NOW() - INTERVAL '2 days 3 hours',
        2.05, 1.05,
        0.600, 0.250, 0.150,
        0.810, 0.580, 0.350, 0.550,
        '[
            {"home": 2, "away": 1, "prob": 0.119},
            {"home": 2, "away": 0, "prob": 0.116},
            {"home": 1, "away": 0, "prob": 0.104},
            {"home": 1, "away": 1, "prob": 0.099},
            {"home": 3, "away": 1, "prob": 0.082},
            {"home": 3, "away": 0, "prob": 0.078}
        ]'::jsonb,
        'H', 0.245, TRUE, TRUE, TRUE, NOW() - INTERVAL '1 day 20 hours'
    ),
    -- Match 900006: PSG 1-1 Marseille (finished & evaluated)
    -- brier_1x2 = (0.50 - 0)^2 + (0.28 - 1)^2 + (0.22 - 0)^2 = 0.8168
    (
        900006, 'dixon_coles_v1', TRUE, TRUE, NOW() - INTERVAL '3 days 3 hours',
        1.52, 0.98,
        0.500, 0.280, 0.220,
        0.710, 0.460, 0.240, 0.540,
        '[
            {"home": 1, "away": 0, "prob": 0.131},
            {"home": 1, "away": 1, "prob": 0.123},
            {"home": 2, "away": 0, "prob": 0.102},
            {"home": 2, "away": 1, "prob": 0.094},
            {"home": 0, "away": 0, "prob": 0.081},
            {"home": 0, "away": 1, "prob": 0.070}
        ]'::jsonb,
        'D', 0.8168, FALSE, TRUE, TRUE, NOW() - INTERVAL '2 days 20 hours'
    )
ON CONFLICT (match_id, model_version) DO NOTHING;
