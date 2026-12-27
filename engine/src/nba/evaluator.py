"""Post-match evaluation metrics for NBA Moneyline, Point Spread, and Totals."""

from __future__ import annotations

import math
from typing import Any


def _to_finite_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        parsed = float(val)
    except (TypeError, ValueError):
        return None
    return parsed if math.isfinite(parsed) else None


def evaluate_nba_prediction(
    pred: dict[str, Any],
    home_score: int,
    away_score: int,
) -> dict[str, Any]:
    """Evaluate a pre-match NBA prediction against the final score (including OT)."""
    hs = int(home_score)
    as_ = int(away_score)
    if hs < 0 or as_ < 0:
        raise ValueError(f"Scores must be non-negative, got {hs}-{as_}.")
    if hs == as_:
        raise ValueError(
            f"NBA games cannot end in a tie; refusing to evaluate equal scores ({hs}-{as_})."
        )

    actual_outcome = "H" if hs > as_ else "A"
    p_h = float(pred["prob_home"])
    p_a = float(pred["prob_away"])
    y_h = 1.0 if actual_outcome == "H" else 0.0
    y_a = 1.0 if actual_outcome == "A" else 0.0

    brier_winner = float((p_h - y_h) ** 2 + (p_a - y_a) ** 2)
    hit_winner = (p_h >= 0.5) == (actual_outcome == "H")

    actual_margin = hs - as_
    actual_total = hs + as_

    markets = pred.get("markets") if isinstance(pred.get("markets"), dict) else {}
    exp_h = _to_finite_float(pred.get("expected_home_score"))
    exp_a = _to_finite_float(pred.get("expected_away_score"))

    exp_margin = _to_finite_float(markets.get("expected_margin"))
    if exp_margin is None and exp_h is not None and exp_a is not None:
        exp_margin = exp_h - exp_a

    exp_total = _to_finite_float(markets.get("expected_total"))
    if exp_total is None and exp_h is not None and exp_a is not None:
        exp_total = exp_h + exp_a

    sigma_margin = _to_finite_float(markets.get("sigma_margin"))
    sigma_total = _to_finite_float(markets.get("sigma_total"))

    details: dict[str, Any] = {
        "actual_margin": actual_margin,
        "actual_total": actual_total,
    }

    if exp_margin is not None:
        details["margin_error"] = round(abs(actual_margin - exp_margin), 4)
        if sigma_margin is not None and sigma_margin > 0:
            details["margin_zscore"] = round((actual_margin - exp_margin) / sigma_margin, 4)

    if exp_total is not None:
        details["total_error"] = round(abs(actual_total - exp_total), 4)
        if sigma_total is not None and sigma_total > 0:
            details["total_zscore"] = round((actual_total - exp_total) / sigma_total, 4)

    spread_block = markets.get("spread") if isinstance(markets.get("spread"), dict) else {}
    anchor_spread = _to_finite_float(spread_block.get("anchor_home_line"))
    spread_lines = spread_block.get("lines") if isinstance(spread_block.get("lines"), list) else []
    if anchor_spread is not None:
        anchor_row = next(
            (
                row
                for row in spread_lines
                if isinstance(row, dict)
                and _to_finite_float(row.get("home_line")) is not None
                and abs(float(row["home_line"]) - anchor_spread) < 1e-6
            ),
            None,
        )
        if anchor_row is not None:
            p_home_cover = _to_finite_float(anchor_row.get("prob_home_cover"))
            adjusted = actual_margin + anchor_spread
            if p_home_cover is not None and abs(adjusted) > 1e-9:
                actual_home_covered = adjusted > 0
                details["hit_anchor_spread"] = (p_home_cover >= 0.5) == actual_home_covered

    total_block = markets.get("total") if isinstance(markets.get("total"), dict) else {}
    anchor_total = _to_finite_float(total_block.get("anchor_line"))
    total_lines = total_block.get("lines") if isinstance(total_block.get("lines"), list) else []
    if anchor_total is not None:
        anchor_row = next(
            (
                row
                for row in total_lines
                if isinstance(row, dict)
                and _to_finite_float(row.get("line")) is not None
                and abs(float(row["line"]) - anchor_total) < 1e-6
            ),
            None,
        )
        if anchor_row is not None:
            p_over = _to_finite_float(anchor_row.get("prob_over"))
            if p_over is not None and abs(actual_total - anchor_total) > 1e-9:
                actual_over = actual_total > anchor_total
                details["hit_anchor_total"] = (p_over >= 0.5) == actual_over

    return {
        "actual_outcome": actual_outcome,
        "brier_winner": brier_winner,
        "hit_winner": hit_winner,
        "evaluation_details": details,
    }
