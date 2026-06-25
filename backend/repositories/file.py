from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from models.models import File, FileStatus


class FileRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[File]:
        return self._db.get(File, id)

    def get_by_path(self, path: str) -> Optional[File]:
        return self._db.query(File).filter(File.path == path).first()

    def _apply_filters(
        self,
        query,
        status: Optional[str] = None,
        file_type: Optional[str] = None,
    ):
        if status:
            query = query.filter(File.status == FileStatus(status))
        if file_type:
            query = query.filter(File.file_type == file_type)
        return query

    def list_all(self, skip: int = 0, limit: int = 100, file_type: Optional[str] = None) -> List[File]:
        query = self._apply_filters(self._db.query(File), file_type=file_type)
        return query.offset(skip).limit(limit).all()

    def list_by_status(
        self,
        status: str,
        skip: int = 0,
        limit: int = 100,
        file_type: Optional[str] = None,
    ) -> List[File]:
        query = self._apply_filters(self._db.query(File), status=status, file_type=file_type)
        return query.offset(skip).limit(limit).all()

    def list_by_project(self, project_id: str, skip: int = 0, limit: int = 100) -> List[File]:
        return self._db.query(File).filter(File.project_id == project_id).offset(skip).limit(limit).all()

    def list_by_client(self, client_id: str, skip: int = 0, limit: int = 100) -> List[File]:
        return self._db.query(File).filter(File.client_id == client_id).offset(skip).limit(limit).all()

    def update_status(self, file_id: str, status: str) -> Optional[File]:
        file = self.get(file_id)
        if not file:
            return None
        file.status = FileStatus(status)
        file.updated_at = datetime.utcnow()
        self._db.commit()
        self._db.refresh(file)
        return file

    def rename(self, file_id: str, name: str, path: str) -> Optional[File]:
        file = self.get(file_id)
        if not file:
            return None
        file.name = name
        file.path = path
        file.updated_at = datetime.utcnow()
        self._db.commit()
        self._db.refresh(file)
        return file

    def move(self, file_id: str, path: str) -> Optional[File]:
        file = self.get(file_id)
        if not file:
            return None
        file.path = path
        file.updated_at = datetime.utcnow()
        self._db.commit()
        self._db.refresh(file)
        return file

    def save(self, file: File) -> File:
        file.updated_at = datetime.utcnow()
        self._db.add(file)
        self._db.commit()
        self._db.refresh(file)
        return file

    def count_by_status(self) -> dict:
        result = (
            self._db.query(File.status, func.count(File.id))
            .group_by(File.status)
            .all()
        )
        return {str(s): c for s, c in result}

    def create(self, file: File) -> File:
        self._db.add(file)
        self._db.commit()
        self._db.refresh(file)
        return file

    def count(self, status: Optional[str] = None, file_type: Optional[str] = None) -> int:
        query = self._apply_filters(self._db.query(File), status=status, file_type=file_type)
        return query.count()
