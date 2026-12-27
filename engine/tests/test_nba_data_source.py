from __future__ import annotations

from datetime import date, datetime, timezone
from unittest.mock import MagicMock

import pytest

from nba.data_source import (
    NBA_LEAGUE_ROW,
    NBA_TEAMS_30,
    SportsDataverseNbaClient,
    current_nba_season,
    record_to_match_row,
    seasons_to_fetch,
)


def _mock_response(status_code: int, text: str) -> MagicMock:
    resp = MagicMock()
    resp.status_code = status_code
    resp.text = text
    return resp


def test_current_nba_season_transitions_in_august():
    assert len(NBA_TEAMS_30) == 30
    assert NBA_LEAGUE_ROW["code"] == "NBA"
    assert NBA_LEAGUE_ROW["category"] == "sports"
    assert NBA_LEAGUE_ROW["sport"] == "basketball"

    assert current_nba_season(datetime(2026, 12, 27, 12, 0, tzinfo=timezone.utc)) == 2027
    assert seasons_to_fetch(datetime(2026, 12, 27, 12, 0, tzinfo=timezone.utc), n_previous=2) == [
        2025,
        2026,
        2027,
    ]
    assert current_nba_season(datetime(2027, 6, 15, 0, 0, tzinfo=timezone.utc)) == 2027
    assert current_nba_season(datetime(2027, 8, 1, 0, 0, tzinfo=timezone.utc)) == 2028


def test_filters_out_all_star_and_preseason_and_clears_scheduled_zero_scores():
    sched_csv = (
        "game_id,date,game_date,season,season_type,neutral_site,status_period,"
        "status_type_name,status_type_completed,"
        "home_id,home_abbreviation,home_display_name,home_logo,home_score,"
        "away_id,away_abbreviation,away_display_name,away_logo,away_score\n"
        # All-Star hidden in season_type=2 -> must be excluded
        "101,2026-02-15T01:00Z,2026-02-14,2026,2,True,4,STATUS_FINAL,True,"
        "99,STARS,Team Stars,,120,98,STRIPES,Team Stripes,,115\n"
        # Preseason season_type=1 -> must be excluded
        "102,2025-10-10T00:00Z,2025-10-09,2026,1,False,4,STATUS_FINAL,True,"
        "2,BOS,Boston Celtics,https://logo/bos.png,105,13,LAL,Los Angeles Lakers,https://logo/lal.png,99\n"
        # Legitimate scheduled game with ESPN's 0-0 placeholder scores -> scores must become None
        "103,2026-12-28T00:30Z,2026-12-27,2027,2,False,0,STATUS_SCHEDULED,False,"
        "2,BOS,Boston Celtics,https://logo/bos.png,0,13,LAL,Los Angeles Lakers,https://logo/lal.png,0\n"
    )
    box_csv = (
        "game_id,team_abbreviation,field_goals_attempted,free_throws_attempted,"
        "offensive_rebounds,turnovers,total_turnovers\n"
    )

    session = MagicMock()
    session.get.side_effect = [_mock_response(200, sched_csv), _mock_response(200, box_csv)]

    client = SportsDataverseNbaClient(session=session)
    games = client.fetch_seasons([2027])

    assert len(games) == 1
    g = games[0]
    assert g.game_id == 103
    assert g.match_id == "nba:103"
    assert g.stage == "REGULAR"
    assert g.status == "SCHEDULED"
    assert g.home_team == "BOS"
    assert g.away_team == "LAL"
    assert g.home_score is None
    assert g.away_score is None
    assert g.periods is None

    row = record_to_match_row(g)
    assert row["id"] == "nba:103"
    assert row["league_code"] == "NBA"
    assert row["category"] == "sports"
    assert row["sport"] == "basketball"
    assert row["home_score"] is None
    assert row["away_score"] is None
    assert row["home_team_crest"] == "https://logo/bos.png"


