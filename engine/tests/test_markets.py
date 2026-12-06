from datetime import date
import math

import numpy as np
import pytest

from model.markets import MatchRecord, build_score_matrix, derive_markets


def test_score_matrix_sums_to_one_and_is_non_negative():
    record = MatchRecord(
        home_team="Arsenal",
        away_team="Chelsea",
        home_goals=2,
        away_goals=1,
        match_date=date(2026, 12, 5),
    )
    assert record.home_team == "Arsenal"

    matrix = build_score_matrix(lambda_home=1.6, lambda_away=1.1, rho=-0.05)

    assert matrix.shape == (9, 9)
    assert np.isclose(matrix.sum(), 1.0, atol=1e-9)
    assert float(matrix.min()) >= 0.0


def test_derived_markets_are_mathematically_consistent():
    matrix = build_score_matrix(lambda_home=1.8, lambda_away=1.2, rho=-0.04)
    markets = derive_markets(matrix, top_n=6)

    total_1x2 = markets["prob_home"] + markets["prob_draw"] + markets["prob_away"]
    assert total_1x2 == pytest.approx(1.0, abs=1e-9)

    assert markets["prob_over_15"] >= markets["prob_over_25"] >= markets["prob_over_35"]
    assert 0.0 <= markets["prob_btts_yes"] <= 1.0

    top_scores = markets["top_scores"]
    assert len(top_scores) == 6
    probs = [item["prob"] for item in top_scores]
    assert probs == sorted(probs, reverse=True)
    for item in top_scores:
        assert set(item.keys()) == {"home", "away", "prob"}
        assert isinstance(item["home"], int)
        assert isinstance(item["away"], int)
        assert isinstance(item["prob"], float)


def test_extreme_low_lambda_does_not_produce_nan_or_negative():
    matrix = build_score_matrix(lambda_home=0.01, lambda_away=0.01, rho=-0.1)
    assert not np.isnan(matrix).any()
    assert float(matrix.min()) >= 0.0
    assert np.isclose(matrix.sum(), 1.0, atol=1e-9)

    markets = derive_markets(matrix)
    prob_keys = (
        "prob_home",
        "prob_draw",
        "prob_away",
        "prob_over_15",
        "prob_over_25",
        "prob_over_35",
        "prob_btts_yes",
    )
    for key in prob_keys:
        val = markets[key]
        assert not math.isnan(val)
        assert 0.0 <= val <= 1.0
    for item in markets["top_scores"]:
        assert not math.isnan(item["prob"])
        assert 0.0 <= item["prob"] <= 1.0
