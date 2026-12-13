from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env", override=False)


@dataclass(frozen=True)
class Settings:
    openai_api_key: str
    openai_model: str
    adzuna_app_id: str
    adzuna_app_key: str
    auth_secret_key: str
    auth_token_ttl_hours: int
    cors_origins: tuple[str, ...]
    request_timeout_seconds: float
    reports_store_path: Path

    @property
    def has_openai(self) -> bool:
        return bool(self.openai_api_key.strip())

    @property
    def has_adzuna(self) -> bool:
        return bool(self.adzuna_app_id.strip() and self.adzuna_app_key.strip())


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    raw_origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
    )
    origins = tuple(origin.strip() for origin in raw_origins.split(",") if origin.strip())
    store_rel = os.getenv("REPORTS_STORE_PATH", "data/reports_store.json")
    store_path = Path(store_rel)
    if not store_path.is_absolute():
        store_path = BACKEND_DIR / store_path
    return Settings(
        openai_api_key=os.getenv("OPENAI_API_KEY", ""),
        openai_model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        adzuna_app_id=os.getenv("ADZUNA_APP_ID", ""),
        adzuna_app_key=os.getenv("ADZUNA_APP_KEY", ""),
        auth_secret_key=os.getenv("AUTH_SECRET_KEY", "").strip(),
        auth_token_ttl_hours=max(1, int(os.getenv("AUTH_TOKEN_TTL_HOURS", "24"))),
        cors_origins=origins,
        request_timeout_seconds=float(os.getenv("REQUEST_TIMEOUT_SECONDS", "15")),
        reports_store_path=store_path,
    )
