"""Load and clean NBA schedules and team box scores from SportsDataverse GitHub Releases."""

from __future__ import annotations

from collections.abc import Callable, Sequence
import csv
from dataclasses import dataclass
from datetime import date, datetime, timezone
import io
import logging
import math
import time
from typing import Any

import requests

logger = logging.getLogger(__name__)

SCHEDULE_URL_TEMPLATE = (
    "https://github.com/sportsdataverse/sportsdataverse-data/releases/download/"
    "espn_nba_schedules/nba_schedule_{season}.csv"
)
TEAM_BOX_URL_TEMPLATE = (
    "https://github.com/sportsdataverse/sportsdataverse-data/releases/download/"
    "espn_nba_team_boxscores/team_box_{season}.csv"
)

NBA_TEAMS_30: frozenset[str] = frozenset(
    {
        "ATL", "BKN", "BOS", "CHA", "CHI", "CLE", "DAL", "DEN", "DET", "GS",
        "HOU", "IND", "LAC", "LAL", "MEM", "MIA", "MIL", "MIN", "NO", "NY",
        "OKC", "ORL", "PHI", "PHX", "POR", "SA", "SAC", "TOR", "UTAH", "WSH",
    }
)

SEASON_TYPE_STAGES: dict[int, str] = {
    2: "REGULAR",
    3: "PLAYOFFS",
    5: "PLAY_IN",
}

NBA_LEAGUE_ROW: dict[str, Any] = {
    "code": "NBA",
    "category": "sports",
    "sport": "basketball",
    "name": "NBA",
    "short_name": "NBA",
    "region": "USA",
    "emblem_url": "https://a.espncdn.com/i/teamlogos/leagues/500/nba.png",
    "display_order": 10,
    "is_active": True,
}


@dataclass(frozen=True)
class NbaGameRecord:
    game_id: int
    match_id: str
    season: int
    stage: str
    utc_date: str
    game_date: date
    status: str
    neutral_site: bool
    home_team: str
    away_team: str
    home_team_id: str | None
    home_team_name: str
    home_team_crest: str | None
    away_team_id: str | None
    away_team_name: str
    away_team_crest: str | None
    home_score: int | None
    away_score: int | None
    periods: int | None
    game_poss: float | None = None
    pace_48: float | None = None
    home_ortg: float | None = None
    away_ortg: float | None = None
    home_rest_days: int = 3
    away_rest_days: int = 3
    home_b2b: bool = False
    away_b2b: bool = False


def current_nba_season(now_utc: datetime) -> int:
    """Return NBA ending season year (e.g. Dec 2026 -> 2027; transitions in August)."""
    dt = now_utc.astimezone(timezone.utc)
    return dt.year + 1 if dt.month >= 8 else dt.year


def seasons_to_fetch(now_utc: datetime, n_previous: int = 2) -> list[int]:
    """Return sorted list of NBA seasons: [current - n_previous, ..., current]."""
    cur = current_nba_season(now_utc)
    return [cur - offset for offset in range(n_previous, -1, -1)]


def _parse_int(raw: str | None) -> int | None:
    if raw is None:
        return None
    text = raw.strip()
    if not text:
        return None
    try:
        return int(text)
    except ValueError:
        try:
            as_float = float(text)
        except ValueError:
            return None
        if not math.isfinite(as_float) or not as_float.is_integer():
            return None
        return int(as_float)


def _parse_float(raw: str | None) -> float | None:
    if raw is None:
        return None
    text = raw.strip()
    if not text:
        return None
    try:
        value = float(text)
    except ValueError:
        return None
    if not math.isfinite(value):
        return None
    return value


def _parse_bool(raw: str | None) -> bool:
    if raw is None:
        return False
    return raw.strip().lower() in ("true", "1", "t", "yes")


def _parse_date(raw: str | None) -> date | None:
    if not raw:
        return None
    text = raw.strip()[:10]
    try:
        return date.fromisoformat(text)
    except ValueError:
        return None


def _normalize_utc_iso(raw: str | None) -> str | None:
    if not raw:
        return None
    text = raw.strip()
    if not text:
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        else:
            dt = dt.astimezone(timezone.utc)
        return dt.isoformat().replace("+00:00", "Z")
    except ValueError:
        return None


_LIVE_STATUSES: frozenset[str] = frozenset(
    {
        "STATUS_IN_PROGRESS",
        "STATUS_HALFTIME",
        "STATUS_END_PERIOD",
        "STATUS_OVERTIME",
        "STATUS_DELAYED",
        "STATUS_SUSPENDED",
    }
)
_SCHEDULED_STATUSES: frozenset[str] = frozenset(
    {
        "STATUS_SCHEDULED",
        "STATUS_TBD",
        "STATUS_UNSCHEDULED",
    }
)


