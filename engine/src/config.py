"""Shared constants and environment configuration for the prediction engine."""

from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv

TOP_5_LEAGUES: tuple[str, ...] = ("PL", "PD", "BL1", "SA", "FL1")

FOOTBALL_DATA_CO_UK_CODES: dict[str, str] = {
    "PL": "E0",
    "PD": "SP1",
    "BL1": "D1",
    "SA": "I1",
    "FL1": "F1",
}


@dataclass(frozen=True)
class EngineSettings:
    football_data_api_key: str
    supabase_url: str
    supabase_service_role_key: str


def load_settings() -> EngineSettings:
    """Load required runtime credentials from environment or local .env file."""
    load_dotenv()
    missing = [
        key
        for key in ("FOOTBALL_DATA_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY")
        if not os.getenv(key)
    ]
    if missing:
        raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")
    return EngineSettings(
        football_data_api_key=os.environ["FOOTBALL_DATA_API_KEY"],
        supabase_url=os.environ["SUPABASE_URL"],
        supabase_service_role_key=os.environ["SUPABASE_SERVICE_ROLE_KEY"],
    )
