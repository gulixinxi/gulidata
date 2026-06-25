from sqlalchemy.orm import Session
from typing import List, Optional
from models.models import Archive, ArchiveOperation, File
import uuid


class ArchiveRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[Archive]:
        return self._db.get(Archive, id)

    def list_all(self, skip: int = 0, limit: int = 100) -> List[Archive]:
        return self._db.query(Archive).offset(skip).limit(limit).all()

    def list_by_project(self, project_id: str, skip: int = 0, limit: int = 100) -> List[Archive]:
        return (
            self._db.query(Archive)
            .filter(Archive.project_id == project_id)
            .offset(skip).limit(limit).all()
        )

    def list_by_client(self, client_id: str, skip: int = 0, limit: int = 100) -> List[Archive]:
        return (
            self._db.query(Archive)
            .filter(Archive.client_id == client_id)
            .offset(skip).limit(limit).all()
        )

    def create_archive(
        self,
        file: File,
        archived_path: str,
        operation: str = "move",
        project_id: Optional[str] = None,
        client_id: Optional[str] = None,
    ) -> Archive:
        archive = Archive(
            id=str(uuid.uuid4()),
            file_id=file.id,
            original_path=file.path,
            archived_path=archived_path,
            operation=ArchiveOperation(operation),
            project_id=project_id,
            client_id=client_id,
        )
        self._db.add(archive)
        self._db.commit()
        self._db.refresh(archive)
        return archive

    def delete(self, archive_id: str) -> bool:
        archive = self.get(archive_id)
        if not archive:
            return False
        self._db.delete(archive)
        self._db.commit()
        return True

    def count(self) -> int:
        return self._db.query(Archive).count()

    def count_by_filters(
        self,
        project_id: Optional[str] = None,
        client_id: Optional[str] = None,
    ) -> int:
        query = self._db.query(Archive)
        if project_id:
            query = query.filter(Archive.project_id == project_id)
        if client_id:
            query = query.filter(Archive.client_id == client_id)
        return query.count()
