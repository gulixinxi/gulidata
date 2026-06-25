import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from models.models import AssetRelation, Base, File, KnowledgeItem, SourceAsset
from repositories.asset_relation import AssetRelationRepo
from repositories.knowledge_item import KnowledgeItemRepo
from repositories.source_asset import SourceAssetRepo


def _asset_type_for(file_obj: File) -> str:
    extension = (file_obj.file_type or "").lstrip(".").lower()
    image_types = {"png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "image"}
    video_types = {"mp4", "mov", "avi", "mkv", "wmv", "video"}
    audio_types = {"mp3", "wav", "aac", "ogg", "flac", "audio"}
    document_types = {"pdf", "doc", "docx", "txt", "md", "rtf", "odt", "xls", "xlsx", "csv", "document", "spreadsheet"}
    if extension in image_types:
        return "image"
    if extension in video_types:
        return "video"
    if extension in audio_types:
        return "audio"
    if extension in document_types:
        return "document"
    return "note"


def _origin_for(file_obj: File) -> str:
    extension = (file_obj.file_type or "").lstrip(".").lower()
    if extension in {"png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "pdf"}:
        return "ocr"
    return "import"


def _metadata_for_file(file_obj: File) -> Dict[str, Any]:
    return {
        "fileId": file_obj.id,
        "status": file_obj.status.value if file_obj.status else None,
        "projectId": file_obj.project_id,
        "clientId": file_obj.client_id,
        "summary": file_obj.summary,
        "topic": file_obj.topic,
        "riskLevel": file_obj.risk_level,
    }


def _metadata_from_asset(asset: SourceAsset) -> Dict[str, Any]:
    if not asset.metadata_json:
        return {}
    try:
        parsed = json.loads(asset.metadata_json)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}


class AssetService:
    def __init__(self, db: Session):
        self._db = db
        self._source_assets = SourceAssetRepo(db)
        self._knowledge_items = KnowledgeItemRepo(db)
        self._relations = AssetRelationRepo(db)

    def sync_assets_from_files(self) -> Dict[str, int]:
        self.ensure_schema()
        files = self._db.query(File).all()
        created_assets = 0
        created_knowledge = 0

        for file_obj in files:
            asset = self._source_assets.get_by_file_id(file_obj.id)
            extension = Path(file_obj.path).suffix.lstrip(".").lower() or (file_obj.file_type or "")
            metadata_json = json.dumps(_metadata_for_file(file_obj), ensure_ascii=False)
            base_payload = {
                "workspace_id": "default",
                "type": _asset_type_for(file_obj),
                "title": file_obj.name,
                "description": file_obj.summary,
                "mime_type": file_obj.mime_type,
                "extension": extension,
                "size": file_obj.size or 0,
                "hash": file_obj.hash,
                "fingerprint": file_obj.hash or file_obj.path,
                "origin": _origin_for(file_obj),
                "storage_path": file_obj.path,
                "metadata_json": metadata_json,
                "updated_at": file_obj.updated_at or datetime.utcnow(),
            }
            if asset:
                self._source_assets.update(asset, **base_payload)
            else:
                asset = self._source_assets.create(
                    SourceAsset(
                        id=file_obj.id,
                        file_id=file_obj.id,
                        created_at=file_obj.created_at or datetime.utcnow(),
                        **base_payload,
                    )
                )
                created_assets += 1

            created_knowledge += self._sync_knowledge_items(asset, file_obj)

        self._sync_relations()
        return {"assets": created_assets, "knowledge_items": created_knowledge}

    def _sync_knowledge_items(self, asset: SourceAsset, file_obj: File) -> int:
        created = 0
        if file_obj.summary:
            created += self._upsert_knowledge_item(
                asset=asset,
                file_obj=file_obj,
                item_type="summary",
                content=file_obj.summary,
                confidence=85,
                metadata={"source": "file.summary", "title": file_obj.name},
            )
        if file_obj.tags:
            tag_content = ", ".join(tag.name for tag in file_obj.tags)
            if tag_content:
                created += self._upsert_knowledge_item(
                    asset=asset,
                    file_obj=file_obj,
                    item_type="tag",
                    content=tag_content,
                    confidence=100,
                    metadata={"tags": [tag.name for tag in file_obj.tags]},
                )
        if _origin_for(file_obj) == "ocr":
            content = file_obj.summary or f"{file_obj.name} 等待 OCR 文本沉淀"
            created += self._upsert_knowledge_item(
                asset=asset,
                file_obj=file_obj,
                item_type="ocr_text",
                content=content,
                confidence=60 if file_obj.summary else 20,
                metadata={"source": "ocr-candidate"},
            )
        return created

    def _upsert_knowledge_item(
        self,
        asset: SourceAsset,
        file_obj: File,
        item_type: str,
        content: str,
        confidence: int,
        metadata: Dict[str, Any],
    ) -> int:
        existing = self._knowledge_items.get_by_asset_and_type(asset.id, item_type)
        payload = {
            "content": content,
            "confidence": confidence,
            "metadata_json": json.dumps(metadata, ensure_ascii=False),
        }
        if existing:
            self._knowledge_items.update(existing, **payload)
            return 0

        self._knowledge_items.create(
            KnowledgeItem(
                id=str(uuid.uuid4()),
                asset_id=asset.id,
                file_id=file_obj.id,
                type=item_type,
                created_at=file_obj.updated_at or datetime.utcnow(),
                **payload,
            )
        )
        return 1

    def _sync_relations(self) -> None:
        assets = self._source_assets.list_all(limit=5000)
        by_hash: Dict[str, List[SourceAsset]] = {}
        by_project: Dict[str, List[SourceAsset]] = {}
        by_client: Dict[str, List[SourceAsset]] = {}
        for asset in assets:
            if asset.hash:
                by_hash.setdefault(asset.hash, []).append(asset)
            metadata = _metadata_from_asset(asset)
            project_id = metadata.get("projectId")
            client_id = metadata.get("clientId")
            if isinstance(project_id, str) and project_id:
                by_project.setdefault(project_id, []).append(asset)
            if isinstance(client_id, str) and client_id:
                by_client.setdefault(client_id, []).append(asset)

        existing_relations = {
            (relation.source_asset_id, relation.target_asset_id, relation.relation_type)
            for relation in self._relations.list_all(limit=5000)
        }

        for group in by_hash.values():
            if len(group) < 2:
                continue
            primary = group[0]
            for duplicate in group[1:]:
                key = (duplicate.id, primary.id, "duplicate_of")
                if key in existing_relations:
                    continue
                relation = AssetRelation(
                    id=str(uuid.uuid4()),
                    source_asset_id=duplicate.id,
                    target_asset_id=primary.id,
                    relation_type="duplicate_of",
                    metadata_json=json.dumps({"reason": "same-hash"}, ensure_ascii=False),
                    created_at=datetime.utcnow(),
                )
                self._relations.create(relation)
                existing_relations.add(key)

        for project_id, group in by_project.items():
            if len(group) < 2:
                continue
            primary = group[0]
            for related in group[1:]:
                key = (related.id, primary.id, "related_to")
                if key in existing_relations:
                    continue
                relation = AssetRelation(
                    id=str(uuid.uuid4()),
                    source_asset_id=related.id,
                    target_asset_id=primary.id,
                    relation_type="related_to",
                    metadata_json=json.dumps({"projectId": project_id}, ensure_ascii=False),
                    created_at=datetime.utcnow(),
                )
                self._relations.create(relation)
                existing_relations.add(key)

        for client_id, group in by_client.items():
            if len(group) < 2:
                continue
            primary = group[0]
            for related in group[1:]:
                key = (related.id, primary.id, "belongs_to_collection")
                if key in existing_relations:
                    continue
                relation = AssetRelation(
                    id=str(uuid.uuid4()),
                    source_asset_id=related.id,
                    target_asset_id=primary.id,
                    relation_type="belongs_to_collection",
                    metadata_json=json.dumps({"clientId": client_id}, ensure_ascii=False),
                    created_at=datetime.utcnow(),
                )
                self._relations.create(relation)
                existing_relations.add(key)

    def get_asset_relations(self, asset_id: Optional[str] = None) -> List[AssetRelation]:
        self.sync_assets_from_files()
        if asset_id:
            return self._relations.list_for_asset(asset_id)
        return self._relations.list_all()

    def ensure_schema(self) -> None:
        Base.metadata.create_all(bind=self._db.get_bind())
