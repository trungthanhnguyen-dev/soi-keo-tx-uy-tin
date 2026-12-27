"""End-to-end daily NBA sync pipeline: fetch schedules/box scores, lock, evaluate, predict."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime, timedelta, timezone
import logging
import sys
from typing import Any

from multisport.config import load_multisport_settings
from multisport.db import MultiSportSupabaseStore
from nba.data_source import (
    NBA_LEAGUE_ROW,
    NbaGameRecord,
    SportsDataverseNbaClient,
    current_nba_season,
    record_to_match_row,
    seasons_to_fetch,
)
from nba.evaluator import evaluate_nba_prediction
from nba.model import NbaPaceRidgeModel

logger = logging.getLogger(__name__)

MIN_TRAINING_GAMES = 30


def _parse_utc(iso_str: str) -> datetime:
    dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _build_nba_training_games(
    games: Sequence[NbaGameRecord],
    now_utc: datetime,
) -> list[NbaGameRecord]:
    """Filter strictly completed past NBA games without future leakage or corrupted ties."""
    clean: list[NbaGameRecord] = []
    for g in games:
        if g.status != "FINISHED":
            continue
        if g.home_score is None or g.away_score is None:
            continue
        if g.home_score <= 0 or g.away_score <= 0 or g.home_score == g.away_score:
            continue
        if _parse_utc(g.utc_date) >= now_utc:
            continue
        clean.append(g)
    clean.sort(key=lambda g: (g.game_date, g.game_id))
    return clean


def run_nba_sync_pipeline(
    client: Any,
    store: Any,
    now_utc: datetime | None = None,
    upcoming_horizon_days: int | None = 14,
) -> dict[str, Any]:
    """Sync NBA league/matches, lock started predictions, predict upcoming, and grade finished."""
    now = now_utc.astimezone(timezone.utc) if now_utc is not None else datetime.now(timezone.utc)
    cur_season = current_nba_season(now)
    seasons = seasons_to_fetch(now, n_previous=2)
    horizon_end = (
        now + timedelta(days=upcoming_horizon_days) if upcoming_horizon_days is not None else None
    )

    store.upsert_league(NBA_LEAGUE_ROW)

    all_games: list[NbaGameRecord] = list(client.fetch_seasons(seasons))
    current_games = [g for g in all_games if g.season == cur_season]
    if not current_games:
        if now.month in (8, 9):
            logger.info(
                "[NBA] Season %d schedule not published yet during offseason; skipping match sync.",
                cur_season,
            )
            locked_count = store.lock_started_predictions(now, league_code="NBA")
            reverted_cleared = store.reconcile_reverted_evaluations(league_code="NBA")
            return {
                "status": "awaiting_schedule",
                "league_code": "NBA",
                "season": cur_season,
                "matches_synced": 0,
                "training_games": 0,
                "locked_count": locked_count,
                "predictions_written": 0,
                "evaluated_count": 0,
                "reverted_cleared": reverted_cleared,
            }
        raise RuntimeError(
            f"No NBA games fetched for current season {cur_season}; aborting sync."
        )

    match_rows = [record_to_match_row(g) for g in current_games]
    store.upsert_matches(match_rows)

    locked_count = store.lock_started_predictions(now, league_code="NBA")

    train_games = _build_nba_training_games(all_games, now)
    predictions_written = 0
    if len(train_games) < MIN_TRAINING_GAMES:
        logger.warning(
            "[NBA] Only %d finished training games (< %d); skipping upcoming predictions.",
            len(train_games),
            MIN_TRAINING_GAMES,
        )
    else:
        model = NbaPaceRidgeModel().fit(train_games, reference_date=now.date())
        for g in current_games:
            if g.status != "SCHEDULED":
                continue
            tipoff = _parse_utc(g.utc_date)
            if tipoff <= now:
                continue
            if horizon_end is not None and tipoff > horizon_end:
                continue

            pred = model.predict_game(
                g.home_team,
                g.away_team,
                neutral_site=g.neutral_site,
                home_rest_days=g.home_rest_days,
                away_rest_days=g.away_rest_days,
                home_b2b=g.home_b2b,
                away_b2b=g.away_b2b,
            )
            wrote = store.upsert_upcoming_prediction(
                match_id=g.match_id,
                model_version=model.model_version,
                prediction=pred,
                calculated_at=now,
            )
            if wrote:
                predictions_written += 1

    locked_count += store.lock_started_predictions(now, league_code="NBA")
    reverted_cleared = store.reconcile_reverted_evaluations(league_code="NBA")

    evaluated_count = 0
    for row in store.get_unevaluated_finished_predictions(league_code="NBA"):
        hs = int(row["home_score"])
        as_ = int(row["away_score"])
        if hs <= 0 or as_ <= 0 or hs == as_:
            logger.warning(
                "[NBA] Skipping evaluation for %s due to invalid score %d-%d.",
                row["match_id"],
                hs,
                as_,
            )
            continue
        evaluation = evaluate_nba_prediction(row, home_score=hs, away_score=as_)
        store.save_evaluation(
            prediction_id=int(row["id"]),
            evaluation=evaluation,
            evaluated_at=now,
        )
        evaluated_count += 1

    return {
        "status": "ok",
        "league_code": "NBA",
        "season": cur_season,
        "matches_synced": len(match_rows),
        "training_games": len(train_games),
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
    settings = load_multisport_settings()
    client = SportsDataverseNbaClient()
    store = MultiSportSupabaseStore(
        supabase_url=settings.supabase_url,
        service_role_key=settings.supabase_service_role_key,
    )
    summary = run_nba_sync_pipeline(client=client, store=store)
    logger.info("NBA pipeline finished: %s", summary)
    return 0


if __name__ == "__main__":
    sys.exit(main())
