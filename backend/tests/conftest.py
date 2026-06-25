from __future__ import annotations

import sys
from pathlib import Path


BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent

for import_path in (REPO_ROOT, BACKEND_DIR):
    path_str = str(import_path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)
