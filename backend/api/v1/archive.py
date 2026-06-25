"""
Archive API Endpoints

Handles archived files and knowledge base.
"""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from core.database import get_db
from repositories import ArchiveRepo
from services.archive_service import ArchiveService

router = APIRouter()


class ArchiveResponse(BaseModel):
    id: str
    name: str
    path: str
    project: str = None
    tags: List[str] = []
    created_at: str


class ArchiveListResponse(BaseModel):
    archives: List[ArchiveResponse]
    total: int
    page: int
    page_size: int


@router.get("")
async def get_archives(
    project: Optional[str] = Query(None, description="Filter by project"),
    project_id: Optional[str] = Query(None, description="Filter by project id"),
    client_id: Optional[str] = Query(None, description="Filter by client id"),
    file_type: Optional[str] = Query(None, description="Filter by file type"),
    tag: Optional[str] = Query(None, description="Filter by tag"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = ArchiveRepo(db)
    resolved_project_id = project_id or project
    if resolved_project_id:
        archives = repo.list_by_project(resolved_project_id, skip=(page-1)*page_size, limit=page_size)
    elif client_id:
        archives = repo.list_by_client(client_id, skip=(page-1)*page_size, limit=page_size)
    else:
        archives = repo.list_all(skip=(page-1)*page_size, limit=page_size)

    items = [
        {
            "id": a.id,
            "file_id": a.file_id,
            "name": a.file.name if a.file else "",
            "path": a.archived_path,
            "source_path": a.original_path,
            "target_path": a.archived_path,
            "size": a.file.size if a.file else 0,
            "file_type": a.file.file_type if a.file else None,
            "project": a.project.name if a.project else None,
            "project_id": a.project_id,
            "client_id": a.client_id,
            "operation": a.operation.value if a.operation else None,
            "status": "success",
            "tags": [],
            "created_at": a.created_at.isoformat() if a.created_at else None,
            "archived_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in archives
    ]
    total = repo.count_by_filters(resolved_project_id, client_id)

    return {
        "success": True,
        "data": {
            "files": items,
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size,
        },
        "message": "Archives retrieved successfully",
    }


class ArchiveFilesRequest(BaseModel):
    file_ids: List[str] = []
    file_id: Optional[str] = None
    project_id: Optional[str] = None
    client_id: Optional[str] = None


@router.post("")
async def create_archive(
    request: ArchiveFilesRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    file_ids = list(request.file_ids)
    if request.file_id:
        file_ids.append(request.file_id)
    result = ArchiveService(db).archive_files(
        file_ids,
        operation="copy",
        project_id=request.project_id,
        client_id=request.client_id,
    )

    return {
        "success": True,
        "message": f"Archived {result['archived']} file(s)",
        "data": {
            **result,
        },
    }


@router.delete("/{archive_id}")
async def delete_archive(
    archive_id: str,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = ArchiveRepo(db)
    ok = repo.delete(archive_id)
    if not ok:
        return {"success": False, "message": f"Archive {archive_id} not found"}
    return {"success": True, "message": f"Archive {archive_id} deleted"}
