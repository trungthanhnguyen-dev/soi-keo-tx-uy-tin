import pytest

from model.evaluator import evaluate_prediction


def test_evaluate_home_win_over_and_btts():
    pred = {
        "prob_home": 0.6,
        "prob_draw": 0.25,
        "prob_away": 0.15,
        "prob_over_25": 0.6,
        "prob_btts_yes": 0.55,
    }
    result = evaluate_prediction(pred, home_goals=2, away_goals=1)

    assert result["actual_outcome"] == "H"
    assert result["brier_1x2"] == pytest.approx(0.245, abs=1e-9)
    assert result["hit_1x2"] is True
    assert result["hit_over_25"] is True
    assert result["hit_btts"] is True


def test_evaluate_goalless_draw_misses_favorites():
    pred = {
        "prob_home": 0.5,
        "prob_draw": 0.3,
        "prob_away": 0.2,
        "prob_over_25": 0.4,
        "prob_btts_yes": 0.45,
    }
    result = evaluate_prediction(pred, home_goals=0, away_goals=0)

    assert result["actual_outcome"] == "D"
    assert result["brier_1x2"] == pytest.approx(0.78, abs=1e-9)
    assert result["hit_1x2"] is False
    assert result["hit_over_25"] is True
    assert result["hit_btts"] is True
