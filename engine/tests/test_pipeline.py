from datetime import date, datetime, timedelta, timezone

import pytest
import requests

from model.markets import MatchRecord
from pipeline.run import _build_training_records, _season_codes_to_fetch, run_sync_pipeline


class InMemoryStore:
    """In-memory test double implementing the exact SupabaseStore contract."""

    def __init__(self) -> None:
        self.leagues: dict[str, dict] = {}
        self.matches: dict[int, dict] = {}
        self.predictions: list[dict] = []
        self._next_pred_id = 1

    def add_seed_prediction(self, row: dict) -> dict:
        item = {"id": self._next_pred_id, **row}
        self._next_pred_id += 1
        self.predictions.append(item)
        return item

    def upsert_league(self, league: dict) -> None:
        self.leagues[league["code"]] = dict(league)

    def upsert_matches(self, matches: list[dict]) -> None:
        for m in matches:
            self.matches[m["id"]] = dict(m)

    def lock_started_predictions(self, now_utc: datetime) -> int:
        locked = 0
        for pred in self.predictions:
            if pred.get("is_locked"):
                continue
            match = self.matches.get(pred["match_id"])
            if not match:
                continue
            kickoff = datetime.fromisoformat(match["utc_date"].replace("Z", "+00:00"))
            if kickoff <= now_utc or match["status"] not in ("SCHEDULED", "TIMED"):
                pred["is_locked"] = True
                locked += 1
        return locked

    def upsert_upcoming_prediction(
        self,
        match_id: int,
        model_version: str,
        prediction: dict,
        calculated_at: datetime,
    ) -> bool:
        existing_for_match = [p for p in self.predictions if p["match_id"] == match_id]
        if any(p.get("is_locked") for p in existing_for_match):
            return False

        for p in existing_for_match:
            if p["model_version"] != model_version and p.get("is_current"):
                p["is_current"] = False

        payload = {
            "match_id": match_id,
            "model_version": model_version,
            "is_current": True,
            "is_locked": False,
            "calculated_at": calculated_at.isoformat(),
            **prediction,
            "actual_outcome": None,
            "brier_1x2": None,
            "hit_1x2": None,
            "hit_over_25": None,
            "hit_btts": None,
            "evaluated_at": None,
        }
        for p in existing_for_match:
            if p["model_version"] == model_version:
                p.update(payload)
                return True

        self.add_seed_prediction(payload)
        return True

    def get_unevaluated_finished_predictions(self) -> list[dict]:
        rows: list[dict] = []
        for pred in self.predictions:
            if pred.get("evaluated_at") is not None:
                continue
            match = self.matches.get(pred["match_id"])
            if (
                match
                and match["status"] == "FINISHED"
                and match.get("home_goals") is not None
                and match.get("away_goals") is not None
            ):
                rows.append(
                    {
                        "id": pred["id"],
                        "match_id": pred["match_id"],
                        "prob_home": pred["prob_home"],
                        "prob_draw": pred["prob_draw"],
                        "prob_away": pred["prob_away"],
                        "prob_over_25": pred["prob_over_25"],
                        "prob_btts_yes": pred["prob_btts_yes"],
                        "home_goals": match["home_goals"],
                        "away_goals": match["away_goals"],
                    }
                )
        return rows

    def save_evaluation(
        self,
        prediction_id: int,
        evaluation: dict,
        evaluated_at: datetime,
    ) -> None:
        for pred in self.predictions:
            if pred["id"] == prediction_id:
                pred.update(evaluation)
                pred["evaluated_at"] = evaluated_at.isoformat()
                pred["is_locked"] = True
                return

    def reconcile_reverted_evaluations(self) -> int:
        cleared = 0
        for pred in self.predictions:
            if pred.get("evaluated_at") is None:
                continue
            match = self.matches.get(pred["match_id"])
            if (
                match is None
                or match.get("status") != "FINISHED"
                or match.get("home_goals") is None
                or match.get("away_goals") is None
            ):
                pred["actual_outcome"] = None
                pred["brier_1x2"] = None
                pred["hit_1x2"] = None
                pred["hit_over_25"] = None
                pred["hit_btts"] = None
                pred["evaluated_at"] = None
                cleared += 1
        return cleared


