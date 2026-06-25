"""
Recent Access API Endpoints

Returns recent accessed folder categories.
"""

from typing import Any, Dict
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from core.database import get_db
from repositories import RecentAccessRepo

router = APIRouter()


class RecentAccessItem(BaseModel):
    id: str
    category: str
    label: str
    folder_path: str
    last_accessed: str
    file_count: int


class RecentAccessResponse(BaseModel):
    recent_accesses: list[RecentAccessItem]


@router.get("")
async def get_recent_accesses(
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    Get recent accesses ordered by last_accessed descending.

    Returns: { success: true, data: { recent_accesses: [...] }, message: "OK" }
    """
    repo = RecentAccessRepo(db)
    recent_list = repo.list_recent(limit=20)

    return {
        "success": True,
        "data": {
            "recent_accesses": [
                {
                    "id": item.id,
                    "category": item.category,
                    "label": item.label,
                    "folder_path": item.folder_path,
                    "last_accessed": item.last_accessed.isoformat() if item.last_accessed else None,
                    "file_count": item.file_count,
                }
                for item in recent_list
            ]
        },
        "message": "OK",
    }