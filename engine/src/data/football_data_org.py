"""Rate-limited client for the free football-data.org v4 API."""

from __future__ import annotations

from collections.abc import Callable
import time
from typing import Any

import requests

BASE_URL = "https://api.football-data.org/v4"

LEAGUE_COUNTRIES: dict[str, str] = {
    "PL": "England",
    "PD": "Spain",
    "BL1": "Germany",
    "SA": "Italy",
    "FL1": "France",
}


class FootballDataOrgClient:
    """Fetch competition metadata and season fixtures while respecting 10 req/min."""

    def __init__(
        self,
        api_key: str,
        min_interval_sec: float = 6.5,
        max_retries: int = 3,
        timeout_sec: float = 20.0,
        session: Any | None = None,
        sleep_fn: Callable[[float], None] = time.sleep,
        clock_fn: Callable[[], float] = time.monotonic,
    ) -> None:
        if not api_key:
            raise ValueError("api_key must be non-empty.")
        self.api_key = api_key
        self.min_interval_sec = float(min_interval_sec)
        self.max_retries = int(max_retries)
        self.timeout_sec = float(timeout_sec)
        self._session = session if session is not None else requests.Session()
        self._sleep_fn = sleep_fn
        self._clock_fn = clock_fn
        self._last_request_ts: float | None = None

    def _pace_request(self) -> None:
        if self._last_request_ts is None:
            return
        elapsed = self._clock_fn() - self._last_request_ts
        remaining = self.min_interval_sec - elapsed
        if remaining > 0:
            self._sleep_fn(remaining)

    def _parse_retry_after(self, headers: dict[str, Any]) -> float:
        raw = headers.get("Retry-After")
        if raw is not None:
            try:
                parsed = float(raw)
                if parsed > 0:
                    return max(parsed, self.min_interval_sec)
            except (TypeError, ValueError):
                pass
        return max(self.min_interval_sec, 10.0)

    def _get_json(self, url: str) -> dict[str, Any]:
        headers = {"X-Auth-Token": self.api_key}
        for attempt in range(self.max_retries + 1):
            self._pace_request()
            response = self._session.get(url, headers=headers, timeout=self.timeout_sec)
            self._last_request_ts = self._clock_fn()

            if response.status_code == 429:
                if attempt >= self.max_retries:
                    raise requests.HTTPError(
                        f"Rate limited (HTTP 429) after {self.max_retries} retries for {url}"
                    )
                wait_sec = self._parse_retry_after(response.headers or {})
                self._sleep_fn(wait_sec)
                continue

            if response.status_code >= 400:
                raise requests.HTTPError(
                    f"HTTP {response.status_code} while requesting {url}"
                )

            return response.json()

        raise RuntimeError(f"Unreachable retry loop exit for {url}")

    def fetch_league_matches(self, league_code: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        """Fetch league metadata row and all match rows matching Supabase schema."""
        code = league_code.upper()
        url = f"{BASE_URL}/competitions/{code}/matches"
        payload = self._get_json(url)

        comp = payload.get("competition") or {}
        raw_matches = payload.get("matches") or []

        country = LEAGUE_COUNTRIES.get(code, "Europe")
        for m in raw_matches:
            area_name = (m.get("area") or {}).get("name")
            if area_name:
                country = area_name
                break

        league_row: dict[str, Any] = {
            "code": comp.get("code") or code,
            "name": comp.get("name") or code,
            "country": country,
            "emblem_url": comp.get("emblem"),
        }

        match_rows: list[dict[str, Any]] = []
        for m in raw_matches:
            match_id = m.get("id")
            utc_date = m.get("utcDate")
            status = m.get("status")
            home = m.get("homeTeam") or {}
            away = m.get("awayTeam") or {}
            home_name = home.get("name")
            away_name = away.get("name")

            if match_id is None or not utc_date or not status or not home_name or not away_name:
                continue

            season_start = (m.get("season") or {}).get("startDate") or str(utc_date)
            try:
                season_year = int(str(season_start)[:4])
            except ValueError:
                season_year = int(str(utc_date)[:4])

            full_time = ((m.get("score") or {}).get("fullTime")) or {}
            match_rows.append(
                {
                    "id": int(match_id),
                    "league_code": league_row["code"],
                    "season": season_year,
                    "matchday": m.get("matchday"),
                    "utc_date": utc_date,
                    "status": status,
                    "home_team_id": home.get("id"),
                    "home_team_name": home_name,
                    "home_team_crest": home.get("crest"),
                    "away_team_id": away.get("id"),
                    "away_team_name": away_name,
                    "away_team_crest": away.get("crest"),
                    "home_goals": full_time.get("home"),
                    "away_goals": full_time.get("away"),
                }
            )

        return league_row, match_rows
