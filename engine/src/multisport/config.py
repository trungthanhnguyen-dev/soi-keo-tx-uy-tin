"""Environment settings for multi-sport pipelines (independent of football-data.org)."""

from __future__ import annotations

from dataclasses import dataclass
import os

from dotenv import load_dotenv


@dataclass(frozen=True)
class MultiSportSettings:
    supabase_url: str
    supabase_service_role_key: str


def load_multisport_settings() -> MultiSportSettings:
    """Load Supabase credentials required by multi-sport pipelines."""
    load_dotenv()
    missing = [
        key
        for key in ("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY")
        if not os.getenv(key)
    ]
    if missing:
        raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")
    return MultiSportSettings(
        supabase_url=os.environ["SUPABASE_URL"],
        supabase_service_role_key=os.environ["SUPABASE_SERVICE_ROLE_KEY"],
    )