def _make_training_records() -> list[MatchRecord]:
    templates = [
        ("arsenal", "chelsea", 2, 1),
        ("arsenal", "liverpool", 2, 0),
        ("chelsea", "liverpool", 1, 1),
        ("chelsea", "arsenal", 0, 2),
        ("liverpool", "arsenal", 1, 2),
        ("liverpool", "chelsea", 2, 0),
    ]
    start = date(2026, 9, 1)
    records: list[MatchRecord] = []
    for cycle in range(3):
        for idx, (h, a, hg, ag) in enumerate(templates):
            records.append(
                MatchRecord(
                    home_team=h,
                    away_team=a,
                    home_goals=hg,
                    away_goals=ag,
                    match_date=start + timedelta(days=cycle * 20 + idx * 2),
                )
            )
    return records


def _sample_match(
    match_id: int,
    league_code: str,
    utc_date: str,
    status: str,
    home_name: str = "Arsenal FC",
    away_name: str = "Chelsea FC",
    home_goals: int | None = None,
    away_goals: int | None = None,
) -> dict:
    return {
        "id": match_id,
        "league_code": league_code,
        "season": 2026,
        "matchday": 15,
        "utc_date": utc_date,
        "status": status,
        "home_team_id": 57,
        "home_team_name": home_name,
        "home_team_crest": None,
        "away_team_id": 61,
        "away_team_name": away_name,
        "away_team_crest": None,
        "home_goals": home_goals,
        "away_goals": away_goals,
    }


class FakeClient:
    def __init__(self, responses: dict[str, tuple[dict, list[dict]] | Exception]) -> None:
        self._responses = responses

    def fetch_league_matches(self, league_code: str) -> tuple[dict, list[dict]]:
        result = self._responses[league_code]
        if isinstance(result, Exception):
            raise result
        return result


