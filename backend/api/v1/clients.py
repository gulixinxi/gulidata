"""
Client API Endpoints

Handles client management.
"""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from core.database import get_db
from repositories import ClientRepo

router = APIRouter()


class ClientResponse(BaseModel):
    id: str
    name: str
    description: str = ""
    created_at: str


@router.get("")
async def get_clients(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = ClientRepo(db)
    client_list = repo.list_all()
    return {
        "success": True,
        "data": {
            "clients": [{"id": c.id, "name": c.name} for c in client_list],
            "items": [],
            "total": len(client_list),
        },
        "message": "Clients retrieved",
    }


@router.get("/{client_id}")
async def get_client(client_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Get a single client by ID.

    Returns: { success: bool, data: ClientResponse, message: str }
    """
    repo = ClientRepo(db)
    client = repo.get(client_id)
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    return {
        "success": True,
        "data": {
            "id": client.id,
            "name": client.name,
            "description": client.description or "",
            "created_at": client.created_at.isoformat() if client.created_at else "",
        },
        "message": "Client retrieved successfully",
    }
