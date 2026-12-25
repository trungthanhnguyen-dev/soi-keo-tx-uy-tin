from datetime import date, timedelta
import math

import numpy as np
import pytest
from scipy.optimize import check_grad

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

    assert model.model_version == "dixon_coles_v2"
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


def test_dixon_coles_v2_uses_xg_and_shots_blend_smoothly():
    start = date(2026, 9, 1)
    matches: list[MatchRecord] = []
    # Every head-to-head finishes 1-1 on actual goals, but TeamDominant massively outperforms on xG
    for i in range(12):
        matches.append(
            MatchRecord(
                home_team="TeamDominant",
                away_team="TeamLucky",
                home_goals=1,
                away_goals=1,
                match_date=start + timedelta(days=i * 6),
                home_xg=2.6,
                away_xg=0.4,
            )
        )
        matches.append(
            MatchRecord(
                home_team="TeamLucky",
                away_team="TeamDominant",
                home_goals=1,
                away_goals=1,
                match_date=start + timedelta(days=i * 6 + 3),
                home_xg=0.4,
                away_xg=2.6,
            )
        )

    goals_only = DixonColesModel(l2_reg=1.5, xg_blend=0.0).fit(matches, reference_date=date(2026, 12, 1))
    blended = DixonColesModel(l2_reg=1.5, xg_blend=0.5).fit(matches, reference_date=date(2026, 12, 1))

    pred_goals = goals_only.predict_match("TeamDominant", "TeamLucky")
    pred_blended = blended.predict_match("TeamDominant", "TeamLucky")

    assert pred_blended["expected_home_goals"] > pred_blended["expected_away_goals"] + 0.5
    assert pred_blended["prob_home"] > pred_goals["prob_home"] + 0.15


def test_dixon_coles_v2_analytic_gradient_matches_finite_difference():
    base = _build_synthetic_matches()
    # Mix xG, shot-proxy-only, and goal-only records so check_grad covers all v2 branches
    matches: list[MatchRecord] = []
    for idx, m in enumerate(base):
        if idx % 3 == 0:
            matches.append(
                MatchRecord(
                    m.home_team, m.away_team, m.home_goals, m.away_goals, m.match_date,
                    home_xg=m.home_goals + 0.3, away_xg=m.away_goals + 0.2,
                )
            )
        elif idx % 3 == 1:
            matches.append(
                MatchRecord(
                    m.home_team, m.away_team, m.home_goals, m.away_goals, m.match_date,
                    home_shots=float(8 + m.home_goals * 4), away_shots=float(6 + m.away_goals * 4),
                    home_sot=float(2 + m.home_goals * 2), away_sot=float(2 + m.away_goals * 2),
                )
            )
        else:
            matches.append(m)

    model = DixonColesModel(l2_reg=1.5, xg_blend=0.5)
    x0, _bounds, nll_and_grad, _teams = model._build_objective(
        matches,
        reference_date=date(2026, 12, 1),
        half_life_days=300.0,
    )

    test_point = x0.copy()
    test_point[0] = 0.25
    test_point[1] = -0.15
    test_point[-1] = -0.04

    grad_err = check_grad(
        lambda x: nll_and_grad(x)[0],
        lambda x: nll_and_grad(x)[1],
        test_point,
    )
    assert grad_err < 1e-4


def test_dixon_coles_v2_calibrates_and_blends_shot_proxy_when_xg_missing():
    start = date(2026, 9, 1)
    matches: list[MatchRecord] = []
    # Actual goals are 1-1 every game, xG is None, but ShotKing dominates shots/SOT
    for i in range(12):
        matches.append(
            MatchRecord(
                "ShotKing", "LowShots", 1, 1, start + timedelta(days=i * 6),
                home_shots=20.0, away_shots=3.0, home_sot=9.0, away_sot=1.0,
            )
        )
        matches.append(
            MatchRecord(
                "LowShots", "ShotKing", 1, 1, start + timedelta(days=i * 6 + 3),
                home_shots=3.0, away_shots=20.0, home_sot=1.0, away_sot=9.0,
            )
        )

    goals_only = DixonColesModel(l2_reg=1.5, xg_blend=0.0).fit(matches, reference_date=date(2026, 12, 1))
    blended = DixonColesModel(l2_reg=1.5, xg_blend=0.5).fit(matches, reference_date=date(2026, 12, 1))

    hg_eff, ag_eff = blended._effective_goals(matches)
    # Calibrated shot proxy must preserve average goals across the league
    assert float(np.mean(hg_eff)) == pytest.approx(1.0, abs=1e-6)
    assert float(np.mean(ag_eff)) == pytest.approx(1.0, abs=1e-6)
    # ShotKing's effective goals must exceed LowShots's effective goals
    assert hg_eff[0] > ag_eff[0] + 0.5

    pred_goals = goals_only.predict_match("ShotKing", "LowShots")
    pred_blended = blended.predict_match("ShotKing", "LowShots")
    assert pred_blended["expected_home_goals"] > pred_blended["expected_away_goals"] + 0.3
    assert pred_blended["prob_home"] > pred_goals["prob_home"] + 0.10


def test_dixon_coles_v2_degrades_gracefully_with_zero_shots_or_missing_xg():
    start = date(2026, 10, 1)
    matches = [
        MatchRecord("Alpha", "Beta", 1, 0, start + timedelta(days=i * 3), home_shots=0.0, away_shots=0.0, home_sot=0.0, away_sot=0.0)
        for i in range(6)
    ] + [
        MatchRecord("Beta", "Alpha", 0, 1, start + timedelta(days=i * 3 + 1))
        for i in range(6)
    ]

    model = DixonColesModel().fit(matches, reference_date=date(2026, 12, 1))
    pred = model.predict_match("Alpha", "Beta")

    assert not math.isnan(pred["expected_home_goals"])
    assert not math.isnan(pred["expected_away_goals"])
    assert pred["prob_home"] + pred["prob_draw"] + pred["prob_away"] == pytest.approx(1.0, abs=1e-9)