def test_computes_dean_oliver_possessions_and_normalizes_overtime_pace():
    sched_csv = (
        "game_id,date,game_date,season,season_type,neutral_site,status_period,"
        "status_type_name,status_type_completed,"
        "home_id,home_abbreviation,home_display_name,home_logo,home_score,"
        "away_id,away_abbreviation,away_display_name,away_logo,away_score\n"
        # 1OT game (status_period=5 -> 53 minutes)
        "201,2026-12-20T01:00Z,2026-12-19,2027,2,False,5,STATUS_FINAL,True,"
        "2,BOS,Boston Celtics,,125,13,LAL,Los Angeles Lakers,,120\n"
    )
    # Home poss = 95 + 0.44*25 - 10 + 12 = 108.0
    # Away poss = 90 + 0.44*20 - 8 + 15 (via total_turnovers fallback) = 105.8
    # avg game_poss = 106.9, pace_48 = 106.9 * 48 / 53
    box_csv = (
        "game_id,team_abbreviation,field_goals_attempted,free_throws_attempted,"
        "offensive_rebounds,turnovers,total_turnovers\n"
        "201,BOS,95,25,10,12,12\n"
        "201,LAL,90,20,8,,15\n"
    )

    session = MagicMock()
    session.get.side_effect = [_mock_response(200, sched_csv), _mock_response(200, box_csv)]

    games = SportsDataverseNbaClient(session=session).fetch_seasons([2027])
    assert len(games) == 1
    g = games[0]
    expected_poss = 0.5 * ((95 + 0.44 * 25 - 10 + 12) + (90 + 0.44 * 20 - 8 + 15))
    assert g.status == "FINISHED"
    assert g.periods == 5
    assert g.game_poss == pytest.approx(expected_poss, abs=1e-6)
    assert g.pace_48 == pytest.approx(expected_poss * 48.0 / 53.0, abs=1e-6)
    assert g.home_ortg == pytest.approx(100.0 * 125.0 / expected_poss, abs=1e-6)
    assert g.away_ortg == pytest.approx(100.0 * 120.0 / expected_poss, abs=1e-6)


def test_degrades_gracefully_when_finished_game_missing_from_team_box():
    sched_csv = (
        "game_id,date,game_date,season,season_type,neutral_site,status_period,"
        "status_type_name,status_type_completed,"
        "home_id,home_abbreviation,home_display_name,home_logo,home_score,"
        "away_id,away_abbreviation,away_display_name,away_logo,away_score\n"
        "301,2026-12-25T20:00Z,2026-12-25,2027,2,False,4,STATUS_FINAL,True,"
        "17,NY,New York Knicks,,114,20,PHI,Philadelphia 76ers,,108\n"
    )
    session = MagicMock()
    session.get.side_effect = [_mock_response(200, sched_csv), _mock_response(404, "Not Found")]

    games = SportsDataverseNbaClient(session=session).fetch_seasons([2027])
    assert len(games) == 1
    g = games[0]
    assert g.status == "FINISHED"
    assert g.home_score == 114
    assert g.away_score == 108
    assert g.game_poss is None
    assert g.pace_48 is None
    assert g.home_ortg is None
    assert g.away_ortg is None


