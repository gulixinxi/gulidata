from sqlalchemy.orm import Session
from typing import List, Optional

from models.models import SourceAsset


class SourceAssetRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, asset_id: str) -> Optional[SourceAsset]:
        return self._db.get(SourceAsset, asset_id)

    def get_by_file_id(self, file_id: str) -> Optional[SourceAsset]:
        return self._db.query(SourceAsset).filter(SourceAsset.file_id == file_id).first()

    def list_all(self, skip: int = 0, limit: int = 100) -> List[SourceAsset]:
        return (
            self._db.query(SourceAsset)
            .order_by(SourceAsset.updated_at.desc(), SourceAsset.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create(self, asset: SourceAsset) -> SourceAsset:
        self._db.add(asset)
        self._db.commit()
        self._db.refresh(asset)
        return asset

    def update(self, asset: SourceAsset, **kwargs) -> SourceAsset:
        for key, value in kwargs.items():
            if value is not None and hasattr(asset, key):
                setattr(asset, key, value)
        self._db.commit()
        self._db.refresh(asset)
        return asset
