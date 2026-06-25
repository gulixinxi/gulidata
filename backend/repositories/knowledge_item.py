from sqlalchemy.orm import Session
from typing import List, Optional

from models.models import KnowledgeItem


class KnowledgeItemRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, knowledge_id: str) -> Optional[KnowledgeItem]:
        return self._db.get(KnowledgeItem, knowledge_id)

    def list_all(self, skip: int = 0, limit: int = 100) -> List[KnowledgeItem]:
        return (
            self._db.query(KnowledgeItem)
            .order_by(KnowledgeItem.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def list_by_asset(self, asset_id: str) -> List[KnowledgeItem]:
        return (
            self._db.query(KnowledgeItem)
            .filter(KnowledgeItem.asset_id == asset_id)
            .order_by(KnowledgeItem.created_at.desc())
            .all()
        )

    def get_by_asset_and_type(self, asset_id: str, item_type: str) -> Optional[KnowledgeItem]:
        return (
            self._db.query(KnowledgeItem)
            .filter(KnowledgeItem.asset_id == asset_id, KnowledgeItem.type == item_type)
            .first()
        )

    def create(self, item: KnowledgeItem) -> KnowledgeItem:
        self._db.add(item)
        self._db.commit()
        self._db.refresh(item)
        return item

    def update(self, item: KnowledgeItem, **kwargs) -> KnowledgeItem:
        for key, value in kwargs.items():
            if value is not None and hasattr(item, key):
                setattr(item, key, value)
        self._db.commit()
        self._db.refresh(item)
        return item
