from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import pytest

from nba.data_source import NbaGameRecord
from nba.run import _build_nba_training_games, run_nba_sync_pipeline


class InMemoryMultiSportStore:
    """In-memory test double matching the MultiSportSupabaseStore contract."""

    def __init__(self) -> None:
        self.leagues: dict[str, dict[str, Any]] = {}
        self.matches: dict[str, dict[str, Any]] = {}
        self.predictions: list[dict[str, Any]] = []
        self._next_id = 1

    def add_seed_prediction(self, row: dict[str, Any]) -> dict[str, Any]:
        item = {"id": self._next_id, **row}
        self._next_id += 1
        self.predictions.append(item)
        return item

    def upsert_league(self, league: dict[str, Any]) -> None:
        self.leagues[league["code"]] = dict(league)

    def upsert_matches(self, matches: list[dict[str, Any]]) -> None:
        for m in matches:
            self.matches[str(m["id"])] = dict(m)

    def lock_started_predictions(
        self,
        now_utc: datetime,
        league_code: str | None = None,
    ) -> int:
        locked = 0
        for pred in self.predictions:
            if pred.get("is_locked"):
                continue
            match = self.matches.get(str(pred["match_id"]))
            if not match:
                continue
            if league_code is not None and match.get("league_code") != league_code:
                continue
            start_dt = datetime.fromisoformat(match["utc_date"].replace("Z", "+00:00"))
            if start_dt <= now_utc or match.get("status") != "SCHEDULED":
                pred["is_locked"] = True
                locked += 1
        return locked

    def upsert_upcoming_prediction(
        self,
        match_id: str,
        model_version: str,
        prediction: dict[str, Any],
        calculated_at: datetime,
    ) -> bool:
        existing = [p for p in self.predictions if p["match_id"] == match_id]
        if any(p.get("is_locked") for p in existing):
            return False

        for p in existing:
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
            "brier_winner": None,
            "hit_winner": None,
            "evaluation_details": {},
            "evaluated_at": None,
        }
        for p in existing:
            if p["model_version"] == model_version:
                p.update(payload)
                return True

        self.add_seed_prediction(payload)
        return True

    def get_unevaluated_finished_predictions(
        self,
        league_code: str | None = None,
    ) -> list[dict[str, Any]]:
        ready: list[dict[str, Any]] = []
        for pred in self.predictions:
            if pred.get("evaluated_at") is not None:
                continue
            match = self.matches.get(str(pred["match_id"]))
            if league_code is not None and (not match or match.get("league_code") != league_code):
                continue
            if (
                match
                and match.get("status") == "FINISHED"
                and match.get("home_score") is not None
                and match.get("away_score") is not None
            ):
                ready.append(
                    {
                        **pred,
                        "home_score": int(match["home_score"]),
                        "away_score": int(match["away_score"]),
                    }
                )
        return ready

    def save_evaluation(
        self,
        prediction_id: int,
        evaluation: dict[str, Any],
        evaluated_at: datetime,
    ) -> None:
        for pred in self.predictions:
            if pred["id"] == prediction_id:
                pred.update(evaluation)
                pred["evaluated_at"] = evaluated_at.isoformat()
                pred["is_locked"] = True
                return

    def reconcile_reverted_evaluations(
        self,
        league_code: str | None = None,
    ) -> int:
        cleared = 0
        for pred in self.predictions:
            if pred.get("evaluated_at") is None:
                continue
            match = self.matches.get(str(pred["match_id"]))
            if league_code is not None and match is not None and match.get("league_code") != league_code:
                continue
            if (
                match is None
                or match.get("status") != "FINISHED"
                or match.get("home_score") is None
                or match.get("away_score") is None
            ):
                pred["actual_outcome"] = None
                pred["brier_winner"] = None
                pred["hit_winner"] = None
                pred["evaluation_details"] = {}
                pred["evaluated_at"] = None
                cleared += 1
        return cleared


class FakeNbaClient:
    def __init__(self, games: list[NbaGameRecord]) -> None:
        self._games = games

    def fetch_seasons(self, seasons: list[int]) -> list[NbaGameRecord]:
        allowed = set(seasons)
        return [g for g in self._games if g.season in allowed]


