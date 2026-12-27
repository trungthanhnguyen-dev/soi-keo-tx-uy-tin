from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pytest

from multisport.config import load_multisport_settings
from multisport.db import MultiSportSupabaseStore


class _FakeResponse:
    def __init__(self, data: list[dict[str, Any]]) -> None:
        self.data = data


class _FakeQuery:
    def __init__(self, tables: dict[str, list[dict[str, Any]]], table_name: str) -> None:
        self._tables = tables
        self._table_name = table_name
        self._op = "select"
        self._payload: Any = None
        self._on_conflict: list[str] = []
        self._filters: list[tuple[str, str, Any]] = []
        self._order_col: str | None = None
        self._range: tuple[int, int] | None = None
        self._negate = False

    @property
    def not_(self) -> _FakeQuery:
        self._negate = True
        return self

    def select(self, _cols: str) -> _FakeQuery:
        self._op = "select"
        return self

    def upsert(self, payload: Any, on_conflict: str = "") -> _FakeQuery:
        self._op = "upsert"
        self._payload = payload
        self._on_conflict = [c.strip() for c in on_conflict.split(",") if c.strip()]
        return self

    def update(self, payload: dict[str, Any]) -> _FakeQuery:
        self._op = "update"
        self._payload = payload
        return self

    def eq(self, col: str, val: Any) -> _FakeQuery:
        self._filters.append(("eq", col, val))
        return self

    def in_(self, col: str, vals: list[Any]) -> _FakeQuery:
        self._filters.append(("in", col, list(vals)))
        return self

    def is_(self, col: str, val: Any) -> _FakeQuery:
        kind = "not_is" if self._negate else "is"
        self._negate = False
        self._filters.append((kind, col, val))
        return self

    def order(self, col: str) -> _FakeQuery:
        self._order_col = col
        return self

    def range(self, start: int, end: int) -> _FakeQuery:
        self._range = (start, end)
        return self

    def _matches(self, row: dict[str, Any]) -> bool:
        for kind, col, val in self._filters:
            cell = row.get(col)
            if kind == "eq" and cell != val:
                return False
            if kind == "in" and cell not in val:
                return False
            if kind == "is" and val == "null" and cell is not None:
                return False
            if kind == "not_is" and val == "null" and cell is None:
                return False
        return True

    def execute(self) -> _FakeResponse:
        rows = self._tables.setdefault(self._table_name, [])
        if self._op == "upsert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            out: list[dict[str, Any]] = []
            for item in items:
                copy_item = dict(item)
                matched = None
                if self._on_conflict:
                    for existing in rows:
                        if all(existing.get(k) == copy_item.get(k) for k in self._on_conflict):
                            matched = existing
                            break
                if matched is not None:
                    matched.update(copy_item)
                    out.append(dict(matched))
                else:
                    if self._table_name == "sport_predictions" and "id" not in copy_item:
                        copy_item["id"] = max((int(r["id"]) for r in rows), default=0) + 1
                    rows.append(copy_item)
                    out.append(dict(copy_item))
            return _FakeResponse(out)

        if self._op == "update":
            updated: list[dict[str, Any]] = []
            for row in rows:
                if self._matches(row):
                    row.update(self._payload)
                    updated.append(dict(row))
            return _FakeResponse(updated)

        matched_rows = [dict(r) for r in rows if self._matches(r)]
        if self._order_col:
            matched_rows.sort(key=lambda r: r.get(self._order_col))
        if self._range is not None:
            start, end = self._range
            matched_rows = matched_rows[start : end + 1]
        return _FakeResponse(matched_rows)


class _FakeSupabaseClient:
    def __init__(self) -> None:
        self.tables: dict[str, list[dict[str, Any]]] = {
            "sport_leagues": [],
            "sport_matches": [],
            "sport_predictions": [],
        }

    def table(self, name: str) -> _FakeQuery:
        return _FakeQuery(self.tables, name)


