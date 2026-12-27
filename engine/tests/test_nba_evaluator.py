from __future__ import annotations

import pytest

from nba.evaluator import evaluate_nba_prediction


def test_evaluate_nba_home_win_computes_brier_mae_and_anchor_hits():
    pred = {
        "prob_home": 0.70,
        "prob_away": 0.30,
        "expected_home_score": 117.4,
        "expected_away_score": 111.2,
        "markets": {
            "expected_margin": 6.2,
            "expected_total": 228.6,
            "sigma_margin": 12.6,
            "sigma_total": 18.8,
            "spread": {
                "fair_home_line": -6.2,
                "anchor_home_line": -6.5,
                "lines": [
                    {"home_line": -8.5, "prob_home_cover": 0.4276, "prob_away_cover": 0.5724},
                    {"home_line": -6.5, "prob_home_cover": 0.4905, "prob_away_cover": 0.5095},
                    {"home_line": -4.5, "prob_home_cover": 0.5537, "prob_away_cover": 0.4463},
                ],
            },
            "total": {
                "fair_line": 228.6,
                "anchor_line": 228.5,
                "lines": [
                    {"line": 225.5, "prob_over": 0.5655, "prob_under": 0.4345},
                    {"line": 228.5, "prob_over": 0.5021, "prob_under": 0.4979},
                    {"line": 231.5, "prob_over": 0.4387, "prob_under": 0.5613},
                ],
            },
        },
    }

    result = evaluate_nba_prediction(pred, home_score=118, away_score=110)

    assert result["actual_outcome"] == "H"
    assert result["brier_winner"] == pytest.approx(0.18, abs=1e-9)
    assert result["hit_winner"] is True

    details = result["evaluation_details"]
    assert details["actual_margin"] == 8
    assert details["actual_total"] == 228
    assert details["margin_error"] == pytest.approx(1.8, abs=1e-6)
    assert details["total_error"] == pytest.approx(0.6, abs=1e-6)
    assert details["margin_zscore"] == pytest.approx((8 - 6.2) / 12.6, abs=1e-3)
    assert details["total_zscore"] == pytest.approx((228 - 228.6) / 18.8, abs=1e-3)
    # Model picked Away +6.5 (50.95%), but Home won by 8 (> 6.5) -> anchor spread miss
    assert details["hit_anchor_spread"] is False
    # Model picked Over 228.5 (50.21%), but actual total was 228 -> anchor total miss
    assert details["hit_anchor_total"] is False


def test_evaluate_nba_away_win_with_positive_home_spread():
    pred = {
        "prob_home": 0.35,
        "prob_away": 0.65,
        "expected_home_score": 105.0,
        "expected_away_score": 109.2,
        "markets": {
            "expected_margin": -4.2,
            "expected_total": 214.2,
            "sigma_margin": 13.0,
            "sigma_total": 19.0,
            "spread": {
                "fair_home_line": 4.2,
                "anchor_home_line": 4.5,
                "lines": [
                    {"home_line": 4.5, "prob_home_cover": 0.52, "prob_away_cover": 0.48},
                ],
            },
            "total": {
                "fair_line": 214.2,
                "anchor_line": 215.5,
                "lines": [
                    {"line": 215.5, "prob_over": 0.42, "prob_under": 0.58},
                ],
            },
        },
    }

    result = evaluate_nba_prediction(pred, home_score=102, away_score=105)

    assert result["actual_outcome"] == "A"
    assert result["brier_winner"] == pytest.approx(2.0 * (0.35**2), abs=1e-9)
    assert result["hit_winner"] is True

    details = result["evaluation_details"]
    assert details["actual_margin"] == -3
    assert details["actual_total"] == 207
    assert details["margin_error"] == pytest.approx(1.2, abs=1e-6)
    assert details["total_error"] == pytest.approx(7.2, abs=1e-6)
    # Home +4.5 covers when losing by 3 (-3 + 4.5 = +1.5 > 0) and model leaned Home +4.5 (52%)
    assert details["hit_anchor_spread"] is True
    # Model leaned Under 215.5 (58%) and actual total was 207 (< 215.5)
    assert details["hit_anchor_total"] is True


def test_evaluate_nba_rejects_equal_scores():
    pred = {"prob_home": 0.55, "prob_away": 0.45, "markets": {}}
    with pytest.raises(ValueError, match="tie|equal|draw"):
        evaluate_nba_prediction(pred, home_score=100, away_score=100)
