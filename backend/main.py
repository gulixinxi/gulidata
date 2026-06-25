"""GuliData FastAPI Backend."""

import logging
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
import sys
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Keep imports stable whether the app is started from the repository root or
# from the backend directory.
BACKEND_DIR = Path(__file__).resolve().parent
REPO_ROOT = BACKEND_DIR.parent
for import_path in (BACKEND_DIR, REPO_ROOT):
    path_str = str(import_path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)

from api.v1 import files, archive, search, projects, clients, tags, rules, actions, ai, settings, analytics, duplicates, recent, favorites, source_assets, knowledge_items, assets
from core.config import settings as app_settings
from core.database import init_database
from core.runtime import write_runtime_config


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_database()
    write_runtime_config(app_settings.api_host, app_settings.api_port)
    yield


app = FastAPI(title="GuliData API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origins,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1):\d+",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers with concrete implementations that MUST take priority
# files.router, archive.router get their own path prefix to avoid conflicts
app.include_router(files.router, prefix="/api/v1/files", tags=["files"])
app.include_router(archive.router, prefix="/api/v1/archives", tags=["archive"])
app.include_router(archive.router, prefix="/api/v1/archive", tags=["archive"])
app.include_router(search.router, prefix="/api/v1/search", tags=["search"])
app.include_router(tags.router, prefix="/api/v1/tags", tags=["tags"])
app.include_router(rules.router, prefix="/api/v1/rules", tags=["rules"])
app.include_router(actions.router, prefix="/api/v1/actions", tags=["actions"])
app.include_router(ai.router, prefix="/api/v1/ai", tags=["ai"])
app.include_router(settings.router, prefix="/api/v1/settings", tags=["settings"])
app.include_router(projects.router, prefix="/api/v1/projects", tags=["projects"])
app.include_router(clients.router, prefix="/api/v1/clients", tags=["clients"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["analytics"])
app.include_router(duplicates.router, prefix="/api/v1/duplicates", tags=["duplicates"])
app.include_router(recent.router, prefix="/api/v1/recent-accesses", tags=["recent-accesses"])
app.include_router(favorites.router, prefix="/api/v1/favorites", tags=["favorites"])
app.include_router(source_assets.router, prefix="/api/v1/source-assets", tags=["source-assets"])
app.include_router(knowledge_items.router, prefix="/api/v1/knowledge-items", tags=["knowledge-items"])
app.include_router(assets.router, prefix="/api/v1/assets", tags=["assets"])


@app.get("/api/v1/health")
async def health():
    return {"status": "ok", "service": "gulidata"}


def get_disk_usage(path):
    import shutil
    try:
        total, used, free = shutil.disk_usage(path)
        return total, used, free
    except:
        return None, None, None


@app.get("/api/v1/health/detailed")
async def health_detailed():
    """
    Detailed health check with component status.

    Returns status of: PostgreSQL, ChromaDB, archive directory, disk space
    """
    components = {}
    overall_ok = True

    # Check PostgreSQL
    try:
        from core.database import engine
        with engine.connect() as conn:
            from sqlalchemy import text
            conn.execute(text("SELECT 1"))
        components["postgresql"] = {"status": "ok", "message": "Connected"}
    except Exception as e:
        components["postgresql"] = {"status": "error", "message": str(e)}
        overall_ok = False

    # Check ChromaDB
    try:
        import sys
        from pathlib import Path
        backend_parent = Path(__file__).resolve().parent.parent
        sys.path.insert(0, str(backend_parent))
        from packages.ai_core.vector_store import VectorStore
        store = VectorStore()
        count = store._collection.count()
        components["chromadb"] = {"status": "ok", "message": f"Collection has {count} embeddings"}
    except Exception as e:
        components["chromadb"] = {"status": "error", "message": str(e)}
        overall_ok = False

    # Check archive directory
    try:
        from core.config import settings
        archive_path = Path(settings.archive_root)
        if archive_path.exists():
            total, used, free = get_disk_usage(archive_path)
            components["archive_dir"] = {
                "status": "ok",
                "path": str(archive_path),
                "free_gb": round(free / (1024**3), 2)
            }
        else:
            components["archive_dir"] = {
                "status": "warning",
                "message": f"Directory does not exist: {archive_path}"
            }
    except Exception as e:
        components["archive_dir"] = {"status": "error", "message": str(e)}

    return {
        "status": "ok" if overall_ok else "degraded",
        "components": components,
        "timestamp": datetime.now().isoformat()
    }


@app.get("/api/v1/stats")
async def get_stats():
    """
    System statistics and counts.

    Returns: { status, uptime, counts: {files, archives, projects, clients, tags, rules, actions, embeddings} }
    """
    from core.database import SessionLocal
    from models.models import File, Archive, Project, Client, Tag, Rule

    db = SessionLocal()

    try:
        stats = {
            "files": db.query(File).count(),
            "archives": db.query(Archive).count(),
            "projects": db.query(Project).count(),
            "clients": db.query(Client).count(),
            "tags": db.query(Tag).count(),
            "rules": db.query(Rule).count(),
            "embeddings": None,  # ChromaDB check requires special setup
        }

        return {
            "success": True,
            "data": {
                "stats": stats,
                "timestamp": datetime.now().isoformat()
            }
        }
    finally:
        db.close()


def reset_mock_state():
    """No-op for backwards compatibility with existing tests."""
    pass


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=app_settings.api_host, port=app_settings.api_port)
