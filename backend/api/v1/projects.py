"""
Project API Endpoints

Handles project management.
"""

from typing import Any, Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from core.database import get_db
from models.models import Project
from repositories import ProjectRepo

router = APIRouter()


class ProjectResponse(BaseModel):
    id: str
    name: str
    description: str = ""
    client: str = None
    created_at: str
    file_count: int = 0


class CreateProjectRequest(BaseModel):
    name: str
    description: str = ""
    client: str = None


class UpdateProjectRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    client: Optional[str] = None


@router.get("")
async def get_projects(
    client: Optional[str] = Query(None, description="Filter by client"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = ProjectRepo(db)
    project_list = repo.list_all()
    return {
        "success": True,
        "data": {
            "projects": [{"id": p.id, "name": p.name, "color": p.color} for p in project_list],
            "items": [],
            "total": len(project_list),
        },
        "message": "Projects retrieved",
    }


@router.get("/{project_id}")
async def get_project(project_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Get a single project by ID.

    Returns: { success: bool, data: ProjectResponse, message: str }
    """
    repo = ProjectRepo(db)
    project = repo.get(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return {
        "success": True,
        "data": {
            "id": project.id,
            "name": project.name,
            "description": project.description or "",
            "client": project.client_id,
            "created_at": project.created_at.isoformat() if project.created_at else "",
            "file_count": 0,
        },
        "message": "Project retrieved successfully",
    }


@router.post("")
async def create_project(request: CreateProjectRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Create a new project.

    Request: { name: str, description: str, client: str }
    Returns: { success: bool, data: ProjectResponse, message: str }
    """
    project = Project(
        id=str(uuid.uuid4()),
        name=request.name,
        description=request.description,
        client_id=request.client,
    )
    repo = ProjectRepo(db)
    created = repo.create(project)
    return {
        "success": True,
        "data": {
            "id": created.id,
            "name": created.name,
            "description": created.description or "",
            "client": created.client_id,
            "created_at": created.created_at.isoformat() if created.created_at else "",
            "file_count": 0,
        },
        "message": "Project created successfully",
    }


@router.patch("/{project_id}")
async def update_project(
    project_id: str, request: UpdateProjectRequest, db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Update an existing project.

    Request: { name?: str, description?: str, client?: str }
    Returns: { success: bool, data: ProjectResponse, message: str }
    """
    repo = ProjectRepo(db)
    update_data = {}
    if request.name is not None:
        update_data["name"] = request.name
    if request.description is not None:
        update_data["description"] = request.description
    if request.client is not None:
        update_data["client_id"] = request.client

    project = repo.update(project_id, **update_data)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return {
        "success": True,
        "data": {
            "id": project.id,
            "name": project.name,
            "description": project.description or "",
            "client": project.client_id,
            "created_at": project.created_at.isoformat() if project.created_at else "",
            "file_count": 0,
        },
        "message": "Project updated successfully",
    }


@router.delete("/{project_id}")
async def delete_project(project_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Delete a project.

    Returns: { success: bool, data: {}, message: str }
    """
    repo = ProjectRepo(db)
    deleted = repo.delete(project_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Project not found")
    return {
        "success": True,
        "data": {},
        "message": "Project deleted successfully",
    }
