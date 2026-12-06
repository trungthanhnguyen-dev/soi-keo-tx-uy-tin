"""Milestone-2 Dixon-Coles MLE goal model with exponential time decay."""

from __future__ import annotations

from datetime import date
import math

import numpy as np
from scipy.optimize import minimize

from model.markets import MatchRecord, build_score_matrix, derive_markets

MIN_LAMBDA = 0.05
MAX_LAMBDA = 6.0
RHO_BOUNDS = (-0.25, 0.25)


class DixonColesModel:
    """Time-decayed Dixon-Coles model estimated via L2-regularized MLE."""

    model_version: str = "dixon_coles_v1"

    def __init__(self, l2_reg: float = 1e-3) -> None:
        if l2_reg < 0.0:
            raise ValueError("l2_reg must be non-negative.")
        self.l2_reg = float(l2_reg)
        self.attack: dict[str, float] = {}
        self.defense: dict[str, float] = {}
        self.intercept: float = 0.0
        self.home_adv: float = 0.0
        self.rho: float = 0.0

    def fit(
        self,
        matches: list[MatchRecord],
        reference_date: date,
        half_life_days: float = 180.0,
    ) -> DixonColesModel:
        """Fit team attack/defense, home advantage, and low-score rho via L-BFGS-B."""
        if not matches:
            raise ValueError("Cannot fit DixonColesModel on an empty match list.")
        if half_life_days <= 0.0:
            raise ValueError("half_life_days must be positive.")

        teams = sorted({m.home_team for m in matches} | {m.away_team for m in matches})
        team_to_idx = {team: idx for idx, team in enumerate(teams)}
        n_teams = len(teams)

        home_idx = np.array([team_to_idx[m.home_team] for m in matches], dtype=int)
        away_idx = np.array([team_to_idx[m.away_team] for m in matches], dtype=int)
        home_goals = np.array([m.home_goals for m in matches], dtype=float)
        away_goals = np.array([m.away_goals for m in matches], dtype=float)

        days_ago = np.array(
            [max(0, (reference_date - m.match_date).days) for m in matches],
            dtype=float,
        )
        weights = np.exp(-math.log(2.0) * days_ago / float(half_life_days))

        m00 = (home_goals == 0) & (away_goals == 0)
        m01 = (home_goals == 0) & (away_goals == 1)
        m10 = (home_goals == 1) & (away_goals == 0)
        m11 = (home_goals == 1) & (away_goals == 1)

        init_intercept = math.log(max(float(away_goals.mean()), 0.2))
        init_home_adv = math.log(max(float(home_goals.mean()), 0.2)) - init_intercept

        x0 = np.zeros(2 * n_teams + 3, dtype=float)
        x0[2 * n_teams] = init_intercept
        x0[2 * n_teams + 1] = init_home_adv
        x0[2 * n_teams + 2] = 0.0

        bounds = (
            [(-3.0, 3.0)] * n_teams
            + [(-3.0, 3.0)] * n_teams
            + [(-2.0, 2.0), (-1.5, 1.5), RHO_BOUNDS]
        )

        def neg_log_likelihood(params: np.ndarray) -> float:
            atk = params[:n_teams]
            dfn = params[n_teams : 2 * n_teams]
            intercept = params[2 * n_teams]
            home_adv = params[2 * n_teams + 1]
            rho = params[2 * n_teams + 2]

            log_lh = np.clip(intercept + home_adv + atk[home_idx] + dfn[away_idx], -5.0, 3.0)
            log_la = np.clip(intercept + atk[away_idx] + dfn[home_idx], -5.0, 3.0)
            lh = np.exp(log_lh)
            la = np.exp(log_la)

            tau = np.ones_like(home_goals)
            tau[m00] = 1.0 - lh[m00] * la[m00] * rho
            tau[m01] = 1.0 + lh[m01] * rho
            tau[m10] = 1.0 + la[m10] * rho
            tau[m11] = 1.0 - rho

            tau_safe = np.maximum(tau, 1e-6)
            tau_penalty = 1e3 * float(np.sum(np.maximum(1e-6 - tau, 0.0) ** 2))

            log_lik = home_goals * log_lh - lh + away_goals * log_la - la + np.log(tau_safe)
            reg_penalty = self.l2_reg * float(np.sum(atk**2) + np.sum(dfn**2))

            return float(-np.sum(weights * log_lik)) + reg_penalty + tau_penalty

        result = minimize(neg_log_likelihood, x0, method="L-BFGS-B", bounds=bounds)
        opt = result.x

        atk_opt = opt[:n_teams]
        dfn_opt = opt[n_teams : 2 * n_teams]
        atk_mean = float(np.mean(atk_opt))
        dfn_mean = float(np.mean(dfn_opt))

        atk_centered = atk_opt - atk_mean
        dfn_centered = dfn_opt - dfn_mean

        self.attack = {team: float(atk_centered[idx]) for idx, team in enumerate(teams)}
        self.defense = {team: float(dfn_centered[idx]) for idx, team in enumerate(teams)}
        self.intercept = float(opt[2 * n_teams] + atk_mean + dfn_mean)
        self.home_adv = float(opt[2 * n_teams + 1])
        self.rho = float(np.clip(opt[2 * n_teams + 2], RHO_BOUNDS[0], RHO_BOUNDS[1]))

        return self

    def predict_lambdas(self, home_team: str, away_team: str) -> tuple[float, float]:
        """Predict expected (home_goals, away_goals); unseen teams default to (0.0, 0.0)."""
        a_h = self.attack.get(home_team, 0.0)
        d_h = self.defense.get(home_team, 0.0)
        a_a = self.attack.get(away_team, 0.0)
        d_a = self.defense.get(away_team, 0.0)

        lambda_home = float(
            np.clip(math.exp(self.intercept + self.home_adv + a_h + d_a), MIN_LAMBDA, MAX_LAMBDA)
        )
        lambda_away = float(
            np.clip(math.exp(self.intercept + a_a + d_h), MIN_LAMBDA, MAX_LAMBDA)
        )
        return lambda_home, lambda_away

    def predict_match(self, home_team: str, away_team: str) -> dict:
        """Predict expected goals and all coherent markets for a single fixture."""
        lambda_home, lambda_away = self.predict_lambdas(home_team, away_team)
        matrix = build_score_matrix(lambda_home, lambda_away, rho=self.rho)
        markets = derive_markets(matrix)
        return {
            "expected_home_goals": lambda_home,
            "expected_away_goals": lambda_away,
            **markets,
        }
