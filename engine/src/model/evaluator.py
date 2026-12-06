"""Post-match evaluation metrics (Brier score and directional hit flags)."""

from __future__ import annotations


def evaluate_prediction(pred: dict, home_goals: int, away_goals: int) -> dict:
    """Evaluate a pre-match prediction against the final full-time score."""
    if home_goals > away_goals:
        actual_outcome = "H"
    elif home_goals == away_goals:
        actual_outcome = "D"
    else:
        actual_outcome = "A"

    p_h = float(pred["prob_home"])
    p_d = float(pred["prob_draw"])
    p_a = float(pred["prob_away"])

    y_h = 1.0 if actual_outcome == "H" else 0.0
    y_d = 1.0 if actual_outcome == "D" else 0.0
    y_a = 1.0 if actual_outcome == "A" else 0.0

    brier_1x2 = float((p_h - y_h) ** 2 + (p_d - y_d) ** 2 + (p_a - y_a) ** 2)

    predicted_1x2 = max(
        [("H", p_h), ("D", p_d), ("A", p_a)],
        key=lambda item: item[1],
    )[0]
    hit_1x2 = predicted_1x2 == actual_outcome

    actual_over_25 = (home_goals + away_goals) >= 3
    hit_over_25 = (float(pred["prob_over_25"]) >= 0.5) == actual_over_25

    actual_btts = (home_goals >= 1) and (away_goals >= 1)
    hit_btts = (float(pred["prob_btts_yes"]) >= 0.5) == actual_btts

    return {
        "actual_outcome": actual_outcome,
        "brier_1x2": brier_1x2,
        "hit_1x2": hit_1x2,
        "hit_over_25": hit_over_25,
        "hit_btts": hit_btts,
    }
