from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from models.models import RecentAccess


class RecentAccessRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[RecentAccess]:
        return self._db.get(RecentAccess, id)

    def list_recent(self, skip: int = 0, limit: int = 20) -> List[RecentAccess]:
        """Get recent accesses ordered by last_accessed descending"""
        return (
            self._db.query(RecentAccess)
            .order_by(desc(RecentAccess.last_accessed))
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create(self, obj: RecentAccess) -> RecentAccess:
        self._db.add(obj)
        self._db.commit()
        self._db.refresh(obj)
        return obj

    def update(self, obj: RecentAccess) -> RecentAccess:
        self._db.commit()
        self._db.refresh(obj)
        return obj

    def upsert_by_category(self, category: str, label: str, folder_path: str, file_count: int = 0) -> RecentAccess:
        """Update or create record by category"""
        import uuid
        from datetime import datetime
        existing = self._db.query(RecentAccess).filter(RecentAccess.category == category).first()
        if existing:
            existing.label = label
            existing.folder_path = folder_path
            existing.file_count = file_count
            existing.last_accessed = datetime.utcnow()
            self._db.commit()
            self._db.refresh(existing)
            return existing
        else:
            new_obj = RecentAccess(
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