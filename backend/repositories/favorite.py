from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from models.models import Favorite


class FavoriteRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[Favorite]:
        return self._db.get(Favorite, id)

    def list_all(self, skip: int = 0, limit: int = 100) -> List[Favorite]:
        """Get all favorites ordered by last_accessed descending"""
        return (
            self._db.query(Favorite)
            .order_by(desc(Favorite.last_accessed))
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create(self, obj: Favorite) -> Favorite:
        self._db.add(obj)
        self._db.commit()
        self._db.refresh(obj)
        return obj

    def update(self, obj: Favorite) -> Favorite:
        self._db.commit()
        self._db.refresh(obj)
        return obj

    def upsert_by_category(self, category: str, label: str, folder_path: str, file_count: int = 0) -> Favorite:
        """Update or create record by category"""
        import uuid
        from datetime import datetime
        existing = self._db.query(Favorite).filter(Favorite.category == category).first()
        if existing:
            existing.label = label
            existing.folder_path = folder_path
            existing.file_count = file_count
            existing.last_accessed = datetime.utcnow()
            self._db.commit()
            self._db.refresh(existing)
            return existing
        else:
            new_obj = Favorite(
                id=str(uuid.uuid4()),
                category=category,
                label=label,
                folder_path=folder_path,
                file_count=file_count,
                last_accessed=datetime.utcnow()
            )
            self._db.add(new_obj)
            self._db.commit()
            self._db.refresh(new_obj)
            return new_obj