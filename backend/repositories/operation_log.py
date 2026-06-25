from typing import List, Optional

from sqlalchemy.orm import Session

from models.models import OperationLog


class OperationLogRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[OperationLog]:
        return self._db.get(OperationLog, id)

    def list_all(self, skip: int = 0, limit: int = 100) -> List[OperationLog]:
        return (
            self._db.query(OperationLog)
            .order_by(OperationLog.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def list_by_file(self, file_id: str, skip: int = 0, limit: int = 100) -> List[OperationLog]:
        return (
            self._db.query(OperationLog)
            .filter(OperationLog.file_id == file_id)
            .order_by(OperationLog.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def count(self) -> int:
        return self._db.query(OperationLog).count()
