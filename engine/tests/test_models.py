from datetime import date, timedelta

import pytest

from model.dixon_coles import DixonColesModel
from model.markets import MatchRecord
from model.poisson import PoissonModel


def _build_synthetic_matches() -> list[MatchRecord]:
    """Build 50 deterministic matches among StrongFC, MidA, MidB, and WeakFC."""
    # Round-robin score templates reflecting clear team hierarchy + home advantage
    templates = [
        ("StrongFC", "WeakFC", 3, 0),
        ("StrongFC", "MidA", 2, 0),
        ("StrongFC", "MidB", 2, 1),
        ("MidA", "WeakFC", 2, 1),
        ("MidA", "MidB", 1, 1),
        ("MidA", "StrongFC", 1, 2),
        ("MidB", "WeakFC", 2, 0),
        ("MidB", "MidA", 1, 0),
        ("MidB", "StrongFC", 0, 2),
        ("WeakFC", "StrongFC", 0, 3),
        ("WeakFC", "MidA", 1, 2),
        ("WeakFC", "MidB", 0, 1),
        ("StrongFC", "WeakFC", 4, 1),
        ("MidA", "MidB", 2, 1),
        ("StrongFC", "MidA", 3, 1),
        ("WeakFC", "MidB", 1, 1),
        ("MidB", "StrongFC", 1, 2),
        ("MidA", "WeakFC", 3, 0),
        ("StrongFC", "MidB", 2, 0),
        ("WeakFC", "StrongFC", 0, 2),
        ("MidB", "MidA", 0, 0),
        ("MidA", "StrongFC", 0, 1),
        ("MidB", "WeakFC", 1, 0),
        ("WeakFC", "MidA", 0, 2),
        ("StrongFC", "WeakFC", 2, 0),
    ]
    start = date(2026, 8, 15)
    matches: list[MatchRecord] = []
    # 2 full cycles = 50 matches spread over ~100 days
    for cycle in range(2):
        for idx, (home, away, hg, ag) in enumerate(templates):
            day_offset = cycle * 50 + idx * 2
            matches.append(
                MatchRecord(
                    home_team=home,
                    away_team=away,
                    home_goals=hg,
                    away_goals=ag,
                    match_date=start + timedelta(days=day_offset),
                )
            )
    assert len(matches) == 50
    return matches


def test_poisson_ranks_strong_team_higher_than_weak_team():
    matches = _build_synthetic_matches()
    model = PoissonModel().fit(matches)

    lambda_home, lambda_away = model.predict_lambdas("StrongFC", "WeakFC")

    assert lambda_home > lambda_away
    assert lambda_home > 1.5
    assert lambda_away > 0.0


def test_dixon_coles_produces_consistent_prediction_and_favors_strong_home():
    matches = _build_synthetic_matches()
    model = DixonColesModel().fit(matches, reference_date=date(2026, 12, 1))

    assert model.model_version == "dixon_coles_v1"
    assert -0.25 <= model.rho <= 0.25

    pred = model.predict_match("StrongFC", "WeakFC")

    assert pred["prob_home"] > 0.6
    total_1x2 = pred["prob_home"] + pred["prob_draw"] + pred["prob_away"]
    assert total_1x2 == pytest.approx(1.0, abs=1e-9)
    assert pred["prob_over_15"] >= pred["prob_over_25"] >= pred["prob_over_35"]
    assert len(pred["top_scores"]) == 6


def test_unseen_promoted_team_falls_back_to_league_average():
    matches = _build_synthetic_matches()

    poisson_model = PoissonModel().fit(matches)
    p_lh, p_la = poisson_model.predict_lambdas("NewPromotedFC", "MidA")
    assert 0.1 < p_lh < 4.0
    assert 0.1 < p_la < 4.0

    dc_model = DixonColesModel().fit(matches, reference_date=date(2026, 12, 1))
    pred = dc_model.predict_match("NewPromotedFC", "MidA")

    assert 0.1 < pred["expected_home_goals"] < 4.0
    assert 0.1 < pred["expected_away_goals"] < 4.0
    total_1x2 = pred["prob_home"] + pred["prob_draw"] + pred["prob_away"]
    assert total_1x2 == pytest.approx(1.0, abs=1e-9)
