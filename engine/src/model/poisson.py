"""Milestone-1 independent Poisson goal model with smoothing and promoted-team fallback."""

from __future__ import annotations

from collections import defaultdict

from model.markets import MatchRecord, build_score_matrix, derive_markets

MIN_LAMBDA = 0.05
MAX_LAMBDA = 6.0


class PoissonModel:
    """Estimate expected goals from smoothed home/away attack and defense ratios."""

    model_version: str = "poisson_v1"

    def __init__(self, prior_weight: float = 3.0) -> None:
        if prior_weight < 0.0:
            raise ValueError("prior_weight must be non-negative.")
        self.prior_weight = float(prior_weight)
        self.avg_home_goals: float = 1.35
        self.avg_away_goals: float = 1.15
        self.home_attack: dict[str, float] = {}
        self.home_defense: dict[str, float] = {}
        self.away_attack: dict[str, float] = {}
        self.away_defense: dict[str, float] = {}

    def fit(self, matches: list[MatchRecord]) -> PoissonModel:
        """Fit attack and defense strength ratios from finished historical matches."""
        if not matches:
            raise ValueError("Cannot fit PoissonModel on an empty match list.")

        n_matches = len(matches)
        avg_home = max(sum(m.home_goals for m in matches) / n_matches, 0.1)
        avg_away = max(sum(m.away_goals for m in matches) / n_matches, 0.1)
        self.avg_home_goals = avg_home
        self.avg_away_goals = avg_away

        home_games: dict[str, int] = defaultdict(int)
        home_scored: dict[str, float] = defaultdict(float)
        home_conceded: dict[str, float] = defaultdict(float)

        away_games: dict[str, int] = defaultdict(int)
        away_scored: dict[str, float] = defaultdict(float)
        away_conceded: dict[str, float] = defaultdict(float)

        teams: set[str] = set()
        for m in matches:
            teams.add(m.home_team)
            teams.add(m.away_team)

            home_games[m.home_team] += 1
            home_scored[m.home_team] += m.home_goals
            home_conceded[m.home_team] += m.away_goals

            away_games[m.away_team] += 1
            away_scored[m.away_team] += m.away_goals
            away_conceded[m.away_team] += m.home_goals

        k = self.prior_weight
        self.home_attack = {}
        self.home_defense = {}
        self.away_attack = {}
        self.away_defense = {}

        for team in teams:
            hg = home_games[team]
            ag = away_games[team]
            self.home_attack[team] = (home_scored[team] + k * avg_home) / ((hg + k) * avg_home)
            self.home_defense[team] = (home_conceded[team] + k * avg_away) / ((hg + k) * avg_away)
            self.away_attack[team] = (away_scored[team] + k * avg_away) / ((ag + k) * avg_away)
            self.away_defense[team] = (away_conceded[team] + k * avg_home) / ((ag + k) * avg_home)

        return self

    def predict_lambdas(self, home_team: str, away_team: str) -> tuple[float, float]:
        """Predict expected (home_goals, away_goals); unseen teams default to strength 1.0."""
        raw_home = (
            self.home_attack.get(home_team, 1.0)
            * self.away_defense.get(away_team, 1.0)
            * self.avg_home_goals
        )
        raw_away = (
            self.away_attack.get(away_team, 1.0)
            * self.home_defense.get(home_team, 1.0)
            * self.avg_away_goals
        )
        lambda_home = float(min(max(raw_home, MIN_LAMBDA), MAX_LAMBDA))
        lambda_away = float(min(max(raw_away, MIN_LAMBDA), MAX_LAMBDA))
        return lambda_home, lambda_away

    def predict_match(self, home_team: str, away_team: str) -> dict:
        """Predict expected goals and all coherent markets for a single fixture."""
        lambda_home, lambda_away = self.predict_lambdas(home_team, away_team)
        matrix = build_score_matrix(lambda_home, lambda_away, rho=0.0)
        markets = derive_markets(matrix)
        return {
            "expected_home_goals": lambda_home,
            "expected_away_goals": lambda_away,
            **markets,
        }
