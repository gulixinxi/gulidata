import json
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from core.database import get_db
from models.models import KnowledgeItem, SourceAsset
from services.asset_search import AssetSearchService
from services.asset_service import AssetService

router = APIRouter()


def _parse_metadata(raw_value: Optional[str]) -> Dict[str, Any]:
    if not raw_value:
        return {}
    try:
        parsed = json.loads(raw_value)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}


def _asset_payload(asset: SourceAsset) -> Dict[str, Any]:
    return {
        "id": asset.id,
        "workspaceId": asset.workspace_id,
        "type": asset.type,
        "title": asset.title,
        "description": asset.description,
        "mimeType": asset.mime_type,
        "extension": asset.extension,
        "size": asset.size,
        "hash": asset.hash,
        "fingerprint": asset.fingerprint,
        "origin": asset.origin,
        "storagePath": asset.storage_path,
        "sourceUrl": asset.source_url,
        "previewUrl": asset.preview_url,
        "thumbnailUrl": asset.thumbnail_url,
        "metadata": _parse_metadata(asset.metadata_json),
        "createdAt": asset.created_at.isoformat() if asset.created_at else None,
        "updatedAt": asset.updated_at.isoformat() if asset.updated_at else None,
    }


def _knowledge_payload(item: KnowledgeItem) -> Dict[str, Any]:
    return {
        "id": item.id,
        "assetId": item.asset_id,
        "type": item.type,
        "content": item.content,
        "vectorId": item.vector_id,
        "confidence": item.confidence,
        "metadata": _parse_metadata(item.metadata_json),
        "createdAt": item.created_at.isoformat() if item.created_at else None,
    }


@router.get("")
async def list_assets(
    q: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    service = AssetService(db)
    service.sync_assets_from_files()
    query = db.query(SourceAsset)
    if q:
        query = query.filter(SourceAsset.title.ilike(f"%{q}%"))
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    assets = [_asset_payload(asset) for asset in items]
    return {
        "success": True,
        "data": {
            "assets": assets,
            "items": assets,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size,
        },
        "message": "Assets retrieved",
    }


@router.get("/search")
async def search_assets(
    q: str = Query(""),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    AssetService(db).sync_assets_from_files()
    data = AssetSearchService(db).search(q, page=page, page_size=page_size)
    return {
        "success": True,
        "data": data,
        "message": "Asset search completed",
    }


@router.get("/relations")
async def list_asset_relations(
    asset_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    relations = AssetService(db).get_asset_relations(asset_id=asset_id)
    items = [
        {
            "id": relation.id,
            "sourceAssetId": relation.source_asset_id,
            "targetAssetId": relation.target_asset_id,
            "type": relation.relation_type,
            "metadata": _parse_metadata(relation.metadata_json),
            "createdAt": relation.created_at.isoformat() if relation.created_at else None,
        }
        for relation in relations
    ]
    return {"success": True, "data": {"relations": items, "items": items, "total": len(items)}, "message": "Asset relations retrieved"}


@router.get("/{asset_id}")
async def get_asset(asset_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    AssetService(db).sync_assets_from_files()
    asset = db.get(SourceAsset, asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")

    knowledge_items = db.query(KnowledgeItem).filter(KnowledgeItem.asset_id == asset_id).all()
    relations = AssetService(db).get_asset_relations(asset_id=asset_id)
    return {
        "success": True,
        "data": {
            "asset": _asset_payload(asset),
            "knowledgeItems": [_knowledge_payload(item) for item in knowledge_items],
            "relations": [
                {
                    "id": relation.id,
                    "sourceAssetId": relation.source_asset_id,
                    "targetAssetId": relation.target_asset_id,
                    "type": relation.relation_type,
                    "metadata": _parse_metadata(relation.metadata_json),
                }
                for relation in relations
            ],
        },
        "message": "Asset retrieved",
    }
