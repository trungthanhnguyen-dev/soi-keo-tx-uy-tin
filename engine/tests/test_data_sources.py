from datetime import date
from unittest.mock import MagicMock

import requests

from data.football_data_org import FootballDataOrgClient
from data.historical_csv import fetch_historical_csv_matches
from data.team_mapping import normalize_team_name


def test_team_mapping_unifies_csv_and_api_names():
    pairs = [
        ("PL", "Man United", "Manchester United FC"),
        ("PL", "Nott'm Forest", "Nottingham Forest FC"),
        ("PL", "Wolves", "Wolverhampton Wanderers FC"),
        ("PL", "Man City", "Manchester City FC"),
        ("PL", "Tottenham", "Tottenham Hotspur FC"),
        ("PD", "Ath Madrid", "Club Atlético de Madrid"),
        ("PD", "Ath Bilbao", "Athletic Club"),
        ("PD", "Betis", "Real Betis Balompié"),
        ("SA", "Inter", "FC Internazionale Milano"),
        ("SA", "Milan", "AC Milan"),
        ("SA", "Verona", "Hellas Verona FC"),
        ("BL1", "Bayern Munich", "FC Bayern München"),
        ("BL1", "Dortmund", "Borussia Dortmund"),
        ("BL1", "M'gladbach", "Borussia Mönchengladbach"),
        ("BL1", "Leverkusen", "Bayer 04 Leverkusen"),
        ("FL1", "Paris SG", "Paris Saint-Germain FC"),
        ("FL1", "Marseille", "Olympique de Marseille"),
        ("FL1", "Lyon", "Olympique Lyonnais"),
    ]
    for league_code, csv_name, api_name in pairs:
        norm_csv = normalize_team_name(csv_name, league_code)
        norm_api = normalize_team_name(api_name, league_code)
        assert norm_csv == norm_api, (
            f"[{league_code}] Expected '{csv_name}' ({norm_csv}) == '{api_name}' ({norm_api})"
        )


def test_football_data_org_retries_on_429_and_parses_match():
    resp_429 = MagicMock()
    resp_429.status_code = 429
    resp_429.headers = {"Retry-After": "2"}

    resp_200 = MagicMock()
    resp_200.status_code = 200
    resp_200.headers = {}
    resp_200.json.return_value = {
        "competition": {
            "code": "PL",
            "name": "Premier League",
            "emblem": "https://crests.football-data.org/PL.png",
        },
        "matches": [
            {
                "id": 500123,
                "area": {"name": "England"},
                "season": {"startDate": "2026-08-14"},
                "matchday": 14,
                "utcDate": "2026-12-06T16:30:00Z",
                "status": "FINISHED",
                "homeTeam": {
                    "id": 57,
                    "name": "Arsenal FC",
                    "crest": "https://crests.football-data.org/57.png",
                },
                "awayTeam": {
                    "id": 61,
                    "name": "Chelsea FC",
                    "crest": "https://crests.football-data.org/61.png",
                },
                "score": {"fullTime": {"home": 2, "away": 1}},
            }
        ],
    }

    session = MagicMock()
    session.get.side_effect = [resp_429, resp_200]
    sleeps: list[float] = []

    client = FootballDataOrgClient(
        api_key="test-token",
        min_interval_sec=6.5,
        session=session,
        sleep_fn=sleeps.append,
    )

    league, matches = client.fetch_league_matches("PL")

    assert session.get.call_count == 2
    assert any(s >= 2.0 for s in sleeps)

    assert league == {
        "code": "PL",
        "name": "Premier League",
        "country": "England",
        "emblem_url": "https://crests.football-data.org/PL.png",
    }
    assert len(matches) == 1
    assert matches[0] == {
        "id": 500123,
        "league_code": "PL",
        "season": 2026,
        "matchday": 14,
        "utc_date": "2026-12-06T16:30:00Z",
        "status": "FINISHED",
        "home_team_id": 57,
        "home_team_name": "Arsenal FC",
        "home_team_crest": "https://crests.football-data.org/57.png",
        "away_team_id": 61,
        "away_team_name": "Chelsea FC",
        "away_team_crest": "https://crests.football-data.org/61.png",
        "home_goals": 2,
        "away_goals": 1,
    }


