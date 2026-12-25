"""Supabase Postgres persistence layer for leagues, matches, and predictions."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from supabase import Client, create_client


def _parse_utc(iso_str: str) -> datetime:
    dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _chunks(items: list[Any], size: int = 200) -> list[list[Any]]:
    return [items[i : i + size] for i in range(0, len(items), size)]


class SupabaseStore:
    """Read/write wrapper around the 3 shared Supabase tables using service_role/secret key."""

    def __init__(self, supabase_url: str, service_role_key: str) -> None:
        if not supabase_url or not service_role_key:
            raise ValueError("supabase_url and service_role_key are required.")
        self._client: Client = create_client(supabase_url, service_role_key)

    def upsert_league(self, league: dict[str, Any]) -> None:
        self._client.table("leagues").upsert(league, on_conflict="code").execute()

    def upsert_matches(self, matches: list[dict[str, Any]]) -> None:
        if not matches:
            return
        now_iso = datetime.now(timezone.utc).isoformat()
        enriched = [{**m, "updated_at": now_iso} for m in matches]
        for batch in _chunks(enriched, size=200):
            self._client.table("matches").upsert(batch, on_conflict="id").execute()

    def lock_started_predictions(self, now_utc: datetime) -> int:
        """Lock every unlocked prediction whose match has kicked off or left SCHEDULED/TIMED."""
        pred_resp = (
            self._client.table("predictions")
            .select("id, match_id")
            .eq("is_locked", False)
            .execute()
        )
        unlocked = pred_resp.data or []
        if not unlocked:
            return 0

        match_ids = sorted({int(row["match_id"]) for row in unlocked})
        matches_by_id: dict[int, dict[str, Any]] = {}
        for batch in _chunks(match_ids, size=200):
            m_resp = (
                self._client.table("matches")
                .select("id, utc_date, status")
                .in_("id", batch)
                .execute()
            )
            for row in m_resp.data or []:
                matches_by_id[int(row["id"])] = row

        ids_to_lock: list[int] = []
        for pred in unlocked:
            match = matches_by_id.get(int(pred["match_id"]))
            if not match:
                continue
            kickoff = _parse_utc(match["utc_date"])
            if kickoff <= now_utc or match["status"] not in ("SCHEDULED", "TIMED"):
                ids_to_lock.append(int(pred["id"]))

        for batch in _chunks(ids_to_lock, size=200):
            (
                self._client.table("predictions")
                .update({"is_locked": True})
                .in_("id", batch)
                .execute()
            )

        return len(ids_to_lock)

    def upsert_upcoming_prediction(
        self,
        match_id: int,
        model_version: str,
        prediction: dict[str, Any],
        calculated_at: datetime,
    ) -> bool:
        """Write an upcoming prediction unless locked; rotate old model_version is_current."""
        existing_resp = (
            self._client.table("predictions")
            .select("id, model_version, is_locked, is_current")
            .eq("match_id", match_id)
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
                self._client.table("predictions")
                .update({"is_current": False})
                .in_("id", old_current_ids)
                .execute()
            )

        row_payload = {
            "match_id": int(match_id),
            "model_version": model_version,
            "is_current": True,
            "is_locked": False,
            "calculated_at": calculated_at.isoformat(),
            "expected_home_goals": float(prediction["expected_home_goals"]),
            "expected_away_goals": float(prediction["expected_away_goals"]),
            "prob_home": float(prediction["prob_home"]),
            "prob_draw": float(prediction["prob_draw"]),
            "prob_away": float(prediction["prob_away"]),
            "prob_over_15": float(prediction["prob_over_15"]),
            "prob_over_25": float(prediction["prob_over_25"]),
            "prob_over_35": float(prediction["prob_over_35"]),
            "prob_btts_yes": float(prediction["prob_btts_yes"]),
            "top_scores": prediction["top_scores"],
        }
        (
            self._client.table("predictions")
            .upsert(row_payload, on_conflict="match_id,model_version")
            .execute()
        )
        return True

    def get_unevaluated_finished_predictions(self) -> list[dict[str, Any]]:
        """Return unevaluated predictions paired with final scores of FINISHED matches."""
        pred_resp = (
            self._client.table("predictions")
            .select("id, match_id, prob_home, prob_draw, prob_away, prob_over_25, prob_btts_yes")
            .is_("evaluated_at", "null")
            .execute()
        )
        pending = pred_resp.data or []
        if not pending:
            return []

        match_ids = sorted({int(row["match_id"]) for row in pending})
        matches_by_id: dict[int, dict[str, Any]] = {}
        for batch in _chunks(match_ids, size=200):
            m_resp = (
                self._client.table("matches")
                .select("id, status, home_goals, away_goals")
                .in_("id", batch)
                .execute()
            )
            for row in m_resp.data or []:
                matches_by_id[int(row["id"])] = row

        ready: list[dict[str, Any]] = []
        for pred in pending:
            match = matches_by_id.get(int(pred["match_id"]))
            if (
                match
                and match.get("status") == "FINISHED"
                and match.get("home_goals") is not None
                and match.get("away_goals") is not None
            ):
                ready.append(
                    {
                        "id": int(pred["id"]),
                        "match_id": int(pred["match_id"]),
                        "prob_home": float(pred["prob_home"]),
                        "prob_draw": float(pred["prob_draw"]),
                        "prob_away": float(pred["prob_away"]),
                        "prob_over_25": float(pred["prob_over_25"]),
                        "prob_btts_yes": float(pred["prob_btts_yes"]),
                        "home_goals": int(match["home_goals"]),
                        "away_goals": int(match["away_goals"]),
                    }
                )
        return ready

    def save_evaluation(
        self,
        prediction_id: int,
        evaluation: dict[str, Any],
        evaluated_at: datetime,
    ) -> None:
        """Persist post-match Brier score and hit flags, enforcing is_locked=True."""
        payload = {
            "actual_outcome": evaluation["actual_outcome"],
            "brier_1x2": float(evaluation["brier_1x2"]),
            "hit_1x2": bool(evaluation["hit_1x2"]),
            "hit_over_25": bool(evaluation["hit_over_25"]),
            "hit_btts": bool(evaluation["hit_btts"]),
            "evaluated_at": evaluated_at.isoformat(),
            "is_locked": True,
        }
        self._client.table("predictions").update(payload).eq("id", int(prediction_id)).execute()

    def reconcile_reverted_evaluations(self) -> int:
        """Clear evaluation columns if a previously evaluated match reverted from FINISHED."""
        evaluated: list[dict[str, Any]] = []
        page_size = 1000
        offset = 0
        while True:
            resp = (
                self._client.table("predictions")
                .select("id, match_id")
                .not_.is_("evaluated_at", "null")
                .order("id")
                .range(offset, offset + page_size - 1)
                .execute()
            )
            batch = resp.data or []
            evaluated.extend(batch)
            if len(batch) < page_size:
                break
            offset += page_size

        if not evaluated:
            return 0

        match_ids = sorted({int(row["match_id"]) for row in evaluated})
        matches_by_id: dict[int, dict[str, Any]] = {}
        for batch in _chunks(match_ids, size=200):
            m_resp = (
                self._client.table("matches")
                .select("id, status, home_goals, away_goals")
                .in_("id", batch)
                .execute()
            )
            for row in m_resp.data or []:
                matches_by_id[int(row["id"])] = row

        ids_to_clear: list[int] = []
        for pred in evaluated:
            match = matches_by_id.get(int(pred["match_id"]))
            if (
                match is None
                or match.get("status") != "FINISHED"
                or match.get("home_goals") is None
                or match.get("away_goals") is None
            ):
                ids_to_clear.append(int(pred["id"]))

        reset_payload = {
            "actual_outcome": None,
            "brier_1x2": None,
            "hit_1x2": None,
            "hit_over_25": None,
            "hit_btts": None,
            "evaluated_at": None,
        }
        for batch in _chunks(ids_to_clear, size=200):
            (
                self._client.table("predictions")
                .update(reset_payload)
                .in_("id", batch)
                .execute()
            )

        return len(ids_to_clear)
