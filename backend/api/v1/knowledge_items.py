"""Compat KnowledgeItem contract backed by the independent KnowledgeItem entity."""

import json
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from core.database import get_db
from models.models import KnowledgeItem
from services.asset_service import AssetService

router = APIRouter()

def _metadata(raw_value: Optional[str]) -> Dict[str, Any]:
    if not raw_value:
        return {}
    try:
        parsed = json.loads(raw_value)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}


def _to_knowledge_item(item: KnowledgeItem) -> Dict[str, Any]:
    return {
        "knowledge_id": item.id,
        "id": item.id,
        "title": item.type,
        "summary": item.content,
        "tenant_id": "default",
        "source_asset_id": item.asset_id,
        "asset_id": item.asset_id,
        "type": item.type,
        "tags": _metadata(item.metadata_json).get("tags", []),
        "created_at": item.created_at.isoformat() if item.created_at else None,
        "confidence": item.confidence / 100 if item.confidence is not None else None,
        "citation": {
            "file_id": item.file_id,
        },
        "metadata": _metadata(item.metadata_json),
    }


@router.get("")
async def list_knowledge_items(
    tenant_id: str = Query("default"),
    source_asset_id: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    AssetService(db).sync_assets_from_files()
    query = db.query(KnowledgeItem)

    if source_asset_id:
        query = query.filter(KnowledgeItem.asset_id == source_asset_id)

    if q:
        query = query.filter(KnowledgeItem.content.ilike(f"%{q}%"))

    total = query.count()
    start = (page - 1) * page_size
    items = [_to_knowledge_item(item) for item in query.offset(start).limit(page_size).all()]

    return {
        "success": True,
        "data": {
            "knowledge_items": items,
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size,
            "tenant_id": tenant_id,
        },
        "message": "Knowledge items retrieved",
    }


@router.get("/{knowledge_id}")
async def get_knowledge_item(
    knowledge_id: str,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    AssetService(db).sync_assets_from_files()
    item = db.get(KnowledgeItem, knowledge_id)
    if not item:
        raise HTTPException(status_code=404, detail="KnowledgeItem not found")

    return {
        "success": True,
        "data": _to_knowledge_item(item),
        "message": "Knowledge item retrieved",
    }
