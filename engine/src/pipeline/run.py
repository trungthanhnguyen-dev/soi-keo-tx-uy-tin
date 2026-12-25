"""End-to-end daily sync pipeline: fetch fixtures, lock past predictions, evaluate, predict."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from datetime import date, datetime, timedelta, timezone
import logging
import sys
from typing import Any

from config import TOP_5_LEAGUES, load_settings
from data.football_data_org import FootballDataOrgClient
from data.historical_csv import fetch_historical_csv_matches
from data.team_mapping import normalize_team_name
from model.dixon_coles import DixonColesModel
from model.evaluator import evaluate_prediction
from model.markets import MatchRecord
from pipeline.db import SupabaseStore

logger = logging.getLogger(__name__)

MIN_TRAINING_MATCHES = 5


def _parse_utc(iso_str: str) -> datetime:
    dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _season_codes_to_fetch(now_utc: datetime, n_previous: int = 2) -> list[str]:
    """Return football-data.co.uk season codes for prior seasons plus the current season."""
    current_start = now_utc.year if now_utc.month >= 7 else now_utc.year - 1
    codes: list[str] = []
    for offset in range(n_previous, -1, -1):
        start_y = current_start - offset
        end_y = start_y + 1
        codes.append(f"{start_y % 100:02d}{end_y % 100:02d}")
    return codes


def _build_training_records(
    league_code: str,
    historical_records: list[MatchRecord],
    current_matches: list[dict[str, Any]],
    now_utc: datetime,
) -> list[MatchRecord]:
    """Combine CSV records (with xG/shots) and API finished matches without duplicates or leakage."""
    by_key: dict[tuple, MatchRecord] = {}
    same_day_csv: dict[tuple, MatchRecord] = {}
    today_utc = now_utc.date()

    for rec in historical_records:
        key = (rec.match_date, rec.home_team, rec.away_team)
        if rec.match_date < today_utc:
            by_key[key] = rec
        elif rec.match_date == today_utc:
            same_day_csv[key] = rec

    finished_api: list[tuple[date, str, str, int, int]] = []
    for m in current_matches:
        home_norm = normalize_team_name(m["home_team_name"], league_code)
        away_norm = normalize_team_name(m["away_team_name"], league_code)
        if not home_norm or not away_norm:
            continue
        kickoff = _parse_utc(m["utc_date"])
        api_date = kickoff.date()
        hg = m.get("home_goals")
        ag = m.get("away_goals")
        is_verified_finished = (
            m.get("status") == "FINISHED"
            and hg is not None
            and ag is not None
            and kickoff < now_utc
        )
        if not is_verified_finished:
            for delta_days in (0, -1, 1):
                evict_key = (api_date + timedelta(days=delta_days), home_norm, away_norm)
                by_key.pop(evict_key, None)
                same_day_csv.pop(evict_key, None)
            continue
        finished_api.append((api_date, home_norm, away_norm, int(hg), int(ag)))

    for api_date, home_norm, away_norm, hg, ag in finished_api:
        existing: MatchRecord | None = None
        for delta_days in (0, -1, 1):
            candidate = (api_date + timedelta(days=delta_days), home_norm, away_norm)
            if candidate in by_key:
                existing = by_key.pop(candidate)
                break
            if candidate in same_day_csv:
                existing = same_day_csv.pop(candidate)
                break

        if existing is not None:
            rec = MatchRecord(
                home_team=home_norm,
                away_team=away_norm,
                home_goals=hg,
                away_goals=ag,
                match_date=api_date,
                home_xg=existing.home_xg,
                away_xg=existing.away_xg,
                home_shots=existing.home_shots,
                away_shots=existing.away_shots,
                home_sot=existing.home_sot,
                away_sot=existing.away_sot,
            )
        else:
            rec = MatchRecord(
                home_team=home_norm,
                away_team=away_norm,
                home_goals=hg,
                away_goals=ag,
                match_date=api_date,
            )
        by_key[(rec.match_date, rec.home_team, rec.away_team)] = rec

    return sorted(by_key.values(), key=lambda r: r.match_date)


def run_sync_pipeline(
    client: Any,
    store: Any,
    now_utc: datetime | None = None,
    historical_loader: Callable[[str, list[str]], list[MatchRecord]] = fetch_historical_csv_matches,
    leagues: Sequence[str] = TOP_5_LEAGUES,
    upcoming_horizon_days: int | None = 21,
) -> dict[str, Any]:
    """Sync leagues/matches, lock started predictions, evaluate finished ones, predict upcoming."""
    now = now_utc.astimezone(timezone.utc) if now_utc is not None else datetime.now(timezone.utc)
    season_codes = _season_codes_to_fetch(now, n_previous=2)
    horizon_end = (
        now + timedelta(days=upcoming_horizon_days) if upcoming_horizon_days is not None else None
    )

    synced_leagues: list[str] = []
    failed_leagues: dict[str, str] = {}
    matches_synced = 0
    locked_count = 0
    predictions_written = 0

    for league_code in leagues:
        try:
            league_row, match_rows = client.fetch_league_matches(league_code)
            store.upsert_league(league_row)
            store.upsert_matches(match_rows)
            matches_synced += len(match_rows)

            # Lock any match that has already kicked off before generating new predictions
            locked_count += store.lock_started_predictions(now)

            historical = historical_loader(league_code, season_codes)
            train_records = _build_training_records(league_code, historical, match_rows, now)

            if len(train_records) < MIN_TRAINING_MATCHES:
                logger.warning(
                    "[%s] Only %d finished training matches (< %d); skipping predictions.",
                    league_code,
                    len(train_records),
                    MIN_TRAINING_MATCHES,
                )
            else:
                model = DixonColesModel().fit(train_records, reference_date=now.date())
                for m in match_rows:
                    if m.get("status") not in ("SCHEDULED", "TIMED"):
                        continue
                    kickoff = _parse_utc(m["utc_date"])
                    if kickoff <= now:
                        continue
                    if horizon_end is not None and kickoff > horizon_end:
                        continue

                    home_norm = normalize_team_name(m["home_team_name"], league_code)
                    away_norm = normalize_team_name(m["away_team_name"], league_code)
                    pred = model.predict_match(home_norm, away_norm)
                    wrote = store.upsert_upcoming_prediction(
                        match_id=int(m["id"]),
                        model_version=model.model_version,
                        prediction=pred,
                        calculated_at=now,
                    )
                    if wrote:
                        predictions_written += 1

            synced_leagues.append(league_code)
            logger.info("[%s] Synced %d matches successfully.", league_code, len(match_rows))
        except Exception as exc:  # noqa: BLE001
            failed_leagues[league_code] = str(exc)
            logger.error("[%s] Failed to sync league: %s", league_code, exc)

    # Final lock sweep + reconcile reverted matches + post-match evaluation
    locked_count += store.lock_started_predictions(now)
    reverted_cleared = store.reconcile_reverted_evaluations()
    evaluated_count = 0
    for row in store.get_unevaluated_finished_predictions():
        evaluation = evaluate_prediction(
            row,
            home_goals=int(row["home_goals"]),
            away_goals=int(row["away_goals"]),
        )
        store.save_evaluation(
            prediction_id=int(row["id"]),
            evaluation=evaluation,
            evaluated_at=now,
        )
        evaluated_count += 1

    return {
        "synced_leagues": synced_leagues,
        "failed_leagues": failed_leagues,
        "matches_synced": matches_synced,
        "locked_count": locked_count,
        "predictions_written": predictions_written,
        "evaluated_count": evaluated_count,
        "reverted_cleared": reverted_cleared,
    }


def main() -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(message)s",
    )
    settings = load_settings()
    client = FootballDataOrgClient(api_key=settings.football_data_api_key)
    store = SupabaseStore(
        supabase_url=settings.supabase_url,
        service_role_key=settings.supabase_service_role_key,
    )
    summary = run_sync_pipeline(client=client, store=store)
    logger.info("Pipeline finished: %s", summary)
    if not summary["synced_leagues"]:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