def test_load_multisport_settings_does_not_require_football_api_key(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr("multisport.config.load_dotenv", lambda: None)
    monkeypatch.delenv("FOOTBALL_DATA_API_KEY", raising=False)
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test")

    settings = load_multisport_settings()
    assert settings.supabase_url == "https://example.supabase.co"
    assert settings.supabase_service_role_key == "sb_secret_test"

    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)
    with pytest.raises(RuntimeError, match="SUPABASE_SERVICE_ROLE_KEY"):
        load_multisport_settings()


def test_schema_multisport_sql_defines_tables_constraints_and_rls():
    repo_root = Path(__file__).resolve().parents[2]
    sql_path = repo_root / "supabase" / "schema_multisport.sql"
    assert sql_path.exists(), f"Missing {sql_path}"
    sql = sql_path.read_text(encoding="utf-8")

    for required in (
        "CREATE TABLE IF NOT EXISTS public.sport_leagues",
        "CREATE TABLE IF NOT EXISTS public.sport_matches",
        "CREATE TABLE IF NOT EXISTS public.sport_predictions",
        "CHECK (category IN ('sports', 'esports'))",
        "sport_predictions_match_model_unique",
        "sport_predictions_probs_sum_one",
        "idx_sport_matches_nav",
        "idx_sport_matches_status_date",
        "idx_sport_predictions_current_match",
        "idx_sport_predictions_evaluated",
        "ALTER TABLE public.sport_leagues ENABLE ROW LEVEL SECURITY",
        "ALTER TABLE public.sport_matches ENABLE ROW LEVEL SECURITY",
        "ALTER TABLE public.sport_predictions ENABLE ROW LEVEL SECURITY",
        "Allow anon read sport_leagues",
        "Allow anon read sport_matches",
        "Allow anon read sport_predictions",
    ):
        assert required in sql, f"Missing SQL clause: {required}"