def _normalize_status(status_name: str | None, completed: bool) -> str:
    raw = (status_name or "").strip().upper()
    if raw == "STATUS_POSTPONED":
        return "POSTPONED"
    if raw in ("STATUS_CANCELED", "STATUS_CANCELLED"):
        return "CANCELED"
    if completed or raw == "STATUS_FINAL":
        return "FINISHED"
    if raw in _SCHEDULED_STATUSES:
        return "SCHEDULED"
    if raw in _LIVE_STATUSES:
        return "IN_PLAY"
    logger.warning(
        "Unexpected ESPN NBA status %r (completed=%s); defaulting to SCHEDULED.",
        raw,
        completed,
    )
    return "SCHEDULED"


def _clean_optional_str(raw: str | None) -> str | None:
    if raw is None:
        return None
    text = raw.strip()
    return text if text and text.lower() != "nan" else None


def record_to_match_row(rec: NbaGameRecord) -> dict[str, Any]:
    """Convert an NbaGameRecord into a Supabase public.sport_matches row payload."""
    return {
        "id": rec.match_id,
        "league_code": NBA_LEAGUE_ROW["code"],
        "category": NBA_LEAGUE_ROW["category"],
        "sport": NBA_LEAGUE_ROW["sport"],
        "season": int(rec.season),
        "stage": rec.stage,
        "utc_date": rec.utc_date,
        "status": rec.status,
        "neutral_site": bool(rec.neutral_site),
        "home_team_id": rec.home_team_id,
        "home_team_name": rec.home_team_name,
        "home_team_short": rec.home_team,
        "home_team_crest": rec.home_team_crest,
        "away_team_id": rec.away_team_id,
        "away_team_name": rec.away_team_name,
        "away_team_short": rec.away_team,
        "away_team_crest": rec.away_team_crest,
        "home_score": rec.home_score,
        "away_score": rec.away_score,
        "periods": rec.periods,
        "metadata": {
            "home_rest_days": rec.home_rest_days,
            "away_rest_days": rec.away_rest_days,
            "home_b2b": rec.home_b2b,
            "away_b2b": rec.away_b2b,
        },
    }


