"""
Runtime configuration shared by the backend launcher, desktop shell, and UI.
"""

from __future__ import annotations

import json
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict

from core.config import DEFAULT_DATA_DIR, settings

RUNTIME_FILE = Path(os.getenv("GULIDATA_RUNTIME_FILE", DEFAULT_DATA_DIR / "runtime.json"))


def build_runtime_config(host: str | None = None, port: int | None = None) -> Dict[str, Any]:
    resolved_host = host or settings.api_host
    resolved_port = int(port or settings.api_port)
    api_origin_host = "127.0.0.1" if resolved_host in {"0.0.0.0", "::"} else resolved_host
    api_origin = os.getenv("GULIDATA_API_ORIGIN") or f"http://{api_origin_host}:{resolved_port}"
    return {
        "apiHost": resolved_host,
        "apiPort": resolved_port,
        "apiOrigin": api_origin.rstrip("/"),
        "updatedAt": datetime.utcnow().isoformat() + "Z",
    }


def write_runtime_config(host: str | None = None, port: int | None = None) -> Dict[str, Any]:
    payload = build_runtime_config(host, port)
    RUNTIME_FILE.parent.mkdir(parents=True, exist_ok=True)
    RUNTIME_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


def read_runtime_config() -> Dict[str, Any]:
    if RUNTIME_FILE.exists():
        try:
            return json.loads(RUNTIME_FILE.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            pass
    return build_runtime_config()
