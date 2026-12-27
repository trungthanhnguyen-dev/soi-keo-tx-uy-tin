"""Pace-adjusted Efficiency & Rest/B2B Ridge model for NBA 3-market probability derivation."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import date
import math
from typing import Any

import numpy as np

from nba.data_source import NbaGameRecord

DEFAULT_LEAGUE_PACE = 99.0
MIN_SIGMA_MARGIN = 6.0
MIN_SIGMA_TOTAL = 8.0
SPREAD_LADDER_OFFSETS: tuple[float, ...] = (-4.0, -2.0, 0.0, 2.0, 4.0)
TOTAL_LADDER_OFFSETS: tuple[float, ...] = (-6.0, -3.0, 0.0, 3.0, 6.0)
_SQRT2 = math.sqrt(2.0)


def _normal_cdf(z: float) -> float:
    """Exact standard Normal CDF Phi(z) without importing heavy scipy.stats."""
    p = 0.5 * math.erfc(-z / _SQRT2)
    return min(1.0 - 1e-6, max(1e-6, p))


def _solve_weighted_ridge(
    X: np.ndarray,
    y: np.ndarray,
    w: np.ndarray,
    reg_diag: np.ndarray,
) -> np.ndarray:
    """Solve (X^T W X + diag(reg)) beta = X^T W y stably."""
    Xw = X * w[:, None]
    A = Xw.T @ X + np.diag(reg_diag)
    b = Xw.T @ y
    return np.linalg.solve(A, b)


def _nearest_half_point(value: float) -> float:
    """Map any real number to the closest half-point (.5) line so there are never pushes."""
    return math.floor(value) + 0.5


class NbaPaceRidgeModel:
    """Coupled time-decayed Ridge model for NBA Pace (48-min) and Efficiency (ORtg/DRtg)."""

    model_version: str = "nba_pace_ridge_v1"

    def __init__(
        self,
        half_life_pace: float = 45.0,
        l2_reg_pace: float = 5.0,
        half_life_eff: float = 60.0,
        l2_reg_eff: float = 5.0,
        sigma_margin_scale: float = 1.06,
        sigma_total_scale: float = 1.04,
    ) -> None:
        self.half_life_pace = float(half_life_pace)
        self.l2_reg_pace = float(l2_reg_pace)
        self.half_life_eff = float(half_life_eff)
        self.l2_reg_eff = float(l2_reg_eff)
        self.sigma_margin_scale = float(sigma_margin_scale)
        self.sigma_total_scale = float(sigma_total_scale)

        self._fitted = False
        self.mu_pace: float = DEFAULT_LEAGUE_PACE
        self.team_pace: dict[str, float] = {}
        self.beta_b2b_pace: float = 0.0

        self.mu_eff: float = 112.0
        self.team_off: dict[str, float] = {}
        self.team_def: dict[str, float] = {}
        self.hca_eff: float = 0.0
        self.beta_b2b_own: float = 0.0
        self.beta_b2b_opp: float = 0.0
        self.beta_rest_diff: float = 0.0

        self.ot_bump_each: float = 0.0
        self.sigma_margin: float = 14.0
        self.sigma_total: float = 18.8

    def fit(
        self,
        games: Sequence[NbaGameRecord],
        reference_date: date,
    ) -> NbaPaceRidgeModel:
        """Fit Pace and Efficiency Ridge sub-models on finished NBA games."""
        valid_games = [
            g
            for g in games
            if g.status == "FINISHED"
            and g.home_score is not None
            and g.away_score is not None
            and g.home_score > 0
            and g.away_score > 0
            and g.home_score != g.away_score
        ]
        if not valid_games:
            raise ValueError("Cannot fit NbaPaceRidgeModel on empty finished games list.")

        teams = sorted({g.home_team for g in valid_games} | {g.away_team for g in valid_games})
        team_idx = {team: idx for idx, team in enumerate(teams)}
        n_teams = len(teams)
        n = len(valid_games)

        ages = np.array(
            [max(0, (reference_date - g.game_date).days) for g in valid_games],
            dtype=float,
        )
        w_pace_all = np.exp(-math.log(2.0) * ages / self.half_life_pace)
        w_eff_all = np.exp(-math.log(2.0) * ages / self.half_life_eff)

        # 1. Pace sub-model (per-48-min possessions) on games with box-score pace
        pace_indices = [
            i for i, g in enumerate(valid_games) if g.pace_48 is not None and g.pace_48 > 40.0
        ]
        if pace_indices:
            np_ = len(pace_indices)
            Xp = np.zeros((np_, 1 + n_teams + 1), dtype=float)
            yp = np.empty(np_, dtype=float)
            wp = np.empty(np_, dtype=float)
            for row_i, g_i in enumerate(pace_indices):
                g = valid_games[g_i]
                Xp[row_i, 0] = 1.0
                Xp[row_i, 1 + team_idx[g.home_team]] += 1.0
                Xp[row_i, 1 + team_idx[g.away_team]] += 1.0
                Xp[row_i, 1 + n_teams] = float(int(g.home_b2b) + int(g.away_b2b))
                yp[row_i] = float(g.pace_48)  # type: ignore[arg-type]
                wp[row_i] = w_pace_all[g_i]

            reg_p = np.zeros(1 + n_teams + 1, dtype=float)
            reg_p[1 : 1 + n_teams] = self.l2_reg_pace
            reg_p[1 + n_teams] = 1.0
            beta_p = _solve_weighted_ridge(Xp, yp, wp, reg_p)

            self.mu_pace = float(beta_p[0])
            self.team_pace = {t: float(beta_p[1 + i]) for i, t in enumerate(teams)}
            self.beta_b2b_pace = float(beta_p[1 + n_teams])
        else:
            self.mu_pace = DEFAULT_LEAGUE_PACE
            self.team_pace = {t: 0.0 for t in teams}
            self.beta_b2b_pace = 0.0

        # 2. Efficiency sub-model (ORtg / DRtg per 100 possessions) on ALL valid finished games
        c_extra = 1 + 2 * n_teams
        p_eff = c_extra + 4  # [mu_eff, off(N), def(N), hca, b2b_own, b2b_opp, rest_diff]
        Xe = np.zeros((2 * n, p_eff), dtype=float)
        ye = np.empty(2 * n, dtype=float)
        wwe = np.concatenate([w_eff_all, w_eff_all])

        actual_home = np.empty(n, dtype=float)
        actual_away = np.empty(n, dtype=float)
        pred_pace_train = np.empty(n, dtype=float)

        for i, g in enumerate(valid_games):
            hi = team_idx[g.home_team]
            ai = team_idx[g.away_team]
            hca_val = 0.0 if g.neutral_site else 1.0
            hb = float(int(g.home_b2b))
            ab = float(int(g.away_b2b))
            rd = float(max(-2, min(2, g.home_rest_days - g.away_rest_days)))

            hs = float(g.home_score)  # type: ignore[arg-type]
            as_ = float(g.away_score)  # type: ignore[arg-type]
            actual_home[i] = hs
            actual_away[i] = as_

            if g.home_ortg is not None and g.away_ortg is not None:
                h_ortg = float(g.home_ortg)
                a_ortg = float(g.away_ortg)
            else:
                ot = max(0, (g.periods or 4) - 4)
                imputed_poss = max(40.0, self.mu_pace * (48.0 + 5.0 * ot) / 48.0)
                h_ortg = 100.0 * hs / imputed_poss
                a_ortg = 100.0 * as_ / imputed_poss

            # Home Offense vs Away Defense row
            Xe[i, 0] = 1.0
            Xe[i, 1 + hi] = 1.0
            Xe[i, 1 + n_teams + ai] = 1.0
            Xe[i, c_extra] = 0.5 * hca_val
            Xe[i, c_extra + 1] = hb
            Xe[i, c_extra + 2] = ab
            Xe[i, c_extra + 3] = 0.5 * rd
            ye[i] = h_ortg

            # Away Offense vs Home Defense row
            j = n + i
            Xe[j, 0] = 1.0
            Xe[j, 1 + ai] = 1.0
            Xe[j, 1 + n_teams + hi] = 1.0
            Xe[j, c_extra] = -0.5 * hca_val
            Xe[j, c_extra + 1] = ab
            Xe[j, c_extra + 2] = hb
            Xe[j, c_extra + 3] = -0.5 * rd
            ye[j] = a_ortg

            pred_pace_train[i] = (
                self.mu_pace
                + self.team_pace.get(g.home_team, 0.0)
                + self.team_pace.get(g.away_team, 0.0)
                + self.beta_b2b_pace * (hb + ab)
            )

        reg_e = np.zeros(p_eff, dtype=float)
        reg_e[1 : 1 + 2 * n_teams] = self.l2_reg_eff
        reg_e[c_extra:] = 1.0
        beta_e = _solve_weighted_ridge(Xe, ye, wwe, reg_e)

        self.mu_eff = float(beta_e[0])
        self.team_off = {t: float(beta_e[1 + i]) for i, t in enumerate(teams)}
        self.team_def = {t: float(beta_e[1 + n_teams + i]) for i, t in enumerate(teams)}
        self.hca_eff = float(beta_e[c_extra])
        self.beta_b2b_own = float(beta_e[c_extra + 1])
        self.beta_b2b_opp = float(beta_e[c_extra + 2])
        self.beta_rest_diff = float(beta_e[c_extra + 3])

        # 3. Empirical OT adjustment & residual sigma calibration
        pred_h_reg = pred_pace_train * (Xe[:n] @ beta_e) / 100.0
        pred_a_reg = pred_pace_train * (Xe[n:] @ beta_e) / 100.0
        actual_total = actual_home + actual_away
        raw_ot_diff = float(np.average(actual_total - (pred_h_reg + pred_a_reg), weights=w_eff_all))
        self.ot_bump_each = min(2.5, max(0.0, 0.5 * raw_ot_diff))

        pred_h = pred_h_reg + self.ot_bump_each
        pred_a = pred_a_reg + self.ot_bump_each
        res_margin = (actual_home - actual_away) - (pred_h - pred_a)
        res_total = actual_total - (pred_h + pred_a)

        raw_sigma_m = float(np.sqrt(np.average(res_margin**2, weights=w_eff_all)))
        raw_sigma_t = float(np.sqrt(np.average(res_total**2, weights=w_eff_all)))
        self.sigma_margin = max(MIN_SIGMA_MARGIN, raw_sigma_m * self.sigma_margin_scale)
        self.sigma_total = max(MIN_SIGMA_TOTAL, raw_sigma_t * self.sigma_total_scale)

        self._fitted = True
        return self

    def predict_game(
        self,
        home_team: str,
        away_team: str,
        *,
        neutral_site: bool = False,
        home_rest_days: int = 1,
        away_rest_days: int = 1,
        home_b2b: bool = False,
        away_b2b: bool = False,
    ) -> dict[str, Any]:
        """Predict consistent NBA Moneyline, Point Spread (5 lines), and Total Points (5 lines)."""
        if not self._fitted:
            raise RuntimeError("NbaPaceRidgeModel must be fitted before calling predict_game().")

        h_code = home_team.strip().upper()
        a_code = away_team.strip().upper()
        hca_val = 0.0 if neutral_site else 1.0
        hb = float(int(home_b2b))
        ab = float(int(away_b2b))
        rd = float(max(-2, min(2, int(home_rest_days) - int(away_rest_days))))

        expected_pace = (
            self.mu_pace
            + self.team_pace.get(h_code, 0.0)
            + self.team_pace.get(a_code, 0.0)
            + self.beta_b2b_pace * (hb + ab)
        )
        expected_pace = min(125.0, max(75.0, float(expected_pace)))

        pred_h_ortg = (
            self.mu_eff
            + self.team_off.get(h_code, 0.0)
            + self.team_def.get(a_code, 0.0)
            + 0.5 * self.hca_eff * hca_val
            + self.beta_b2b_own * hb
            + self.beta_b2b_opp * ab
            + 0.5 * self.beta_rest_diff * rd
        )
        pred_a_ortg = (
            self.mu_eff
            + self.team_off.get(a_code, 0.0)
            + self.team_def.get(h_code, 0.0)
            - 0.5 * self.hca_eff * hca_val
            + self.beta_b2b_own * ab
            + self.beta_b2b_opp * hb
            - 0.5 * self.beta_rest_diff * rd
        )

        expected_home_score = max(50.0, float(expected_pace * pred_h_ortg / 100.0 + self.ot_bump_each))
        expected_away_score = max(50.0, float(expected_pace * pred_a_ortg / 100.0 + self.ot_bump_each))
        expected_margin = expected_home_score - expected_away_score
        expected_total = expected_home_score + expected_away_score

        prob_home = _normal_cdf(expected_margin / self.sigma_margin)
        prob_away = 1.0 - prob_home

        fair_home_line = -expected_margin
        anchor_home_line = _nearest_half_point(fair_home_line)
        spread_lines: list[dict[str, float]] = []
        for offset in SPREAD_LADDER_OFFSETS:
            home_line = round(anchor_home_line + offset, 1)
            p_cover_home = _normal_cdf((expected_margin + home_line) / self.sigma_margin)
            spread_lines.append(
                {
                    "home_line": home_line,
                    "prob_home_cover": round(p_cover_home, 6),
                    "prob_away_cover": round(1.0 - p_cover_home, 6),
                }
            )

        fair_total = expected_total
        anchor_total = _nearest_half_point(fair_total)
        total_lines: list[dict[str, float]] = []
        for offset in TOTAL_LADDER_OFFSETS:
            line_val = round(anchor_total + offset, 1)
            p_over = _normal_cdf((expected_total - line_val) / self.sigma_total)
            total_lines.append(
                {
                    "line": line_val,
                    "prob_over": round(p_over, 6),
                    "prob_under": round(1.0 - p_over, 6),
                }
            )

        markets = {
            "expected_pace": round(expected_pace, 3),
            "expected_margin": round(expected_margin, 3),
            "expected_total": round(expected_total, 3),
            "sigma_margin": round(self.sigma_margin, 3),
            "sigma_total": round(self.sigma_total, 3),
            "context": {
                "home_rest_days": int(home_rest_days),
                "away_rest_days": int(away_rest_days),
                "home_b2b": bool(home_b2b),
                "away_b2b": bool(away_b2b),
                "neutral_site": bool(neutral_site),
            },
            "moneyline": {
                "prob_home": round(prob_home, 6),
                "prob_away": round(prob_away, 6),
            },
            "spread": {
                "fair_home_line": round(fair_home_line, 3),
                "anchor_home_line": round(anchor_home_line, 1),
                "lines": spread_lines,
            },
            "total": {
                "fair_line": round(fair_total, 3),
                "anchor_line": round(anchor_total, 1),
                "lines": total_lines,
            },
        }

        return {
            "prob_home": round(prob_home, 6),
            "prob_draw": None,
            "prob_away": round(prob_away, 6),
            "expected_home_score": round(expected_home_score, 3),
            "expected_away_score": round(expected_away_score, 3),
            "markets": markets,
        }
