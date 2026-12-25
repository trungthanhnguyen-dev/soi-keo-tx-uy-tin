"""Milestone-2 Dixon-Coles Quasi-Poisson MLE goal model (v2: xG/shots blend + L2 shrinkage)."""

from __future__ import annotations

from collections.abc import Callable
from datetime import date
import math

import numpy as np
from scipy.optimize import minimize

from model.markets import MatchRecord, build_score_matrix, derive_markets

MIN_LAMBDA = 0.05
MAX_LAMBDA = 6.0
RHO_BOUNDS = (-0.25, 0.25)
LOG_LAMBDA_MIN = -5.0
LOG_LAMBDA_MAX = 3.0


class DixonColesModel:
    """Time-decayed Dixon-Coles model with xG/shots blending and L2 regularization."""

    model_version: str = "dixon_coles_v2"

    def __init__(self, l2_reg: float = 1.5, xg_blend: float = 0.5) -> None:
        if l2_reg < 0.0:
            raise ValueError("l2_reg must be non-negative.")
        if not (0.0 <= xg_blend <= 1.0):
            raise ValueError("xg_blend must be within [0.0, 1.0].")
        self.l2_reg = float(l2_reg)
        self.xg_blend = float(xg_blend)
        self.attack: dict[str, float] = {}
        self.defense: dict[str, float] = {}
        self.intercept: float = 0.0
        self.home_adv: float = 0.0
        self.rho: float = 0.0

    def _effective_goals(self, matches: list[MatchRecord]) -> tuple[np.ndarray, np.ndarray]:
        """Blend actual goals with xG (or training-calibrated shot proxy when xG is absent)."""
        hg_actual = np.array([m.home_goals for m in matches], dtype=float)
        ag_actual = np.array([m.away_goals for m in matches], dtype=float)
        if self.xg_blend <= 0.0:
            return hg_actual, ag_actual

        # Calibrate shot proxy strictly on the training set so mean proxy == mean goals
        sum_shot_h = 0.0
        sum_goals_h = 0.0
        sum_shot_a = 0.0
        sum_goals_a = 0.0
        for m in matches:
            if m.home_sot is not None and m.home_shots is not None:
                sum_shot_h += 0.25 * m.home_sot + 0.04 * m.home_shots
                sum_goals_h += m.home_goals
            if m.away_sot is not None and m.away_shots is not None:
                sum_shot_a += 0.25 * m.away_sot + 0.04 * m.away_shots
                sum_goals_a += m.away_goals

        scale_h = (sum_goals_h / sum_shot_h) if sum_shot_h > 0.0 else None
        scale_a = (sum_goals_a / sum_shot_a) if sum_shot_a > 0.0 else None

        hg_eff = hg_actual.copy()
        ag_eff = ag_actual.copy()
        w = self.xg_blend

        for idx, m in enumerate(matches):
            h_proxy: float | None = None
            a_proxy: float | None = None
            if m.home_xg is not None and m.away_xg is not None:
                h_proxy = m.home_xg
                a_proxy = m.away_xg
            elif (
                scale_h is not None
                and scale_a is not None
                and m.home_sot is not None
                and m.home_shots is not None
                and m.away_sot is not None
                and m.away_shots is not None
            ):
                h_proxy = (0.25 * m.home_sot + 0.04 * m.home_shots) * scale_h
                a_proxy = (0.25 * m.away_sot + 0.04 * m.away_shots) * scale_a

            if h_proxy is not None and a_proxy is not None:
                hg_eff[idx] = (1.0 - w) * hg_actual[idx] + w * h_proxy
                ag_eff[idx] = (1.0 - w) * ag_actual[idx] + w * a_proxy

        return hg_eff, ag_eff

    def _build_objective(
        self,
        matches: list[MatchRecord],
        reference_date: date,
        half_life_days: float,
    ) -> tuple[
        np.ndarray,
        list[tuple[float, float]],
        Callable[[np.ndarray], tuple[float, np.ndarray]],
        list[str],
    ]:
        teams = sorted({m.home_team for m in matches} | {m.away_team for m in matches})
        team_to_idx = {team: idx for idx, team in enumerate(teams)}
        n_teams = len(teams)

        home_idx = np.array([team_to_idx[m.home_team] for m in matches], dtype=int)
        away_idx = np.array([team_to_idx[m.away_team] for m in matches], dtype=int)
        hg_actual = np.array([m.home_goals for m in matches], dtype=float)
        ag_actual = np.array([m.away_goals for m in matches], dtype=float)
        hg_eff, ag_eff = self._effective_goals(matches)

        days_ago = np.array(
            [max(0, (reference_date - m.match_date).days) for m in matches],
            dtype=float,
        )
        weights = np.exp(-math.log(2.0) * days_ago / float(half_life_days))

        m00 = (hg_actual == 0) & (ag_actual == 0)
        m01 = (hg_actual == 0) & (ag_actual == 1)
        m10 = (hg_actual == 1) & (ag_actual == 0)
        m11 = (hg_actual == 1) & (ag_actual == 1)

        init_intercept = math.log(max(float(ag_eff.mean()), 0.2))
        init_home_adv = math.log(max(float(hg_eff.mean()), 0.2)) - init_intercept

        x0 = np.zeros(2 * n_teams + 3, dtype=float)
        x0[2 * n_teams] = init_intercept
        x0[2 * n_teams + 1] = init_home_adv
        x0[2 * n_teams + 2] = 0.0

        bounds: list[tuple[float, float]] = (
            [(-3.0, 3.0)] * n_teams
            + [(-3.0, 3.0)] * n_teams
            + [(-2.0, 2.0), (-1.5, 1.5), RHO_BOUNDS]
        )

        l2_reg = self.l2_reg

        def nll_and_grad(params: np.ndarray) -> tuple[float, np.ndarray]:
            atk = params[:n_teams]
            dfn = params[n_teams : 2 * n_teams]
            intercept = params[2 * n_teams]
            home_adv = params[2 * n_teams + 1]
            rho = params[2 * n_teams + 2]

            raw_log_lh = intercept + home_adv + atk[home_idx] + dfn[away_idx]
            raw_log_la = intercept + atk[away_idx] + dfn[home_idx]
            log_lh = np.clip(raw_log_lh, LOG_LAMBDA_MIN, LOG_LAMBDA_MAX)
            log_la = np.clip(raw_log_la, LOG_LAMBDA_MIN, LOG_LAMBDA_MAX)
            lh = np.exp(log_lh)
            la = np.exp(log_la)

            tau = np.ones_like(hg_actual)
            tau[m00] = 1.0 - lh[m00] * la[m00] * rho
            tau[m01] = 1.0 + lh[m01] * rho
            tau[m10] = 1.0 + la[m10] * rho
            tau[m11] = 1.0 - rho

            tau_safe = np.maximum(tau, 1e-6)
            tau_viol = np.maximum(1e-6 - tau, 0.0)
            tau_penalty = 1e3 * float(np.sum(tau_viol**2))

            log_lik = hg_eff * log_lh - lh + ag_eff * log_la - la + np.log(tau_safe)
            reg_penalty = l2_reg * float(np.sum(atk**2) + np.sum(dfn**2))
            loss = float(-np.sum(weights * log_lik)) + reg_penalty + tau_penalty

            d_loss_dtau = np.where(tau > 1e-6, -weights / tau_safe, -2e3 * tau_viol)

            dtau_dlh = np.zeros_like(hg_actual)
            dtau_dla = np.zeros_like(hg_actual)
            dtau_drho = np.zeros_like(hg_actual)

            dtau_dlh[m00] = -la[m00] * rho
            dtau_dla[m00] = -lh[m00] * rho
            dtau_drho[m00] = -lh[m00] * la[m00]

            dtau_dlh[m01] = rho
            dtau_drho[m01] = lh[m01]

            dtau_dla[m10] = rho
            dtau_drho[m10] = la[m10]

            dtau_drho[m11] = -1.0

            clip_lh_mask = (raw_log_lh > LOG_LAMBDA_MIN) & (raw_log_lh < LOG_LAMBDA_MAX)
            clip_la_mask = (raw_log_la > LOG_LAMBDA_MIN) & (raw_log_la < LOG_LAMBDA_MAX)

            d_loss_dloglh = np.where(
                clip_lh_mask,
                -weights * (hg_eff - lh) + d_loss_dtau * dtau_dlh * lh,
                0.0,
            )
            d_loss_dlogla = np.where(
                clip_la_mask,
                -weights * (ag_eff - la) + d_loss_dtau * dtau_dla * la,
                0.0,
            )

            grad = np.zeros_like(params)
            np.add.at(grad[:n_teams], home_idx, d_loss_dloglh)
            np.add.at(grad[:n_teams], away_idx, d_loss_dlogla)
            np.add.at(grad[n_teams : 2 * n_teams], away_idx, d_loss_dloglh)
            np.add.at(grad[n_teams : 2 * n_teams], home_idx, d_loss_dlogla)

            grad[:n_teams] += 2.0 * l2_reg * atk
            grad[n_teams : 2 * n_teams] += 2.0 * l2_reg * dfn
            grad[2 * n_teams] = float(np.sum(d_loss_dloglh + d_loss_dlogla))
            grad[2 * n_teams + 1] = float(np.sum(d_loss_dloglh))
            grad[2 * n_teams + 2] = float(np.sum(d_loss_dtau * dtau_drho))

            return loss, grad

        return x0, bounds, nll_and_grad, teams

    def fit(
        self,
        matches: list[MatchRecord],
        reference_date: date,
        half_life_days: float = 300.0,
    ) -> DixonColesModel:
        """Fit team attack/defense, home advantage, and low-score rho via L-BFGS-B."""
        if not matches:
            raise ValueError("Cannot fit DixonColesModel on an empty match list.")
        if half_life_days <= 0.0:
            raise ValueError("half_life_days must be positive.")

        x0, bounds, nll_and_grad, teams = self._build_objective(
            matches,
            reference_date=reference_date,
            half_life_days=half_life_days,
        )
        n_teams = len(teams)

        result = minimize(nll_and_grad, x0, method="L-BFGS-B", jac=True, bounds=bounds)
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