def test_multisport_store_locks_rotates_evaluates_and_clears_reverted():
    fake = _FakeSupabaseClient()
    store = MultiSportSupabaseStore(
        supabase_url="https://example.supabase.co",
        service_role_key="sb_secret_test",
        client=fake,
    )

    store.upsert_league(
        {
            "code": "NBA",
            "category": "sports",
            "sport": "basketball",
            "name": "NBA",
            "short_name": "NBA",
            "region": "USA",
            "emblem_url": None,
            "display_order": 10,
            "is_active": True,
        }
    )
    store.upsert_matches(
        [
            {
                "id": "nba:1001",
                "league_code": "NBA",
                "category": "sports",
                "sport": "basketball",
                "season": 2027,
                "stage": "REGULAR",
                "utc_date": "2026-12-26T01:00:00Z",
                "status": "FINISHED",
                "neutral_site": False,
                "home_team_id": "2",
                "home_team_name": "Boston Celtics",
                "home_team_short": "BOS",
                "home_team_crest": None,
                "away_team_id": "13",
                "away_team_name": "Los Angeles Lakers",
                "away_team_short": "LAL",
                "away_team_crest": None,
                "home_score": 118,
                "away_score": 110,
                "periods": 4,
                "metadata": {},
            },
            {
                "id": "nba:1002",
                "league_code": "NBA",
                "category": "sports",
                "sport": "basketball",
                "season": 2027,
                "stage": "REGULAR",
                "utc_date": "2026-12-28T01:00:00Z",
                "status": "SCHEDULED",
                "neutral_site": False,
                "home_team_id": "2",
                "home_team_name": "Boston Celtics",
                "home_team_short": "BOS",
                "home_team_crest": None,
                "away_team_id": "13",
                "away_team_name": "Los Angeles Lakers",
                "away_team_short": "LAL",
                "away_team_crest": None,
                "home_score": None,
                "away_score": None,
                "periods": None,
                "metadata": {},
            },
            {
                "id": "lck:999",
                "league_code": "LCK",
                "category": "esports",
                "sport": "lol",
                "season": 2026,
                "stage": "REGULAR",
                "utc_date": "2026-12-26T01:00:00Z",
                "status": "IN_PLAY",
                "neutral_site": True,
                "home_team_id": "t1",
                "home_team_name": "T1",
                "home_team_short": "T1",
                "home_team_crest": None,
                "away_team_id": "geng",
                "away_team_name": "Gen.G",
                "away_team_short": "GEN",
                "away_team_crest": None,
                "home_score": None,
                "away_score": None,
                "periods": None,
                "metadata": {},
            },
        ]
    )

    now = datetime(2026, 12, 27, 12, 0, tzinfo=timezone.utc)
    base_pred = {
        "prob_home": 0.65,
        "prob_draw": None,
        "prob_away": 0.35,
        "expected_home_score": 116.5,
        "expected_away_score": 110.2,
        "markets": {"expected_margin": 6.3, "expected_total": 226.7},
    }

    # Seed unlocked pre-match predictions for nba:1001, nba:1002 (old v0), and lck:999
    assert store.upsert_upcoming_prediction("nba:1001", "nba_pace_ridge_v1", base_pred, now) is True
    assert store.upsert_upcoming_prediction("nba:1002", "nba_old_v0", base_pred, now) is True
    assert store.upsert_upcoming_prediction("lck:999", "lol_elo_v1", base_pred, now) is True

    # Locking for NBA only locks nba:1001, NOT nba:1002 (future) and NOT lck:999 (other league)
    locked = store.lock_started_predictions(now, league_code="NBA")
    assert locked == 1

    # Locked prediction must never be overwritten
    assert store.upsert_upcoming_prediction("nba:1001", "nba_pace_ridge_v1", base_pred, now) is False

    # Rotating upcoming nba:1002 to v1 sets old v0 is_current=False
    assert store.upsert_upcoming_prediction("nba:1002", "nba_pace_ridge_v1", base_pred, now) is True
    preds_1002 = {
        r["model_version"]: r
        for r in fake.tables["sport_predictions"]
        if r["match_id"] == "nba:1002"
    }
    assert preds_1002["nba_old_v0"]["is_current"] is False
    assert preds_1002["nba_pace_ridge_v1"]["is_current"] is True
    assert preds_1002["nba_pace_ridge_v1"]["prob_draw"] is None

    # Fetch unevaluated finished NBA predictions
    ready = store.get_unevaluated_finished_predictions(league_code="NBA")
    assert len(ready) == 1
    assert ready[0]["match_id"] == "nba:1001"
    assert ready[0]["home_score"] == 118 and ready[0]["away_score"] == 110

    # Save evaluation
    store.save_evaluation(
        prediction_id=ready[0]["id"],
        evaluation={
            "actual_outcome": "H",
            "brier_winner": 0.245,
            "hit_winner": True,
            "evaluation_details": {"actual_margin": 8, "margin_error": 1.7},
        },
        evaluated_at=now,
    )
    row_1001 = next(r for r in fake.tables["sport_predictions"] if r["match_id"] == "nba:1001")
    assert row_1001["evaluated_at"] is not None
    assert row_1001["actual_outcome"] == "H"

    # Reconcile does NOT clear valid FINISHED match
    assert store.reconcile_reverted_evaluations(league_code="NBA") == 0

    # Simulate match reverting to POSTPONED with cleared scores -> must clear evaluation columns
    m_1001 = next(m for m in fake.tables["sport_matches"] if m["id"] == "nba:1001")
    m_1001["status"] = "POSTPONED"
    m_1001["home_score"] = None
    m_1001["away_score"] = None

    assert store.reconcile_reverted_evaluations(league_code="NBA") == 1
    assert row_1001["evaluated_at"] is None
    assert row_1001["actual_outcome"] is None
    assert row_1001["brier_winner"] is None
    assert row_1001["hit_winner"] is None
    assert row_1001["evaluation_details"] == {}