def test_pipeline_locks_and_never_overwrites_started_or_finished_predictions():
    now_utc = datetime(2026, 12, 6, 12, 30, tzinfo=timezone.utc)
    store = InMemoryStore()

    # Pre-existing unlocked pre-match predictions for a FINISHED match (101) and an IN_PLAY match (102)
    store.add_seed_prediction(
        {
            "match_id": 101,
            "model_version": "dixon_coles_v1",
            "is_current": True,
            "is_locked": False,
            "calculated_at": "2026-12-05T10:00:00+00:00",
            "expected_home_goals": 1.8,
            "expected_away_goals": 1.0,
            "prob_home": 0.60,
            "prob_draw": 0.25,
            "prob_away": 0.15,
            "prob_over_15": 0.80,
            "prob_over_25": 0.60,
            "prob_over_35": 0.30,
            "prob_btts_yes": 0.55,
            "top_scores": [],
            "actual_outcome": None,
            "brier_1x2": None,
            "hit_1x2": None,
            "hit_over_25": None,
            "hit_btts": None,
            "evaluated_at": None,
        }
    )
    store.add_seed_prediction(
        {
            "match_id": 102,
            "model_version": "dixon_coles_v1",
            "is_current": True,
            "is_locked": False,
            "calculated_at": "2026-12-06T08:00:00+00:00",
            "expected_home_goals": 1.5,
            "expected_away_goals": 1.2,
            "prob_home": 0.48,
            "prob_draw": 0.27,
            "prob_away": 0.25,
            "prob_over_15": 0.75,
            "prob_over_25": 0.52,
            "prob_over_35": 0.28,
            "prob_btts_yes": 0.56,
            "top_scores": [],
            "actual_outcome": None,
            "brier_1x2": None,
            "hit_1x2": None,
            "hit_over_25": None,
            "hit_btts": None,
            "evaluated_at": None,
        }
    )

    pl_league = {"code": "PL", "name": "Premier League", "country": "England", "emblem_url": None}
    pl_matches = [
        _sample_match(101, "PL", "2026-12-05T15:00:00Z", "FINISHED", home_goals=2, away_goals=1),
        _sample_match(102, "PL", "2026-12-06T12:00:00Z", "IN_PLAY", home_goals=None, away_goals=None),
        _sample_match(103, "PL", "2026-12-08T19:00:00Z", "SCHEDULED", home_goals=None, away_goals=None),
    ]
    client = FakeClient({"PL": (pl_league, pl_matches)})

    summary = run_sync_pipeline(
        client=client,
        store=store,
        now_utc=now_utc,
        historical_loader=lambda code, seasons: _make_training_records(),
        leagues=("PL",),
    )

    assert summary["synced_leagues"] == ["PL"]
    assert summary["evaluated_count"] == 1

    pred_101 = next(p for p in store.predictions if p["match_id"] == 101)
    assert pred_101["is_locked"] is True
    assert pred_101["prob_home"] == 0.60
    assert pred_101["actual_outcome"] == "H"
    assert pred_101["brier_1x2"] == pytest.approx(0.245, abs=1e-9)
    assert pred_101["hit_1x2"] is True
    assert pred_101["hit_over_25"] is True
    assert pred_101["hit_btts"] is True
    assert pred_101["evaluated_at"] is not None

    pred_102 = next(p for p in store.predictions if p["match_id"] == 102)
    assert pred_102["is_locked"] is True
    assert pred_102["prob_home"] == 0.48
    assert pred_102["evaluated_at"] is None

    pred_103 = next(p for p in store.predictions if p["match_id"] == 103)
    assert pred_103["is_locked"] is False
    assert pred_103["is_current"] is True
    assert pred_103["model_version"] == "dixon_coles_v2"
    assert pred_103["prob_home"] + pred_103["prob_draw"] + pred_103["prob_away"] == pytest.approx(1.0, abs=1e-9)


def test_pipeline_rotates_is_current_when_upgrading_model_version():
    now_utc = datetime(2026, 12, 6, 12, 0, tzinfo=timezone.utc)
    store = InMemoryStore()

    # Old poisson_v1 prediction on upcoming match 201 (unlocked)
    store.add_seed_prediction(
        {
            "match_id": 201,
            "model_version": "poisson_v1",
            "is_current": True,
            "is_locked": False,
            "calculated_at": "2026-12-05T10:00:00+00:00",
            "expected_home_goals": 1.6,
            "expected_away_goals": 1.1,
            "prob_home": 0.50,
            "prob_draw": 0.25,
            "prob_away": 0.25,
            "prob_over_15": 0.75,
            "prob_over_25": 0.50,
            "prob_over_35": 0.25,
            "prob_btts_yes": 0.50,
            "top_scores": [],
            "actual_outcome": None,
            "brier_1x2": None,
            "hit_1x2": None,
            "hit_over_25": None,
            "hit_btts": None,
            "evaluated_at": None,
        }
    )
    # Old poisson_v1 prediction on finished match 202 (already locked & evaluated)
    store.add_seed_prediction(
        {
            "match_id": 202,
            "model_version": "poisson_v1",
            "is_current": True,
            "is_locked": True,
            "calculated_at": "2026-12-03T10:00:00+00:00",
            "expected_home_goals": 1.6,
            "expected_away_goals": 1.1,
            "prob_home": 0.50,
            "prob_draw": 0.25,
            "prob_away": 0.25,
            "prob_over_15": 0.75,
            "prob_over_25": 0.50,
            "prob_over_35": 0.25,
            "prob_btts_yes": 0.50,
            "top_scores": [],
            "actual_outcome": "H",
            "brier_1x2": 0.375,
            "hit_1x2": True,
            "hit_over_25": False,
            "hit_btts": False,
            "evaluated_at": "2026-12-04T20:00:00+00:00",
        }
    )

    pl_league = {"code": "PL", "name": "Premier League", "country": "England", "emblem_url": None}
    pl_matches = [
        _sample_match(201, "PL", "2026-12-09T19:00:00Z", "SCHEDULED"),
        _sample_match(202, "PL", "2026-12-04T15:00:00Z", "FINISHED", home_goals=1, away_goals=0),
    ]
    client = FakeClient({"PL": (pl_league, pl_matches)})

    run_sync_pipeline(
        client=client,
        store=store,
        now_utc=now_utc,
        historical_loader=lambda code, seasons: _make_training_records(),
        leagues=("PL",),
    )

    upcoming_preds = {p["model_version"]: p for p in store.predictions if p["match_id"] == 201}
    assert upcoming_preds["poisson_v1"]["is_current"] is False
    assert upcoming_preds["dixon_coles_v2"]["is_current"] is True

    finished_preds = [p for p in store.predictions if p["match_id"] == 202]
    assert len(finished_preds) == 1
    assert finished_preds[0]["model_version"] == "poisson_v1"
    assert finished_preds[0]["is_current"] is True


