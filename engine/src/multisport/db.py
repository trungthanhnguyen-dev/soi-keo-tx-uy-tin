"""Shared Supabase persistence layer for sport_leagues, sport_matches, and sport_predictions."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from supabase import create_client


def _parse_utc(iso_str: str) -> datetime:
    dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _chunks(items: list[Any], size: int = 200) -> list[list[Any]]:
    return [items[i : i + size] for i in range(0, len(items), size)]


class MultiSportSupabaseStore:
    """Read/write wrapper around sport_leagues, sport_matches, and sport_predictions."""

    def __init__(
        self,
        supabase_url: str,
        service_role_key: str,
        client: Any | None = None,
    ) -> None:
        if client is not None:
            self._client = client
            return
        if not supabase_url or not service_role_key:
            raise ValueError("supabase_url and service_role_key are required.")
        self._client = create_client(supabase_url, service_role_key)

    def _select_all_predictions(
        self,
        columns: str,
        *,
        is_locked: bool | None = None,
        evaluated_is_null: bool | None = None,
    ) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        page_size = 1000
        offset = 0
        while True:
            query = self._client.table("sport_predictions").select(columns)
            if is_locked is not None:
                query = query.eq("is_locked", is_locked)
            if evaluated_is_null is True:
                query = query.is_("evaluated_at", "null")
            elif evaluated_is_null is False:
                query = query.not_.is_("evaluated_at", "null")
            resp = query.order("id").range(offset, offset + page_size - 1).execute()
            batch = resp.data or []
            rows.extend(batch)
            if len(batch) < page_size:
                break
            offset += page_size
        return rows

    def _fetch_matches_by_ids(
        self,
        match_ids: list[str],
        columns: str,
        league_code: str | None = None,
    ) -> dict[str, dict[str, Any]]:
        matches_by_id: dict[str, dict[str, Any]] = {}
        for batch in _chunks(match_ids, size=200):
            query = (
                self._client.table("sport_matches")
                .select(columns)
                .in_("id", batch)
            )
            if league_code is not None:
                query = query.eq("league_code", league_code)
            resp = query.execute()
            for row in resp.data or []:
                matches_by_id[str(row["id"])] = row
        return matches_by_id

    def upsert_league(self, league: dict[str, Any]) -> None:
        self._client.table("sport_leagues").upsert(league, on_conflict="code").execute()

    def upsert_matches(self, matches: list[dict[str, Any]]) -> None:
        if not matches:
            return
        now_iso = datetime.now(timezone.utc).isoformat()
        enriched = [{**m, "updated_at": now_iso} for m in matches]
        for batch in _chunks(enriched, size=200):
            self._client.table("sport_matches").upsert(batch, on_conflict="id").execute()

    def lock_started_predictions(
        self,
        now_utc: datetime,
        league_code: str | None = None,
    ) -> int:
        """Lock unlocked predictions whose match has started or left SCHEDULED."""
        unlocked = self._select_all_predictions("id, match_id", is_locked=False)
        if not unlocked:
            return 0

        match_ids = sorted({str(row["match_id"]) for row in unlocked})
        matches_by_id = self._fetch_matches_by_ids(
            match_ids,
            "id, league_code, utc_date, status",
            league_code=league_code,
        )

        ids_to_lock: list[int] = []
        for pred in unlocked:
            match = matches_by_id.get(str(pred["match_id"]))
            if not match:
                continue
            start_dt = _parse_utc(match["utc_date"])
            if start_dt <= now_utc or match.get("status") != "SCHEDULED":
                ids_to_lock.append(int(pred["id"]))

        for batch in _chunks(ids_to_lock, size=200):
            (
                self._client.table("sport_predictions")
                .update({"is_locked": True})
                .in_("id", batch)
                .execute()
            )
        return len(ids_to_lock)

    def upsert_upcoming_prediction(
        self,
        match_id: str,
        model_version: str,
        prediction: dict[str, Any],
        calculated_at: datetime,
    ) -> bool:
        """Write an upcoming prediction unless locked; rotate prior unlocked model_version."""
        existing_resp = (
            self._client.table("sport_predictions")
            .select("id, model_version, is_locked, is_current")
            .eq("match_id", str(match_id))
            .execute()
        )
        existing = existing_resp.data or []
        if any(bool(row.get("is_locked")) for row in existing):
            return False

        old_current_ids = [
            int(row["id"])
            for row in existing
            if row.get("model_version") != model_version
            and bool(row.get("is_current"))
            and not bool(row.get("is_locked"))
        ]
        if old_current_ids:
            (
                self._client.table("sport_predictions")
                .update({"is_current": False})
                .in_("id", old_current_ids)
                .execute()
            )

        prob_draw = prediction.get("prob_draw")
        exp_home = prediction.get("expected_home_score")
        exp_away = prediction.get("expected_away_score")
        row_payload = {
            "match_id": str(match_id),
            "model_version": model_version,
            "is_current": True,
            "is_locked": False,
            "calculated_at": calculated_at.isoformat(),
            "prob_home": float(prediction["prob_home"]),
            "prob_draw": float(prob_draw) if prob_draw is not None else None,
            "prob_away": float(prediction["prob_away"]),
            "expected_home_score": float(exp_home) if exp_home is not None else None,
            "expected_away_score": float(exp_away) if exp_away is not None else None,
            "markets": prediction.get("markets") or {},
        }
        (
            self._client.table("sport_predictions")
            .upsert(row_payload, on_conflict="match_id,model_version")
            .execute()
        )
        return True

    def get_unevaluated_finished_predictions(
        self,
        league_code: str | None = None,
    ) -> list[dict[str, Any]]:
        """Return unevaluated predictions paired with final scores of FINISHED matches."""
        pending = self._select_all_predictions(
            "id, match_id, prob_home, prob_draw, prob_away, expected_home_score, expected_away_score, markets",
            evaluated_is_null=True,
        )
        if not pending:
            return []

        match_ids = sorted({str(row["match_id"]) for row in pending})
        matches_by_id = self._fetch_matches_by_ids(
            match_ids,
            "id, league_code, status, home_score, away_score",
            league_code=league_code,
        )

        ready: list[dict[str, Any]] = []
        for pred in pending:
            match = matches_by_id.get(str(pred["match_id"]))
            if (
                match
                and match.get("status") == "FINISHED"
                and match.get("home_score") is not None
                and match.get("away_score") is not None
            ):
                ready.append(
                    {
                        "id": int(pred["id"]),
                        "match_id": str(pred["match_id"]),
                        "prob_home": float(pred["prob_home"]),
                        "prob_draw": float(pred["prob_draw"]) if pred.get("prob_draw") is not None else None,
                        "prob_away": float(pred["prob_away"]),
                        "expected_home_score": (
                            float(pred["expected_home_score"])
                            if pred.get("expected_home_score") is not None
                            else None
                        ),
                        "expected_away_score": (
                            float(pred["expected_away_score"])
                            if pred.get("expected_away_score") is not None
                            else None
                        ),
                        "markets": pred.get("markets") or {},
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
        """Persist post-match outcome, Brier score, hit flag, and details; enforce is_locked."""
        payload = {
            "actual_outcome": evaluation["actual_outcome"],
            "brier_winner": float(evaluation["brier_winner"]),
            "hit_winner": bool(evaluation["hit_winner"]),
            "evaluation_details": evaluation.get("evaluation_details") or {},
            "evaluated_at": evaluated_at.isoformat(),
            "is_locked": True,
        }
        (
            self._client.table("sport_predictions")
            .update(payload)
            .eq("id", int(prediction_id))
            .execute()
        )

    def reconcile_reverted_evaluations(
        self,
        league_code: str | None = None,
    ) -> int:
        """Clear evaluation columns if a previously evaluated match reverted from FINISHED."""
        evaluated = self._select_all_predictions("id, match_id", evaluated_is_null=False)
        if not evaluated:
            return 0

        match_ids = sorted({str(row["match_id"]) for row in evaluated})
        matches_by_id = self._fetch_matches_by_ids(
            match_ids,
            "id, league_code, status, home_score, away_score",
            league_code=None,
        )

        ids_to_clear: list[int] = []
        for pred in evaluated:
            match = matches_by_id.get(str(pred["match_id"]))
            if league_code is not None and match is not None and match.get("league_code") != league_code:
                continue
            if (
                match is None
                or match.get("status") != "FINISHED"
                or match.get("home_score") is None
                or match.get("away_score") is None
            ):
                ids_to_clear.append(int(pred["id"]))

        reset_payload = {
            "actual_outcome": None,
            "brier_winner": None,
            "hit_winner": None,
            "evaluation_details": {},
            "evaluated_at": None,
        }
        for batch in _chunks(ids_to_clear, size=200):
            (
                self._client.table("sport_predictions")
                .update(reset_payload)
                .in_("id", batch)
                .execute()
            )
        return len(ids_to_clear)
