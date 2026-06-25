"""Compat SourceAsset contract backed by the independent SourceAsset entity."""

import json
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from core.database import get_db
from models.models import SourceAsset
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


def _to_source_asset(asset: SourceAsset) -> Dict[str, Any]:
    metadata = _metadata(asset.metadata_json)
    return {
        "asset_id": asset.id,
        "id": asset.id,
        "workspace_id": asset.workspace_id,
        "title": asset.title,
        "asset_type": asset.type,
        "status": "ready",
        "tenant_id": asset.workspace_id,
        "created_at": asset.created_at.isoformat() if asset.created_at else None,
        "updated_at": asset.updated_at.isoformat() if asset.updated_at else None,
        "source_url": asset.source_url,
        "summary": asset.description,
        "tags": metadata.get("tags", []),
        "file_id": asset.file_id,
        "file_type": asset.extension,
        "mime_type": asset.mime_type,
        "origin": asset.origin,
        "storage_path": asset.storage_path,
        "preview_url": asset.preview_url,
        "thumbnail_url": asset.thumbnail_url,
        "metadata": metadata,
    }


@router.get("")
async def list_source_assets(
    tenant_id: str = Query("default"),
    status: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    AssetService(db).sync_assets_from_files()
    query = db.query(SourceAsset)

    if q:
        query = query.filter(SourceAsset.title.ilike(f"%{q}%"))
    if status == "parsed":
        query = query.filter(SourceAsset.storage_path.isnot(None))

    total = query.count()
    assets = query.offset((page - 1) * page_size).limit(page_size).all()
    items = [_to_source_asset(asset) for asset in assets]

    return {
        "success": True,
        "data": {
            "source_assets": items,
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size,
            "tenant_id": tenant_id,
        },
        "message": "Source assets retrieved",
    }


@router.get("/{asset_id}")
async def get_source_asset(
    asset_id: str,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    AssetService(db).sync_assets_from_files()
    asset = db.get(SourceAsset, asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="SourceAsset not found")

    return {
        "success": True,
        "data": _to_source_asset(asset),
        "message": "Source asset retrieved",
    }
