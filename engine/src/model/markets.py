"""Score-matrix construction and coherent market probability derivation."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
import math

import numpy as np
from scipy.stats import poisson


@dataclass(frozen=True)
class MatchRecord:
    home_team: str
    away_team: str
    home_goals: int
    away_goals: int
    match_date: date
    home_xg: float | None = None
    away_xg: float | None = None
    home_shots: float | None = None
    away_shots: float | None = None
    home_sot: float | None = None
    away_sot: float | None = None


def dixon_coles_tau(
    home_goals: int,
    away_goals: int,
    lambda_home: float,
    lambda_away: float,
    rho: float,
) -> float:
    """Dixon-Coles low-score correlation adjustment factor tau(x, y)."""
    if home_goals == 0 and away_goals == 0:
        return 1.0 - lambda_home * lambda_away * rho
    if home_goals == 0 and away_goals == 1:
        return 1.0 + lambda_home * rho
    if home_goals == 1 and away_goals == 0:
        return 1.0 + lambda_away * rho
    if home_goals == 1 and away_goals == 1:
        return 1.0 - rho
    return 1.0


def build_score_matrix(
    lambda_home: float,
    lambda_away: float,
    rho: float = 0.0,
    max_goals: int = 8,
) -> np.ndarray:
    """Build a normalized (max_goals+1)x(max_goals+1) score probability matrix."""
    if not (math.isfinite(lambda_home) and math.isfinite(lambda_away) and math.isfinite(rho)):
        raise ValueError("lambda_home, lambda_away, and rho must be finite numbers.")
    if max_goals < 0:
        raise ValueError("max_goals must be non-negative.")

    lh = max(float(lambda_home), 1e-6)
    la = max(float(lambda_away), 1e-6)

    goals = np.arange(max_goals + 1)
    base_matrix = np.outer(poisson.pmf(goals, lh), poisson.pmf(goals, la))
    matrix = base_matrix.copy()

    matrix[0, 0] *= dixon_coles_tau(0, 0, lh, la, rho)
    if max_goals >= 1:
        matrix[0, 1] *= dixon_coles_tau(0, 1, lh, la, rho)
        matrix[1, 0] *= dixon_coles_tau(1, 0, lh, la, rho)
        matrix[1, 1] *= dixon_coles_tau(1, 1, lh, la, rho)

    matrix = np.maximum(matrix, 0.0)
    total = float(matrix.sum())
    if total <= 0.0:
        base_total = float(base_matrix.sum())
        return base_matrix / base_total
    return matrix / total


def derive_markets(score_matrix: np.ndarray, top_n: int = 6) -> dict:
    """Derive 1X2, O/U 1.5/2.5/3.5, BTTS, and Top-N exact scores from one matrix."""
    matrix = np.maximum(np.asarray(score_matrix, dtype=float), 0.0)
    total = float(matrix.sum())
    if total <= 0.0:
        raise ValueError("score_matrix must have positive total probability mass.")
    matrix = matrix / total

    home_idx, away_idx = np.indices(matrix.shape)
    total_goals = home_idx + away_idx

    prob_home = float(np.clip(matrix[home_idx > away_idx].sum(), 0.0, 1.0))
    prob_draw = float(np.clip(matrix[home_idx == away_idx].sum(), 0.0, 1.0))
    prob_away = float(np.clip(matrix[home_idx < away_idx].sum(), 0.0, 1.0))

    prob_over_15 = float(np.clip(matrix[total_goals >= 2].sum(), 0.0, 1.0))
    prob_over_25 = float(np.clip(matrix[total_goals >= 3].sum(), 0.0, 1.0))
    prob_over_35 = float(np.clip(matrix[total_goals >= 4].sum(), 0.0, 1.0))
    prob_btts_yes = float(np.clip(matrix[(home_idx >= 1) & (away_idx >= 1)].sum(), 0.0, 1.0))

    flat_entries = [
        {"home": int(h), "away": int(a), "prob": float(matrix[h, a])}
        for h in range(matrix.shape[0])
        for a in range(matrix.shape[1])
    ]
    flat_entries.sort(key=lambda item: item["prob"], reverse=True)

    return {
        "prob_home": prob_home,
        "prob_draw": prob_draw,
        "prob_away": prob_away,
        "prob_over_15": prob_over_15,
        "prob_over_25": prob_over_25,
        "prob_over_35": prob_over_35,
        "prob_btts_yes": prob_btts_yes,
        "top_scores": flat_entries[:top_n],
    }