def test_historical_csv_parses_valid_rows_and_skips_corrupt_rows():
    sample_csv = (
        "Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,FTR\n"
        "E0,21/08/2026,Arsenal,Man United,2,1,H\n"
        "E0,bad-date,Liverpool,Chelsea,1,1,D\n"
        "E0,22/08/26,Wolves,Nott'm Forest,0,2,A\n"
        "E0,23/08/2026,Everton,Fulham,,1,\n"
        ",,,,\n"
    )
    resp = MagicMock()
    resp.status_code = 200
    resp.text = sample_csv

    session = MagicMock()
    session.get.return_value = resp

    records = fetch_historical_csv_matches("PL", ["2627"], session=session)

    assert len(records) == 2
    assert records[0].match_date == date(2026, 8, 21)
    assert records[0].home_team == normalize_team_name("Arsenal FC", "PL")
    assert records[0].away_team == normalize_team_name("Manchester United FC", "PL")
    assert records[0].home_goals == 2
    assert records[0].away_goals == 1

    assert records[1].match_date == date(2026, 8, 22)
    assert records[1].home_team == normalize_team_name("Wolverhampton Wanderers FC", "PL")
    assert records[1].away_team == normalize_team_name("Nottingham Forest FC", "PL")
    assert records[1].home_goals == 0
    assert records[1].away_goals == 2


def test_historical_csv_returns_empty_on_network_error_without_crashing():
    session_timeout = MagicMock()
    session_timeout.get.side_effect = requests.Timeout("timed out")
    assert fetch_historical_csv_matches("PL", ["2526", "2627"], session=session_timeout) == []

    resp_503 = MagicMock()
    resp_503.status_code = 503
    resp_503.text = "Service Unavailable"
    session_503 = MagicMock()
    session_503.get.return_value = resp_503
    assert fetch_historical_csv_matches("SA", ["2526"], session=session_503) == []


def test_historical_csv_parses_xg_and_shots_when_present():
    sample_csv = (
        "Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,HxG,AxG,HS,AS,HST,AST\n"
        "E0,21/08/2026,Arsenal,Chelsea,3,0,1.88,0.20,16,4,7,1\n"
    )
    resp = MagicMock()
    resp.status_code = 200
    resp.text = sample_csv
    session = MagicMock()
    session.get.return_value = resp

    records = fetch_historical_csv_matches("PL", ["2627"], session=session)

    assert len(records) == 1
    rec = records[0]
    assert rec.home_xg == 1.88
    assert rec.away_xg == 0.20
    assert rec.home_shots == 16.0
    assert rec.away_shots == 4.0
    assert rec.home_sot == 7.0
    assert rec.away_sot == 1.0


def test_historical_csv_handles_missing_or_corrupt_xg_and_shots_gracefully():
    sample_csv = (
        "Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,HxG,AxG,HS,AS,HST,AST\n"
        "E0,21/08/2026,Arsenal,Chelsea,2,1,nan,, -3, 8, inf, abc\n"
        "E0,22/08/2026,Liverpool,Everton,1,0,,0.45,10,5,4,2\n"
    )
    resp = MagicMock()
    resp.status_code = 200
    resp.text = sample_csv
    session = MagicMock()
    session.get.return_value = resp

    records = fetch_historical_csv_matches("PL", ["2627"], session=session)

    assert len(records) == 2
    r0 = records[0]
    assert r0.home_goals == 2 and r0.away_goals == 1
    assert r0.home_xg is None
    assert r0.away_xg is None
    assert r0.home_shots is None
    assert r0.away_shots == 8.0
    assert r0.home_sot is None
    assert r0.away_sot is None

    r1 = records[1]
    assert r1.home_xg is None
    assert r1.away_xg == 0.45
    assert r1.home_shots == 10.0
    assert r1.away_shots == 5.0
    assert r1.home_sot == 4.0
    assert r1.away_sot == 2.0
