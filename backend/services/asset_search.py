import json
import os
import sys
import importlib
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy import or_
from sqlalchemy.orm import Session

from models.models import File, KnowledgeItem, SourceAsset

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "packages"))


_vector_store = None
_embedding_fn = None


def _load_embedding_function():
    global _embedding_fn
    if _embedding_fn is None:
        embeddings_module = importlib.import_module("ai_core.embeddings")
        _embedding_fn = embeddings_module.get_embedding
    return _embedding_fn


def _load_vector_store_class():
    vector_store_module = importlib.import_module("ai_core.vector_store")
    return vector_store_module.VectorStore


def get_vector_store():
    if os.getenv("GULIDATA_DISABLE_VECTOR_SEARCH") == "1":
        raise RuntimeError("Vector search disabled")
    persist_dir = Path("./data/chroma")
    if not persist_dir.exists():
        raise RuntimeError("Chroma store is not initialized; fallback to database search")

    global _vector_store
    if _vector_store is None:
        vector_store_class = _load_vector_store_class()
        _vector_store = vector_store_class(persist_dir=str(persist_dir))
    return _vector_store


def _safe_metadata_text(raw_value: Optional[str]) -> str:
    if not raw_value:
        return ""
    try:
        parsed = json.loads(raw_value)
        if isinstance(parsed, dict):
            return " ".join(str(value) for value in parsed.values() if value is not None)
    except json.JSONDecodeError:
        return raw_value
    return ""


class AssetSearchService:
    def __init__(self, db: Session):
        self._db = db

    def search(self, query: str, page: int = 1, page_size: int = 20) -> Dict[str, Any]:
        normalized_query = query.strip()
        offset = (page - 1) * page_size
        asset_query = self._db.query(SourceAsset)
        vector_results: List[Dict[str, Any]] = []

        if normalized_query:
            try:
                vector_store = get_vector_store()
                embedding = _load_embedding_function()(normalized_query)
                vector_response = vector_store.query(embedding, top_k=page_size * 2)
                ids = vector_response.get("ids", [[]])[0]
                distances = vector_response.get("distances", [[]])[0]
                documents = vector_response.get("documents", [[]])[0]
                if ids:
                    assets = self._db.query(SourceAsset).filter(SourceAsset.file_id.in_(ids)).all()
                    asset_map = {asset.file_id: asset for asset in assets if asset.file_id}
                    for index, file_id in enumerate(ids):
                        asset = asset_map.get(file_id)
                        if not asset:
                            continue
                        vector_results.append(
                            {
                                "kind": "asset",
                                "id": asset.id,
                                "title": asset.title,
                                "snippet": documents[index][:240] if index < len(documents) and documents[index] else (asset.description or ""),
                                "asset_type": asset.type,
                                "score": 1.0 - distances[index] if index < len(distances) and distances[index] <= 1.0 else 0.92,
                            }
                        )
            except Exception:
                vector_results = []

            asset_query = asset_query.filter(
                or_(
                    SourceAsset.title.ilike(f"%{normalized_query}%"),
                    SourceAsset.description.ilike(f"%{normalized_query}%"),
                    SourceAsset.metadata_json.ilike(f"%{normalized_query}%"),
                )
            )

        total_assets = asset_query.count()
        assets = asset_query.offset(offset).limit(page_size).all()

        asset_results = [
            {
                "kind": "asset",
                "id": asset.id,
                "title": asset.title,
                "snippet": asset.description or _safe_metadata_text(asset.metadata_json),
                "asset_type": asset.type,
                "score": 0.9,
            }
            for asset in assets
        ]

        knowledge_query = self._db.query(KnowledgeItem)
        if normalized_query:
            knowledge_query = knowledge_query.filter(
                or_(
                    KnowledgeItem.content.ilike(f"%{normalized_query}%"),
                    KnowledgeItem.metadata_json.ilike(f"%{normalized_query}%"),
                )
            )
        knowledge_items = knowledge_query.offset(offset).limit(page_size).all()

        knowledge_results = [
            {
                "kind": "knowledge",
                "id": item.id,
                "title": item.type,
                "snippet": item.content[:240],
                "asset_id": item.asset_id,
                "score": 0.88,
            }
            for item in knowledge_items
        ]

        file_results: List[Dict[str, Any]] = []
        if normalized_query:
            files = (
                self._db.query(File)
                .filter(or_(File.name.ilike(f"%{normalized_query}%"), File.summary.ilike(f"%{normalized_query}%")))
                .offset(offset)
                .limit(page_size)
                .all()
            )
            file_results = [
                {
                    "kind": "file",
                    "id": file.id,
                    "title": file.name,
                    "snippet": file.summary or "",
                    "asset_id": file.id,
                    "score": 0.8,
                }
                for file in files
            ]

        deduped: List[Dict[str, Any]] = []
        seen_keys = set()
        for item in vector_results + asset_results + knowledge_results + file_results:
            key = (item["kind"], item["id"])
            if key in seen_keys:
                continue
            seen_keys.add(key)
            deduped.append(item)

        return {
            "results": deduped,
            "total": len(deduped),
            "query": normalized_query,
        }
