"""
Archive transaction service.

Keeps the user-confirmed archive operation in one business boundary:
validate source file -> copy to archive -> write archive record -> update file
status. This is the upstream asset-governance side of the Guli product family.
"""

import shutil
import uuid
import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

from sqlalchemy.orm import Session

from core.config import settings
from models.models import Archive, ArchiveOperation, File, FileStatus, OperationLog


class ArchiveService:
    def __init__(self, db: Session, archive_root: Optional[str] = None):
        self._db = db
        self._archive_root = Path(archive_root or settings.archive_root)

    def archive_files(
        self,
        file_ids: Iterable[str],
        operation: str = "copy",
        project_id: Optional[str] = None,
        client_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        unique_ids = list(dict.fromkeys(file_ids))
        results = [
            self.archive_file(file_id, operation, project_id, client_id)
            for file_id in unique_ids
        ]
        archived = sum(1 for result in results if result["status"] == "success")

        return {
            "archived": archived,
            "processed": archived,
            "processed_count": archived,
            "affected": archived,
            "file_ids": unique_ids,
            "results": results,
        }

    def archive_file(
        self,
        file_id: str,
        operation: str = "copy",
        project_id: Optional[str] = None,
        client_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        target_path: Optional[Path] = None

        try:
            archive_operation = ArchiveOperation(operation)
            file = self._db.get(File, file_id)
            if not file:
                self._record_operation_log(
                    action="archive",
                    status="failed",
                    error_message="File not found",
                )
                self._db.commit()
                return {"file_id": file_id, "status": "failed", "error": "File not found"}

            source_path = Path(file.path)
            if not source_path.exists() or not source_path.is_file():
                self._record_operation_log(
                    action="archive",
                    status="failed",
                    file_id=file.id,
                    project_id=project_id or file.project_id,
                    client_id=client_id or file.client_id,
                    source_path=str(source_path),
                    error_message=f"Source file not found: {file.path}",
                )
                self._db.commit()
                return {
                    "file_id": file_id,
                    "status": "failed",
                    "error": f"Source file not found: {file.path}",
                }

            now = datetime.utcnow()
            original_status = file.status.value if file.status else FileStatus.PENDING.value
            target_path = self._build_target_path(file, project_id, now)
            target_path.parent.mkdir(parents=True, exist_ok=True)

            if archive_operation == ArchiveOperation.COPY:
                shutil.copy2(source_path, target_path)
            elif archive_operation == ArchiveOperation.MOVE:
                shutil.move(str(source_path), target_path)
                file.path = str(target_path)
            else:
                target_path = source_path

            archive = Archive(
                id=str(uuid.uuid4()),
                file_id=file.id,
                original_path=str(source_path),
                archived_path=str(target_path),
                operation=archive_operation,
                project_id=project_id or file.project_id,
                client_id=client_id or file.client_id,
                created_at=now,
            )
            file.status = FileStatus.ARCHIVED
            file.archived_at = now
            file.updated_at = now

            self._db.add(archive)
            self._record_operation_log(
                action="archive",
                status="success",
                file_id=file.id,
                archive_id=archive.id,
                project_id=archive.project_id,
                client_id=archive.client_id,
                source_path=archive.original_path,
                target_path=archive.archived_path,
                rollback_data={
                    "file_id": file.id,
                    "archive_id": archive.id,
                    "original_status": original_status,
                    "source_path": archive.original_path,
                    "target_path": archive.archived_path,
                    "operation": archive.operation.value,
                },
            )
            self._db.commit()
            self._db.refresh(archive)
            self._db.refresh(file)

            return {
                "file_id": file.id,
                "archive_id": archive.id,
                "status": "success",
                "source_path": archive.original_path,
                "target_path": archive.archived_path,
                "operation": archive.operation.value,
            }
        except Exception as exc:
            self._db.rollback()
            if target_path and target_path.exists() and operation == ArchiveOperation.COPY.value:
                target_path.unlink()
            self._record_operation_log(
                action="archive",
                status="failed",
                file_id=file_id,
                target_path=str(target_path) if target_path else None,
                error_message=str(exc),
            )
            self._db.commit()
            return {"file_id": file_id, "status": "failed", "error": str(exc)}

    def _build_target_path(
        self,
        file: File,
        project_id: Optional[str],
        archived_at: datetime,
    ) -> Path:
        year = str(archived_at.year)
        project_folder = project_id or file.project_id or "general"
        return self._archive_root / year / project_folder / file.name

    def _record_operation_log(
        self,
        action: str,
        status: str,
        file_id: Optional[str] = None,
        archive_id: Optional[str] = None,
        project_id: Optional[str] = None,
        client_id: Optional[str] = None,
        source_path: Optional[str] = None,
        target_path: Optional[str] = None,
        error_message: Optional[str] = None,
        rollback_data: Optional[Dict[str, Any]] = None,
    ) -> OperationLog:
        log = OperationLog(
            id=str(uuid.uuid4()),
            action=action,
            status=status,
            file_id=file_id,
            archive_id=archive_id,
            project_id=project_id,
            client_id=client_id,
            source_path=source_path,
            target_path=target_path,
            error_message=error_message,
            rollback_data=json.dumps(rollback_data, ensure_ascii=False) if rollback_data else None,
            created_at=datetime.utcnow(),
        )
        self._db.add(log)
        return log
