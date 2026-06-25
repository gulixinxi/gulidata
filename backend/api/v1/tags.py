"""
Tag API Endpoints

Handles tag management.
"""

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from core.database import get_db
from models.models import Tag
from repositories import TagRepo

router = APIRouter()


class TagResponse(BaseModel):
    id: str
    name: str
    color: str = "#94a3b8"
    file_count: int = 0
    created_at: Optional[str] = None


class TagCreateRequest(BaseModel):
    name: str
    color: str = "#94a3b8"


class TagUpdateRequest(BaseModel):
    name: Optional[str] = None
    color: Optional[str] = None


@router.get("")
async def get_tags(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Get list of tags.

    Returns: { success: bool, data: { tags: [] }, message: str }
    """
    repo = TagRepo(db)
    tag_list = repo.list_all()
    tags = [
        {
            "id": t.id,
            "name": t.name,
            "color": t.color or "#94a3b8",
            "file_count": len(t.files or []),
            "created_at": t.created_at.isoformat() if t.created_at else None,
        }
        for t in tag_list
    ]
    return {
        "success": True,
        "data": {
            "tags": tags,
            "total": len(tags),
        },
        "message": "Tags retrieved successfully",
    }


@router.post("")
async def create_tag(request: TagCreateRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    repo = TagRepo(db)
    existing = repo.get_by_name(request.name.strip())
    if existing:
        raise HTTPException(status_code=409, detail="Tag already exists")

    tag = Tag(
        id=str(uuid.uuid4()),
        name=request.name.strip(),
        color=request.color,
        created_at=datetime.utcnow(),
    )
    saved = repo.create(tag)
    return {
        "success": True,
        "data": {
            "id": saved.id,
            "name": saved.name,
            "color": saved.color or "#94a3b8",
            "file_count": 0,
            "created_at": saved.created_at.isoformat() if saved.created_at else None,
        },
        "message": "Tag created successfully",
    }


@router.put("/{tag_id}")
async def update_tag(
    tag_id: str,
    request: TagUpdateRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = TagRepo(db)
    tag = repo.get(tag_id)
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")

    if request.name is not None:
        name = request.name.strip()
        existing = repo.get_by_name(name)
        if existing and existing.id != tag.id:
            raise HTTPException(status_code=409, detail="Tag already exists")
        tag.name = name

    if request.color is not None:
        tag.color = request.color

    db.add(tag)
    db.commit()
    db.refresh(tag)

    return {
        "success": True,
        "data": {
            "id": tag.id,
            "name": tag.name,
            "color": tag.color or "#94a3b8",
            "file_count": len(tag.files or []),
            "created_at": tag.created_at.isoformat() if tag.created_at else None,
        },
        "message": "Tag updated successfully",
    }


@router.delete("/{tag_id}")
async def delete_tag(tag_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    repo = TagRepo(db)
    deleted = repo.delete(tag_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Tag not found")

    return {
        "success": True,
        "data": {"id": tag_id},
        "message": "Tag deleted successfully",
    }