def _make_training_history() -> list[NbaGameRecord]:
    teams = ["BOS", "LAL", "MIA", "DEN", "OKC", "DET"]
    records: list[NbaGameRecord] = []
    start = date(2026, 10, 22)
    gid = 100
    for cycle in range(2):
        for i, h in enumerate(teams):
            for j, a in enumerate(teams):
                if i == j:
                    continue
                gid += 1
                gd = start + timedelta(days=(gid - 100) // 2)
                hs = 118 - i * 2 + (gid % 3)
                as_ = 112 - j * 2 - (gid % 2)
                if hs == as_:
                    hs += 1
                pace = 99.0 + (i - j) * 0.5
                records.append(
                    NbaGameRecord(
                        game_id=gid,
                        match_id=f"nba:{gid}",
                        season=2027,
                        stage="REGULAR",
                        utc_date=f"{gd.isoformat()}T01:00:00Z",
                        game_date=gd,
                        status="FINISHED",
                        neutral_site=False,
                        home_team=h,
                        away_team=a,
                        home_team_id=str(i),
                        home_team_name=h,
                        home_team_crest=None,
                        away_team_id=str(j),
                        away_team_name=a,
                        away_team_crest=None,
                        home_score=hs,
                        away_score=as_,
                        periods=4,
                        game_poss=pace,
                        pace_48=pace,
                        home_ortg=100.0 * hs / pace,
                        away_ortg=100.0 * as_ / pace,
                        home_rest_days=1,
                        away_rest_days=1,
                        home_b2b=False,
                        away_b2b=False,
                    )
                )
    return records


def _fixture(
    gid: int,
    utc_date: str,
    status: str,
    home: str = "BOS",
    away: str = "LAL",
    hs: int | None = None,
    as_: int | None = None,
) -> NbaGameRecord:
    gd = date.fromisoformat(utc_date[:10])
    return NbaGameRecord(
        game_id=gid,
        match_id=f"nba:{gid}",
        season=2027,
        stage="REGULAR",
        utc_date=utc_date,
        game_date=gd,
        status=status,
        neutral_site=False,
        home_team=home,
        away_team=away,
        home_team_id="2",
        home_team_name=home,
        home_team_crest=None,
        away_team_id="13",
        away_team_name=away,
        away_team_crest=None,
        home_score=hs,
        away_score=as_,
        periods=4 if status == "FINISHED" else None,
        game_poss=99.0 if status == "FINISHED" else None,
        pace_48=99.0 if status == "FINISHED" else None,
        home_ortg=(100.0 * hs / 99.0) if (status == "FINISHED" and hs) else None,
        away_ortg=(100.0 * as_ / 99.0) if (status == "FINISHED" and as_) else None,
        home_rest_days=2,
        away_rest_days=0,
        home_b2b=False,
        away_b2b=True,
    )


def test_nba_pipeline_locks_evaluates_predicts_within_14_day_horizon_and_never_overwrites_locked():
    now = datetime(2026, 12, 27, 13, 30, tzinfo=timezone.utc)
    store = InMemoryMultiSportStore()

    # Seed pre-match predictions for nba:5001 (just finished) and nba:5002 (currently live)
    store.add_seed_prediction(
        {
            "match_id": "nba:5001",
            "model_version": "nba_pace_ridge_v1",
            "is_current": True,
            "is_locked": False,
            "calculated_at": "2026-12-25T13:30:00+00:00",
            "prob_home": 0.70,
            "prob_draw": None,
            "prob_away": 0.30,
            "expected_home_score": 117.0,
            "expected_away_score": 111.0,
            "markets": {"expected_margin": 6.0, "expected_total": 228.0},
            "actual_outcome": None,
            "brier_winner": None,
            "hit_winner": None,
            "evaluation_details": {},
            "evaluated_at": None,
        }
    )
    store.add_seed_prediction(
        {
            "match_id": "nba:5002",
            "model_version": "nba_pace_ridge_v1",
            "is_current": True,
            "is_locked": False,
            "calculated_at": "2026-12-27T00:00:00+00:00",
            "prob_home": 0.58,
            "prob_draw": None,
            "prob_away": 0.42,
            "expected_home_score": 114.0,
            "expected_away_score": 111.0,
            "markets": {"expected_margin": 3.0, "expected_total": 225.0},
            "actual_outcome": None,
            "brier_winner": None,
            "hit_winner": None,
            "evaluation_details": {},
            "evaluated_at": None,
        }
    )

    games = _make_training_history() + [
        _fixture(5001, "2026-12-26T01:00:00Z", "FINISHED", "BOS", "LAL", hs=120, as_=112),
        _fixture(5002, "2026-12-27T13:00:00Z", "IN_PLAY", "MIA", "DEN", hs=55, as_=51),
        _fixture(5003, "2026-12-29T00:30:00Z", "SCHEDULED", "BOS", "DET"),
        _fixture(5004, "2027-01-16T00:30:00Z", "SCHEDULED", "OKC", "LAL"),  # 20 days away > 14d
    ]

    summary = run_nba_sync_pipeline(
        client=FakeNbaClient(games),
        store=store,
        now_utc=now,
        upcoming_horizon_days=14,
    )

    assert "NBA" in store.leagues
    assert summary["evaluated_count"] == 1
    assert summary["predictions_written"] == 1

    pred_5001 = next(p for p in store.predictions if p["match_id"] == "nba:5001")
    assert pred_5001["is_locked"] is True
    assert pred_5001["actual_outcome"] == "H"
    assert pred_5001["brier_winner"] == pytest.approx(0.18, abs=1e-9)
    assert pred_5001["hit_winner"] is True
    assert pred_5001["evaluation_details"]["margin_error"] == pytest.approx(2.0, abs=1e-6)

    pred_5002 = next(p for p in store.predictions if p["match_id"] == "nba:5002")
    assert pred_5002["is_locked"] is True
    assert pred_5002["prob_home"] == 0.58
    assert pred_5002["evaluated_at"] is None

    pred_5003 = next(p for p in store.predictions if p["match_id"] == "nba:5003")
    assert pred_5003["model_version"] == "nba_pace_ridge_v1"
    assert pred_5003["is_locked"] is False
    assert pred_5003["prob_draw"] is None
    assert len(pred_5003["markets"]["spread"]["lines"]) == 5
    assert len(pred_5003["markets"]["total"]["lines"]) == 5

    assert not any(p["match_id"] == "nba:5004" for p in store.predictions)


def test_nba_pipeline_blocks_future_and_unplayed_games_from_training():
    now = datetime(2026, 12, 27, 13, 30, tzinfo=timezone.utc)
    future_corrupt = _fixture(7001, "2026-12-27T20:00:00Z", "FINISHED", "BOS", "LAL", hs=120, as_=100)
    equal_corrupt = _fixture(7002, "2026-12-25T01:00:00Z", "FINISHED", "MIA", "DEN", hs=100, as_=100)
    valid_past = _fixture(7003, "2026-12-25T02:00:00Z", "FINISHED", "OKC", "DET", hs=115, as_=105)

    filtered = _build_nba_training_games([future_corrupt, equal_corrupt, valid_past], now)
    assert [g.game_id for g in filtered] == [7003]

    # Pipeline must also skip evaluating an equal-score corrupted game without crashing
    store = InMemoryMultiSportStore()
    store.add_seed_prediction(
        {
            "match_id": "nba:7002",
            "model_version": "nba_pace_ridge_v1",
            "is_current": True,
            "is_locked": True,
            "calculated_at": "2026-12-24T13:30:00+00:00",
            "prob_home": 0.55,
            "prob_draw": None,
            "prob_away": 0.45,
            "expected_home_score": 110.0,
            "expected_away_score": 108.0,
            "markets": {},
            "actual_outcome": None,
            "brier_winner": None,
            "hit_winner": None,
            "evaluation_details": {},
            "evaluated_at": None,
        }
    )
    summary = run_nba_sync_pipeline(
        client=FakeNbaClient(_make_training_history() + [equal_corrupt]),
        store=store,
        now_utc=now,
    )
    assert summary["evaluated_count"] == 0
    assert store.predictions[0]["evaluated_at"] is None


def test_nba_pipeline_rotates_is_current_and_reconciles_reverted_matches():
    now = datetime(2026, 12, 27, 13, 30, tzinfo=timezone.utc)
    store = InMemoryMultiSportStore()

    # Old baseline prediction on upcoming nba:6001
    store.add_seed_prediction(
        {
            "match_id": "nba:6001",
            "model_version": "nba_baseline_v0",
            "is_current": True,
            "is_locked": False,
            "calculated_at": "2026-12-26T00:00:00+00:00",
            "prob_home": 0.52,
            "prob_draw": None,
            "prob_away": 0.48,
            "expected_home_score": 110.0,
            "expected_away_score": 109.0,
            "markets": {},
            "actual_outcome": None,
            "brier_winner": None,
            "hit_winner": None,
            "evaluation_details": {},
            "evaluated_at": None,
        }
    )
    # Previously evaluated prediction on nba:6002 that now reverted to POSTPONED
    store.add_seed_prediction(
        {
            "match_id": "nba:6002",
            "model_version": "nba_pace_ridge_v1",
            "is_current": True,
            "is_locked": True,
            "calculated_at": "2026-12-25T00:00:00+00:00",
            "prob_home": 0.60,
            "prob_draw": None,
            "prob_away": 0.40,
            "expected_home_score": 115.0,
            "expected_away_score": 110.0,
            "markets": {},
            "actual_outcome": "H",
            "brier_winner": 0.32,
            "hit_winner": True,
            "evaluation_details": {"actual_margin": 5},
            "evaluated_at": "2026-12-26T13:30:00+00:00",
        }
    )

    games = _make_training_history() + [
        _fixture(6001, "2026-12-29T00:30:00Z", "SCHEDULED", "BOS", "MIA"),
        _fixture(6002, "2026-12-26T01:00:00Z", "POSTPONED", "LAL", "DEN", hs=None, as_=None),
    ]

    summary = run_nba_sync_pipeline(client=FakeNbaClient(games), store=store, now_utc=now)

    assert summary["reverted_cleared"] == 1
    preds_6001 = {p["model_version"]: p for p in store.predictions if p["match_id"] == "nba:6001"}
    assert preds_6001["nba_baseline_v0"]["is_current"] is False
    assert preds_6001["nba_pace_ridge_v1"]["is_current"] is True

    pred_6002 = next(p for p in store.predictions if p["match_id"] == "nba:6002")
    assert pred_6002["evaluated_at"] is None
    assert pred_6002["actual_outcome"] is None
    assert pred_6002["evaluation_details"] == {}


def test_sync_nba_workflow_uses_only_supabase_secrets():
    repo_root = Path(__file__).resolve().parents[2]
    wf_path = repo_root / ".github" / "workflows" / "sync-nba.yml"
    assert wf_path.exists(), f"Missing {wf_path}"
    text = wf_path.read_text(encoding="utf-8")

    assert "pytest -v" in text
    assert "python -m nba.run" in text
    assert "0 0 * * *" in text
    assert "30 13 * * *" in text
    assert "workflow_dispatch" in text
    assert "SUPABASE_URL" in text
    assert "SUPABASE_SERVICE_ROLE_KEY" in text
    assert "FOOTBALL_DATA_API_KEY" not in text


def test_nba_pipeline_handles_offseason_unpublished_schedule_gracefully_and_raises_midseason():
    store = InMemoryMultiSportStore()
    prior_season_only = FakeNbaClient(_make_training_history())  # only season 2027 games

    # August 2027 -> current_nba_season is 2028, schedule CSV not published yet -> graceful no-op
    aug_now = datetime(2027, 8, 10, 13, 30, tzinfo=timezone.utc)
    summary = run_nba_sync_pipeline(client=prior_season_only, store=store, now_utc=aug_now)
    assert summary["status"] == "awaiting_schedule"
    assert summary["season"] == 2028
    assert summary["matches_synced"] == 0
    assert "NBA" in store.leagues

    # Mid-season December 2026 with empty season 2027 -> real outage must still raise RuntimeError
    dec_now = datetime(2026, 12, 27, 13, 30, tzinfo=timezone.utc)
    with pytest.raises(RuntimeError, match="No NBA games fetched"):
        run_nba_sync_pipeline(client=FakeNbaClient([]), store=store, now_utc=dec_now)

