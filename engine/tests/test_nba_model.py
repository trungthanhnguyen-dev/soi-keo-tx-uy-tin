from __future__ import annotations

from datetime import date, timedelta
import math

import pytest
from scipy.special import ndtr

from nba.data_source import NbaGameRecord
from nba.model import NbaPaceRidgeModel


def _make_game(
    gid: int,
    gd: date,
    home: str,
    away: str,
    hs: int,
    as_: int,
    *,
    pace: float | None = 99.0,
    neutral_site: bool = False,
    home_rest: int = 1,
    away_rest: int = 1,
    home_b2b: bool = False,
    away_b2b: bool = False,
    periods: int = 4,
) -> NbaGameRecord:
    if pace is not None:
        ot = max(0, periods - 4)
        poss = pace * (48.0 + 5.0 * ot) / 48.0
        h_ortg = 100.0 * hs / poss
        a_ortg = 100.0 * as_ / poss
    else:
        poss = None
        h_ortg = None
        a_ortg = None
    return NbaGameRecord(
        game_id=gid,
        match_id=f"nba:{gid}",
        season=2027,
        stage="REGULAR",
        utc_date=f"{gd.isoformat()}T01:00:00Z",
        game_date=gd,
        status="FINISHED",
        neutral_site=neutral_site,
        home_team=home,
        away_team=away,
        home_team_id="1",
        home_team_name=home,
        home_team_crest=None,
        away_team_id="2",
        away_team_name=away,
        away_team_crest=None,
        home_score=hs,
        away_score=as_,
        periods=periods,
        game_poss=poss,
        pace_48=pace,
        home_ortg=h_ortg,
        away_ortg=a_ortg,
        home_rest_days=home_rest,
        away_rest_days=away_rest,
        home_b2b=home_b2b,
        away_b2b=away_b2b,
    )


