"""Load multi-season historical match CSVs from football-data.co.uk."""

from __future__ import annotations

import csv
from datetime import date, datetime
import io
import logging
import math
from typing import Any

import requests

from config import FOOTBALL_DATA_CO_UK_CODES
from data.team_mapping import normalize_team_name
from model.markets import MatchRecord

logger = logging.getLogger(__name__)

CSV_URL_TEMPLATE = "https://www.football-data.co.uk/mmz4281/{season_code}/{csv_code}.csv"
DATE_FORMATS = ("%d/%m/%Y", "%d/%m/%y", "%Y-%m-%d")


def _parse_date(raw: str | None) -> date | None:
    if not raw:
        return None
    text = raw.strip()
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def _parse_goal(raw: str | None) -> int | None:
    if raw is None:
        return None
    text = raw.strip()
    if not text:
        return None
    try:
        value = int(text)
    except ValueError:
        try:
            as_float = float(text)
        except ValueError:
            return None
        if not as_float.is_integer():
            return None
        value = int(as_float)
    return value if value >= 0 else None


def _parse_non_negative_float(raw: str | None) -> float | None:
    if raw is None:
        return None
    text = raw.strip()
    if not text:
        return None
    try:
        value = float(text)
    except ValueError:
        return None
    if not math.isfinite(value) or value < 0.0:
        return None
    return value


def fetch_historical_csv_matches(
    league_code: str,
    season_codes: list[str],
    timeout_sec: float = 15.0,
    session: Any | None = None,
) -> list[MatchRecord]:
    """Download and parse football-data.co.uk CSVs; network/row errors degrade safely."""
    code = league_code.upper()
    csv_code = FOOTBALL_DATA_CO_UK_CODES.get(code)
    if not csv_code:
        return []

    http = session if session is not None else requests
    records: list[MatchRecord] = []

    for season_code in season_codes:
        url = CSV_URL_TEMPLATE.format(season_code=season_code, csv_code=csv_code)
        try:
            response = http.get(url, timeout=timeout_sec)
        except requests.RequestException as exc:
            logger.warning("Failed to fetch historical CSV %s: %s", url, exc)
            continue

        if response.status_code != 200:
            logger.warning("Historical CSV %s returned HTTP %s", url, response.status_code)
            continue

        text = (response.text or "").lstrip("\ufeff")
        reader = csv.DictReader(io.StringIO(text))
        for row in reader:
            match_date = _parse_date(row.get("Date"))
            home_raw = (row.get("HomeTeam") or "").strip()
            away_raw = (row.get("AwayTeam") or "").strip()
            home_goals = _parse_goal(row.get("FTHG"))
            away_goals = _parse_goal(row.get("FTAG"))

            if (
                match_date is None
                or not home_raw
                or not away_raw
                or home_goals is None
                or away_goals is None
            ):
                continue

            home_team = normalize_team_name(home_raw, code)
            away_team = normalize_team_name(away_raw, code)
            if not home_team or not away_team:
                continue

            records.append(
                MatchRecord(
                    home_team=home_team,
                    away_team=away_team,
                    home_goals=home_goals,
                    away_goals=away_goals,
                    match_date=match_date,
                    home_xg=_parse_non_negative_float(row.get("HxG")),
                    away_xg=_parse_non_negative_float(row.get("AxG")),
                    home_shots=_parse_non_negative_float(row.get("HS")),
                    away_shots=_parse_non_negative_float(row.get("AS")),
                    home_sot=_parse_non_negative_float(row.get("HST")),
                    away_sot=_parse_non_negative_float(row.get("AST")),
                )
            )

    return records