class SportsDataverseNbaClient:
    """Fetch and clean NBA schedules & team box scores from SportsDataverse GitHub Releases."""

    def __init__(
        self,
        timeout_sec: float = 30.0,
        max_retries: int = 2,
        session: Any | None = None,
        sleep_fn: Callable[[float], None] = time.sleep,
    ) -> None:
        self.timeout_sec = float(timeout_sec)
        self.max_retries = int(max_retries)
        self._session = session if session is not None else requests.Session()
        self._sleep_fn = sleep_fn

    def _download_text(self, url: str) -> str | None:
        for attempt in range(self.max_retries + 1):
            try:
                response = self._session.get(url, timeout=self.timeout_sec)
            except requests.RequestException as exc:
                logger.warning("Request failed for %s (attempt %d): %s", url, attempt + 1, exc)
                if attempt < self.max_retries:
                    self._sleep_fn(1.0 * (attempt + 1))
                    continue
                return None

            if response.status_code == 200:
                return (response.text or "").lstrip("\ufeff")

            if response.status_code >= 500 and attempt < self.max_retries:
                logger.warning(
                    "HTTP %s for %s (attempt %d); retrying.",
                    response.status_code,
                    url,
                    attempt + 1,
                )
                self._sleep_fn(1.0 * (attempt + 1))
                continue

            logger.warning("HTTP %s while downloading %s", response.status_code, url)
            return None
        return None

    def _parse_box_possessions(self, csv_text: str | None) -> dict[int, float]:
        if not csv_text:
            return {}
        poss_by_game: dict[int, list[float]] = {}
        reader = csv.DictReader(io.StringIO(csv_text))
        for row in reader:
            team_abbr = (row.get("team_abbreviation") or "").strip().upper()
            if team_abbr not in NBA_TEAMS_30:
                continue
            game_id = _parse_int(row.get("game_id"))
            fga = _parse_float(row.get("field_goals_attempted"))
            fta = _parse_float(row.get("free_throws_attempted"))
            orb = _parse_float(row.get("offensive_rebounds"))
            tov = _parse_float(row.get("turnovers"))
            if tov is None:
                tov = _parse_float(row.get("total_turnovers"))
            if game_id is None or fga is None or fta is None or orb is None or tov is None:
                continue
            poss = fga + 0.44 * fta - orb + tov
            if poss > 40.0:
                poss_by_game.setdefault(game_id, []).append(poss)

        return {
            gid: sum(vals) / len(vals)
            for gid, vals in poss_by_game.items()
            if vals
        }

    def fetch_season(self, season: int) -> list[NbaGameRecord]:
        """Download schedule and team box scores for one NBA season and compute features."""
        sched_url = SCHEDULE_URL_TEMPLATE.format(season=season)
        box_url = TEAM_BOX_URL_TEMPLATE.format(season=season)

        sched_text = self._download_text(sched_url)
        if not sched_text:
            logger.warning("Could not load NBA schedule CSV for season %d", season)
            return []

        box_text = self._download_text(box_url)
        game_poss_map = self._parse_box_possessions(box_text)

        raw_by_id: dict[int, dict[str, Any]] = {}
        reader = csv.DictReader(io.StringIO(sched_text))
        for row in reader:
            season_type = _parse_int(row.get("season_type"))
            stage = SEASON_TYPE_STAGES.get(season_type) if season_type is not None else None
            if stage is None:
                continue

            home_abbr = (row.get("home_abbreviation") or "").strip().upper()
            away_abbr = (row.get("away_abbreviation") or "").strip().upper()
            if home_abbr not in NBA_TEAMS_30 or away_abbr not in NBA_TEAMS_30:
                continue

            game_id = _parse_int(row.get("game_id")) or _parse_int(row.get("id"))
            utc_date = _normalize_utc_iso(row.get("date") or row.get("game_date_time"))
            game_date = _parse_date(row.get("game_date") or utc_date)
            if game_id is None or utc_date is None or game_date is None:
                continue

            completed = _parse_bool(row.get("status_type_completed"))
            status = _normalize_status(row.get("status_type_name"), completed)

            home_score: int | None = None
            away_score: int | None = None
            periods: int | None = None

            if status == "FINISHED":
                hs = _parse_int(row.get("home_score"))
                as_ = _parse_int(row.get("away_score"))
                if hs is not None and as_ is not None and hs > 0 and as_ > 0:
                    home_score = hs
                    away_score = as_
                parsed_p = _parse_int(row.get("status_period"))
                periods = max(4, parsed_p) if parsed_p is not None else 4
            elif status == "IN_PLAY":
                hs = _parse_int(row.get("home_score"))
                as_ = _parse_int(row.get("away_score"))
                if hs is not None and as_ is not None and (hs > 0 or as_ > 0):
                    home_score = hs
                    away_score = as_
                parsed_p = _parse_int(row.get("status_period"))
                periods = parsed_p if parsed_p is not None and parsed_p > 0 else None

            game_poss: float | None = None
            pace_48: float | None = None
            home_ortg: float | None = None
            away_ortg: float | None = None
            if status == "FINISHED" and home_score is not None and away_score is not None:
                poss = game_poss_map.get(game_id)
                if poss is not None and poss > 40.0:
                    ot_periods = max(0, (periods or 4) - 4)
                    game_minutes = 48.0 + 5.0 * ot_periods
                    game_poss = float(poss)
                    pace_48 = float(poss * 48.0 / game_minutes)
                    home_ortg = float(100.0 * home_score / poss)
                    away_ortg = float(100.0 * away_score / poss)

            parsed_season = _parse_int(row.get("season")) or int(season)
            raw_by_id[game_id] = {
                "game_id": game_id,
                "match_id": f"nba:{game_id}",
                "season": parsed_season,
                "stage": stage,
                "utc_date": utc_date,
                "game_date": game_date,
                "status": status,
                "neutral_site": _parse_bool(row.get("neutral_site")),
                "home_team": home_abbr,
                "away_team": away_abbr,
                "home_team_id": _clean_optional_str(row.get("home_id")),
                "home_team_name": _clean_optional_str(row.get("home_display_name")) or home_abbr,
                "home_team_crest": _clean_optional_str(row.get("home_logo")),
                "away_team_id": _clean_optional_str(row.get("away_id")),
                "away_team_name": _clean_optional_str(row.get("away_display_name")) or away_abbr,
                "away_team_crest": _clean_optional_str(row.get("away_logo")),
                "home_score": home_score,
                "away_score": away_score,
                "periods": periods,
                "game_poss": game_poss,
                "pace_48": pace_48,
                "home_ortg": home_ortg,
                "away_ortg": away_ortg,
            }

        ordered = sorted(raw_by_id.values(), key=lambda g: (g["game_date"], g["game_id"]))
        last_played: dict[str, date] = {}
        records: list[NbaGameRecord] = []

        for g in ordered:
            gd: date = g["game_date"]
            h: str = g["home_team"]
            a: str = g["away_team"]

            h_rest = min(max((gd - last_played[h]).days - 1, 0), 4) if h in last_played else 3
            a_rest = min(max((gd - last_played[a]).days - 1, 0), 4) if a in last_played else 3

            records.append(
                NbaGameRecord(
                    **g,
                    home_rest_days=h_rest,
                    away_rest_days=a_rest,
                    home_b2b=(h_rest == 0),
                    away_b2b=(a_rest == 0),
                )
            )

            # Only active/scheduled/played games advance rest tracking; postponed/canceled do not
            if g["status"] not in ("POSTPONED", "CANCELED"):
                last_played[h] = gd
                last_played[a] = gd

        return records

    def fetch_seasons(self, seasons: Sequence[int]) -> list[NbaGameRecord]:
        """Fetch multiple NBA seasons sorted chronologically."""
        all_games: list[NbaGameRecord] = []
        for season in seasons:
            all_games.extend(self.fetch_season(int(season)))
        all_games.sort(key=lambda g: (g.game_date, g.game_id))
        return all_games