def _build_synthetic_nba_league() -> list[NbaGameRecord]:
    # True team profiles: (off_ortg_delta, def_drtg_delta, pace_delta)
    profiles = {
        "BOS": (+8.0, -6.0, +4.0),  # elite offense, elite defense, fast pace
        "MIA": (+3.0, -5.0, -5.0),  # good team, slow grind-it-out pace
        "ATL": (+2.0, +5.0, +5.0),  # fast high-scoring, leaky defense
        "DET": (-7.0, +6.0, -4.0),  # weak team, slow pace
    }
    teams = list(profiles.keys())
    games: list[NbaGameRecord] = []
    start = date(2026, 10, 22)
    gid = 1000
    for cycle in range(8):
        for i, h in enumerate(teams):
            for j, a in enumerate(teams):
                if i == j:
                    continue
                gid += 1
                gd = start + timedelta(days=(gid - 1000) // 2)
                ho, hd, hp = profiles[h]
                ao, ad, ap = profiles[a]
                hb2b = (gid % 7 == 0)
                ab2b = (gid % 5 == 0) and not hb2b
                neutral = (gid % 11 == 0)
                pace = 99.0 + hp + ap - 0.5 * (int(hb2b) + int(ab2b))
                hca = 0.0 if neutral else 3.6
                h_ortg = 113.0 + ho + ad + 0.5 * hca - 3.5 * int(hb2b) + 1.5 * int(ab2b)
                a_ortg = 113.0 + ao + hd - 0.5 * hca - 3.5 * int(ab2b) + 1.5 * int(hb2b)
                # Deterministic small oscillation so residuals have realistic non-zero variance
                jitter_m = ((gid % 5) - 2) * 3.0
                jitter_t = ((gid % 3) - 1) * 4.0
                hs = max(75, int(round(pace * h_ortg / 100.0 + 0.5 * jitter_m + 0.5 * jitter_t)))
                as_ = max(75, int(round(pace * a_ortg / 100.0 - 0.5 * jitter_m + 0.5 * jitter_t)))
                if hs == as_:
                    hs += 1
                games.append(
                    _make_game(
                        gid,
                        gd,
                        h,
                        a,
                        hs,
                        as_,
                        pace=pace,
                        neutral_site=neutral,
                        home_rest=0 if hb2b else 2,
                        away_rest=0 if ab2b else 2,
                        home_b2b=hb2b,
                        away_b2b=ab2b,
                    )
                )
    return games


def test_nba_model_ranks_strong_fast_teams_and_derives_consistent_three_markets():
    games = _build_synthetic_nba_league()
    model = NbaPaceRidgeModel().fit(games, reference_date=date(2026, 12, 26))

    assert model.model_version == "nba_pace_ridge_v1"

    pred = model.predict_game("BOS", "DET")
    markets = pred["markets"]

    assert pred["prob_home"] > 0.65
    assert pred["prob_draw"] is None
    assert pred["prob_home"] + pred["prob_away"] == pytest.approx(1.0, abs=1e-9)
    assert markets["moneyline"]["prob_home"] == pytest.approx(pred["prob_home"], abs=1e-9)
    assert markets["moneyline"]["prob_away"] == pytest.approx(pred["prob_away"], abs=1e-9)

    exp_h = pred["expected_home_score"]
    exp_a = pred["expected_away_score"]
    assert markets["expected_margin"] == pytest.approx(exp_h - exp_a, abs=1e-4)
    assert markets["expected_total"] == pytest.approx(exp_h + exp_a, abs=1e-4)

    # Exact consistency: Spread at L=0 equals Moneyline prob_home
    ml_from_spread_zero = float(ndtr(markets["expected_margin"] / markets["sigma_margin"]))
    assert ml_from_spread_zero == pytest.approx(pred["prob_home"], abs=1e-6)

    # Spread 5-line ladder: half-point lines, step 2.0, strictly increasing prob_home_cover
    spread = markets["spread"]
    assert spread["fair_home_line"] == pytest.approx(-markets["expected_margin"], abs=1e-4)
    assert len(spread["lines"]) == 5
    assert spread["anchor_home_line"] == spread["lines"][2]["home_line"]
    spread_lines = [item["home_line"] for item in spread["lines"]]
    for line in spread_lines:
        assert abs(line * 2.0 - round(line * 2.0)) < 1e-9
        assert int(round(abs(line * 2.0))) % 2 == 1
    for i in range(4):
        assert spread_lines[i + 1] - spread_lines[i] == pytest.approx(2.0, abs=1e-9)
        assert spread["lines"][i + 1]["prob_home_cover"] > spread["lines"][i]["prob_home_cover"]
    for item in spread["lines"]:
        assert item["prob_home_cover"] + item["prob_away_cover"] == pytest.approx(1.0, abs=1e-9)

    # Total 5-line ladder: half-point lines, step 3.0, strictly decreasing prob_over
    total = markets["total"]
    assert total["fair_line"] == pytest.approx(markets["expected_total"], abs=1e-4)
    assert len(total["lines"]) == 5
    assert total["anchor_line"] == total["lines"][2]["line"]
    total_lines = [item["line"] for item in total["lines"]]
    for line in total_lines:
        assert int(round(abs(line * 2.0))) % 2 == 1
    for i in range(4):
        assert total_lines[i + 1] - total_lines[i] == pytest.approx(3.0, abs=1e-9)
        assert total["lines"][i + 1]["prob_over"] < total["lines"][i]["prob_over"]
    for item in total["lines"]:
        assert item["prob_over"] + item["prob_under"] == pytest.approx(1.0, abs=1e-9)

    # Fast matchup (BOS vs ATL) must have clearly higher pace and total than slow matchup (MIA vs DET)
    fast_pred = model.predict_game("BOS", "ATL")
    slow_pred = model.predict_game("MIA", "DET")
    assert fast_pred["markets"]["expected_pace"] > slow_pred["markets"]["expected_pace"] + 6.0
    assert fast_pred["markets"]["expected_total"] > slow_pred["markets"]["expected_total"] + 10.0


def test_neutral_site_removes_home_court_advantage():
    # Two identical teams with strong home-court advantage (+5 pts at home)
    games: list[NbaGameRecord] = []
    start = date(2026, 11, 1)
    for idx in range(40):
        gd = start + timedelta(days=idx)
        h, a = ("BOS", "LAL") if idx % 2 == 0 else ("LAL", "BOS")
        noise = ((idx % 5) - 2) * 2
        hs = 115 + noise
        as_ = 110 - noise
        if hs == as_:
            hs += 1
        games.append(_make_game(2000 + idx, gd, h, a, hs, as_, pace=99.0, neutral_site=False))

    model = NbaPaceRidgeModel().fit(games, reference_date=date(2026, 12, 20))

    home_pred = model.predict_game("BOS", "LAL", neutral_site=False)
    neutral_pred = model.predict_game("BOS", "LAL", neutral_site=True)

    assert home_pred["prob_home"] > 0.55
    assert home_pred["markets"]["expected_margin"] > 2.0
    assert neutral_pred["markets"]["context"]["neutral_site"] is True
    assert neutral_pred["prob_home"] == pytest.approx(0.5, abs=0.02)
    assert neutral_pred["markets"]["expected_margin"] == pytest.approx(0.0, abs=0.4)


def test_back_to_back_fatigue_reduces_team_expected_margin():
    games = _build_synthetic_nba_league()
    model = NbaPaceRidgeModel().fit(games, reference_date=date(2026, 12, 26))

    rested = model.predict_game(
        "MIA", "ATL", home_rest_days=1, away_rest_days=1, home_b2b=False, away_b2b=False
    )
    away_tired = model.predict_game(
        "MIA", "ATL", home_rest_days=2, away_rest_days=0, home_b2b=False, away_b2b=True
    )

    assert away_tired["markets"]["expected_margin"] > rested["markets"]["expected_margin"] + 1.0
    assert away_tired["markets"]["context"]["away_b2b"] is True
    assert away_tired["markets"]["context"]["home_b2b"] is False


def test_handles_games_missing_pace_box_scores_without_nan():
    games = _build_synthetic_nba_league()
    # Strip pace/box stats from half the games
    mixed = [
        _make_game(
            g.game_id,
            g.game_date,
            g.home_team,
            g.away_team,
            g.home_score or 110,
            g.away_score or 105,
            pace=None if idx % 2 == 0 else g.pace_48,
            neutral_site=g.neutral_site,
            home_rest=g.home_rest_days,
            away_rest=g.away_rest_days,
            home_b2b=g.home_b2b,
            away_b2b=g.away_b2b,
        )
        for idx, g in enumerate(games)
    ]
    model_mixed = NbaPaceRidgeModel().fit(mixed, reference_date=date(2026, 12, 26))
    pred_mixed = model_mixed.predict_game("BOS", "DET")
    assert not math.isnan(pred_mixed["expected_home_score"])
    assert pred_mixed["prob_home"] > 0.65

    # Even if ALL games lack box scores, model degrades smoothly using default 99.0 pace
    no_box = [
        _make_game(g.game_id, g.game_date, g.home_team, g.away_team, g.home_score or 110, g.away_score or 105, pace=None)
        for g in games
    ]
    model_no_box = NbaPaceRidgeModel().fit(no_box, reference_date=date(2026, 12, 26))
    pred_no_box = model_no_box.predict_game("BOS", "DET")
    assert not math.isnan(pred_no_box["prob_home"])
    assert pred_no_box["prob_home"] + pred_no_box["prob_away"] == pytest.approx(1.0, abs=1e-9)


def test_unseen_team_shrinks_cleanly_to_league_average():
    games = _build_synthetic_nba_league()
    model = NbaPaceRidgeModel().fit(games, reference_date=date(2026, 12, 26))

    pred = model.predict_game("NEW_EXPANSION", "BOS")
    assert 0.0 < pred["prob_home"] < 1.0
    assert pred["prob_home"] + pred["prob_away"] == pytest.approx(1.0, abs=1e-9)
    assert 80.0 < pred["expected_home_score"] < 145.0
    assert 80.0 < pred["expected_away_score"] < 145.0