def test_pipeline_continues_remaining_leagues_when_one_league_fails():
    now_utc = datetime(2026, 12, 6, 12, 0, tzinfo=timezone.utc)
    store = InMemoryStore()

    responses: dict[str, tuple[dict, list[dict]] | Exception] = {
        "PL": requests.ConnectionError("PL API unreachable"),
    }
    for idx, code in enumerate(("PD", "BL1", "SA", "FL1"), start=1):
        league_row = {"code": code, "name": f"League {code}", "country": "Europe", "emblem_url": None}
        match_row = _sample_match(300 + idx, code, "2026-12-08T18:00:00Z", "SCHEDULED")
        responses[code] = (league_row, [match_row])

    client = FakeClient(responses)

    summary = run_sync_pipeline(
        client=client,
        store=store,
        now_utc=now_utc,
        historical_loader=lambda code, seasons: _make_training_records(),
    )

    assert "PL" in summary["failed_leagues"]
    assert set(summary["synced_leagues"]) == {"PD", "BL1", "SA", "FL1"}
    assert set(store.leagues.keys()) == {"PD", "BL1", "SA", "FL1"}
    predicted_match_ids = {p["match_id"] for p in store.predictions}
    assert predicted_match_ids == {301, 302, 303, 304}


def test_pipeline_merges_current_season_csv_xg_with_api_matches_without_duplicates():
    now_utc = datetime(2026, 12, 25, 12, 0, tzinfo=timezone.utc)
    assert _season_codes_to_fetch(now_utc, n_previous=2) == ["2425", "2526", "2627"]

    csv_records = [
        MatchRecord(
            home_team="arsenal",
            away_team="chelsea",
            home_goals=2,
            away_goals=1,
            match_date=date(2026, 12, 5),
            home_xg=2.10,
            away_xg=0.55,
            home_shots=15.0,
            away_shots=6.0,
            home_sot=7.0,
            away_sot=2.0,
        )
    ]
    # Same fixture from football-data.org shifted by +1 day due to UTC vs UK local time
    api_matches = [
        _sample_match(
            401,
            "PL",
            "2026-12-06T00:15:00Z",
            "FINISHED",
            home_name="Arsenal FC",
            away_name="Chelsea FC",
            home_goals=2,
            away_goals=1,
        )
    ]

    merged = _build_training_records("PL", csv_records, api_matches, now_utc)

    assert len(merged) == 1
    rec = merged[0]
    assert rec.home_team == "arsenal"
    assert rec.away_team == "chelsea"
    assert rec.home_goals == 2
    assert rec.away_goals == 1
    assert rec.home_xg == pytest.approx(2.10)
    assert rec.away_xg == pytest.approx(0.55)
    assert rec.home_sot == 7.0