def test_computes_chronological_rest_days_and_b2b_ignoring_postponed_games():
    sched_csv = (
        "game_id,date,game_date,season,season_type,neutral_site,status_period,"
        "status_type_name,status_type_completed,"
        "home_id,home_abbreviation,home_display_name,home_logo,home_score,"
        "away_id,away_abbreviation,away_display_name,away_logo,away_score\n"
        # Day 10: BOS plays LAL (opening game -> rest=3)
        "401,2026-12-11T00:00Z,2026-12-10,2027,2,False,4,STATUS_FINAL,True,"
        "2,BOS,Boston Celtics,,115,13,LAL,Los Angeles Lakers,,105\n"
        # Day 11: BOS vs MIA is POSTPONED -> must NOT reset BOS's rest counter!
        "402,2026-12-12T00:00Z,2026-12-11,2027,2,False,0,STATUS_POSTPONED,False,"
        "2,BOS,Boston Celtics,,0,14,MIA,Miami Heat,,0\n"
        # Day 12: BOS vs DET -> 1 full day of rest since Day 10 (not B2B)
        "403,2026-12-13T00:00Z,2026-12-12,2027,2,False,0,STATUS_SCHEDULED,False,"
        "2,BOS,Boston Celtics,,0,8,DET,Detroit Pistons,,0\n"
        # Day 13: BOS at NY -> 0 days of rest since Day 12 (B2B = True)
        "404,2026-12-14T00:00Z,2026-12-13,2027,2,False,0,STATUS_SCHEDULED,False,"
        "17,NY,New York Knicks,,0,2,BOS,Boston Celtics,,0\n"
        # Day 25: BOS vs CHI -> 11 days gap, capped at 4
        "405,2026-12-26T00:00Z,2026-12-25,2027,2,False,0,STATUS_SCHEDULED,False,"
        "2,BOS,Boston Celtics,,0,4,CHI,Chicago Bulls,,0\n"
    )
    box_csv = (
        "game_id,team_abbreviation,field_goals_attempted,free_throws_attempted,"
        "offensive_rebounds,turnovers,total_turnovers\n"
    )
    session = MagicMock()
    session.get.side_effect = [_mock_response(200, sched_csv), _mock_response(200, box_csv)]

    games = SportsDataverseNbaClient(session=session).fetch_seasons([2027])
    by_id = {g.game_id: g for g in games}

    assert by_id[401].home_rest_days == 3 and by_id[401].home_b2b is False
    assert by_id[402].status == "POSTPONED"
    assert by_id[403].home_rest_days == 1 and by_id[403].home_b2b is False
    assert by_id[404].away_rest_days == 0 and by_id[404].away_b2b is True
    assert by_id[405].home_rest_days == 4 and by_id[405].home_b2b is False
    assert by_id[401].game_date == date(2026, 12, 10)


def test_postponed_and_canceled_override_completed_flag_and_tbd_stays_scheduled():
    sched_csv = (
        "game_id,date,game_date,season,season_type,neutral_site,status_period,"
        "status_type_name,status_type_completed,"
        "home_id,home_abbreviation,home_display_name,home_logo,home_score,"
        "away_id,away_abbreviation,away_display_name,away_logo,away_score\n"
        # Day 10: BOS plays LAL (FINAL)
        "501,2026-12-11T00:00Z,2026-12-10,2027,2,False,4,STATUS_FINAL,True,"
        "2,BOS,Boston Celtics,,115,13,LAL,Los Angeles Lakers,,105\n"
        # Day 11: POSTPONED but ESPN set completed=True -> must stay POSTPONED and not trigger B2B
        "502,2026-12-12T00:00Z,2026-12-11,2027,2,False,0,STATUS_POSTPONED,True,"
        "2,BOS,Boston Celtics,,0,14,MIA,Miami Heat,,0\n"
        # Day 12: CANCELED with completed=True -> must stay CANCELED and not trigger B2B
        "503,2026-12-13T00:00Z,2026-12-12,2027,2,False,0,STATUS_CANCELED,True,"
        "2,BOS,Boston Celtics,,0,8,DET,Detroit Pistons,,0\n"
        # Day 13: STATUS_TBD -> must stay SCHEDULED (not IN_PLAY), rest=2 since Day 10
        "504,2026-12-14T00:00Z,2026-12-13,2027,2,False,0,STATUS_TBD,False,"
        "2,BOS,Boston Celtics,,0,17,NY,New York Knicks,,0\n"
        # Live game: STATUS_HALFTIME -> IN_PLAY
        "505,2026-12-14T02:00Z,2026-12-13,2027,2,False,2,STATUS_HALFTIME,False,"
        "13,LAL,Los Angeles Lakers,,58,14,MIA,Miami Heat,,54\n"
    )
    box_csv = (
        "game_id,team_abbreviation,field_goals_attempted,free_throws_attempted,"
        "offensive_rebounds,turnovers,total_turnovers\n"
    )
    session = MagicMock()
    session.get.side_effect = [_mock_response(200, sched_csv), _mock_response(200, box_csv)]

    games = SportsDataverseNbaClient(session=session).fetch_seasons([2027])
    by_id = {g.game_id: g for g in games}

    assert by_id[502].status == "POSTPONED"
    assert by_id[502].home_score is None and by_id[502].periods is None
    assert by_id[503].status == "CANCELED"
    assert by_id[503].home_score is None and by_id[503].periods is None
    assert by_id[504].status == "SCHEDULED"
    assert by_id[504].home_rest_days == 2 and by_id[504].home_b2b is False
    assert by_id[505].status == "IN_PLAY"

