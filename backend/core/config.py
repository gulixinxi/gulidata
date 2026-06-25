"""
Application Configuration

Loads settings from environment variables with safer local defaults.
"""

import os
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATA_DIR = Path(os.getenv("GULIDATA_DATA_DIR", REPO_ROOT / "data"))
DEFAULT_ARCHIVE_DIR = DEFAULT_DATA_DIR / "archives"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Application
    app_name: str = "GuliData API"
    app_version: str = "1.0.0"
    debug: bool = False

    # CORS
    cors_origins: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ]

    # Database
    database_url: str = f"sqlite:///{(DEFAULT_DATA_DIR / 'gulidata.db').as_posix()}"

    # Archive
    archive_root: str = str(DEFAULT_ARCHIVE_DIR)

    # API
    api_v1_prefix: str = "/api/v1"
    api_host: str = "127.0.0.1"
    api_port: int = 3001

    # File Watching
    watch_paths: List[str] = []
    excluded_paths: List[str] = []

    # AI (delegated to packages/ai-core)
    ai_model: str = "gpt-4"
    ai_temperature: float = 0.7

    # Vector Database (V1: Chroma, V2: pgvector/Milvus)
    vector_db_type: str = "chroma"  # "chroma" | "pgvector" | "milvus"
    chroma_host: str = "localhost"
    chroma_port: int = 8000

    # OCR
    ocr_enabled: bool = True


settings = Settings()