def test_pipeline_clears_evaluation_if_match_reverts_from_finished_to_timed():
    now_utc = datetime(2026, 12, 12, 12, 0, tzinfo=timezone.utc)
    store = InMemoryStore()

    # Simulate Auxerre vs Toulouse: previously evaluated, then API reverted status to TIMED / None-None
    store.add_seed_prediction(
        {
            "match_id": 501,
            "model_version": "dixon_coles_v1",
            "is_current": True,
            "is_locked": True,
            "calculated_at": "2026-12-10T10:00:00+00:00",
            "expected_home_goals": 1.18,
            "expected_away_goals": 1.43,
            "prob_home": 0.31,
            "prob_draw": 0.27,
            "prob_away": 0.42,
            "prob_over_15": 0.72,
            "prob_over_25": 0.48,
            "prob_over_35": 0.25,
            "prob_btts_yes": 0.54,
            "top_scores": [],
            "actual_outcome": "D",
            "brier_1x2": 0.807,
            "hit_1x2": False,
            "hit_over_25": True,
            "hit_btts": True,
            "evaluated_at": "2026-12-11T23:00:00+00:00",
        }
    )

    fl1_league = {"code": "FL1", "name": "Ligue 1", "country": "France", "emblem_url": None}
    fl1_matches = [
        _sample_match(
            501,
            "FL1",
            "2026-12-11T19:00:00Z",
            "TIMED",
            home_name="AJ Auxerre",
            away_name="Toulouse FC",
            home_goals=None,
            away_goals=None,
        )
    ]
    client = FakeClient({"FL1": (fl1_league, fl1_matches)})

    summary = run_sync_pipeline(
        client=client,
        store=store,
        now_utc=now_utc,
        historical_loader=lambda code, seasons: _make_training_records(),
        leagues=("FL1",),
    )

    assert summary["reverted_cleared"] == 1
    pred = store.predictions[0]
    assert pred["evaluated_at"] is None
    assert pred["actual_outcome"] is None
    assert pred["brier_1x2"] is None
    assert pred["hit_1x2"] is None
    assert pred["hit_over_25"] is None
    assert pred["hit_btts"] is None


def test_pipeline_excludes_same_day_future_and_reverted_csv_rows():
    now_utc = datetime(2026, 12, 25, 12, 0, tzinfo=timezone.utc)

    # CSV contains:
    # 1) A same-day match whose kickoff is still in the future (18:00Z > 12:00Z) -> MUST NOT leak
    # 2) A yesterday match that API reverted to TIMED (None-None) -> MUST be evicted
    # 3) A same-day match that API confirms FINISHED before now_utc (09:00Z < 12:00Z) -> MUST merge with xG
    csv_records = [
        MatchRecord("arsenal", "chelsea", 3, 0, date(2026, 12, 25), home_xg=2.5, away_xg=0.3),
        MatchRecord("liverpool", "everton", 1, 1, date(2026, 12, 24), home_xg=1.4, away_xg=1.1),
        MatchRecord("manchester city", "fulham", 2, 0, date(2026, 12, 25), home_xg=2.2, away_xg=0.4),
    ]
    api_matches = [
        _sample_match(601, "PL", "2026-12-25T18:00:00Z", "TIMED", "Arsenal FC", "Chelsea FC", None, None),
        _sample_match(602, "PL", "2026-12-24T19:00:00Z", "TIMED", "Liverpool FC", "Everton FC", None, None),
        _sample_match(603, "PL", "2026-12-25T09:00:00Z", "FINISHED", "Manchester City FC", "Fulham FC", 2, 0),
    ]

    merged = _build_training_records("PL", csv_records, api_matches, now_utc)

    assert len(merged) == 1
    assert merged[0].home_team == "manchester city"
    assert merged[0].away_team == "fulham"
    assert merged[0].home_xg == pytest.approx(2.2)
    assert merged[0].away_xg == pytest.approx(0.4)
