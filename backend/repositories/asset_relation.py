from sqlalchemy.orm import Session
from typing import List

from models.models import AssetRelation


class AssetRelationRepo:
    def __init__(self, db: Session):
        self._db = db

    def list_all(self, skip: int = 0, limit: int = 200) -> List[AssetRelation]:
        return (
            self._db.query(AssetRelation)
            .order_by(AssetRelation.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def list_for_asset(self, asset_id: str) -> List[AssetRelation]:
        return (
            self._db.query(AssetRelation)
            .filter(
                (AssetRelation.source_asset_id == asset_id)
                | (AssetRelation.target_asset_id == asset_id)
            )
            .order_by(AssetRelation.created_at.desc())
            .all()
        )

    def create(self, relation: AssetRelation) -> AssetRelation:
        self._db.add(relation)
        self._db.commit()
        self._db.refresh(relation)
        return relation
