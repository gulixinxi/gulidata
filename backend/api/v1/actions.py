"""
操作执行 API (V1-SUGGEST-002)

批量确认和执行 AI 整理建议，支持回滚。
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from datetime import datetime
from sqlalchemy.orm import Session
import uuid
import logging
import shutil
import os

from core.database import get_db
from repositories.file import FileRepo
from repositories.operation_log import OperationLogRepo
from core.config import settings
from models.models import FileStatus
from services.rule_learner import observe_action

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory action history store (key: action_id)
_action_history: Dict[str, dict] = {}


class ExecuteBatchRequest(BaseModel):
    """批量执行请求"""
    file_ids: List[str]
    action: str  # "organize" | "archive" | "delete" | "move"
    target_path: Optional[str] = None


class ExecuteSingleRequest(BaseModel):
    """单个执行请求"""
    file_id: str
    action: str  # "organize" | "archive" | "delete" | "move"
    target_path: Optional[str] = None


def _create_action_id() -> str:
    return str(uuid.uuid4())


def _execute_action_on_file(db: Session, file_id: str, action: str, target_path: Optional[str] = None) -> dict:
    """
    Execute a single file action and record it in history.

    Returns dict with action_id, status, file info, and rollback_data.
    """
    file_repo = FileRepo(db)
    file_obj = file_repo.get(file_id)

    if not file_obj:
        raise ValueError(f"File not found: {file_id}")

    action_id = _create_action_id()
    now = datetime.utcnow()

    # Store original state for rollback
    rollback_data = {
        "file_id": file_id,
        "original_status": file_obj.status.value if hasattr(file_obj.status, 'value') else str(file_obj.status),
        "original_path": file_obj.path,
        "action": action,
    }

    try:
        if action == "organize":
            # Update status to organized
            file_obj.status = FileStatus.ORGANIZED
            db.commit()
            new_status = "organized"

        elif action == "archive":
            # Copy file to archive root and update status
            os.makedirs(settings.archive_root, exist_ok=True)

            # Create archive path based on file name
            archive_filename = f"{file_obj.id}_{file_obj.name}"
            archive_path = os.path.join(settings.archive_root, archive_filename)

            # Copy file to archive (not move - keep original for safety)
            if os.path.exists(file_obj.path):
                shutil.copy2(file_obj.path, archive_path)

            rollback_data["archive_path"] = archive_path
            file_obj.status = FileStatus.ARCHIVED
            file_obj.archived_at = now
            db.commit()
            new_status = "archived"

        elif action == "delete":
            # Soft delete - just update status
            rollback_data["original_status"] = file_obj.status.value if hasattr(file_obj.status, 'value') else str(file_obj.status)
            file_obj.status = FileStatus.DELETED
            db.commit()
            new_status = "deleted"

        elif action == "move":
            if not target_path:
                raise ValueError("target_path required for move action")

            # Move the actual file
            if os.path.exists(file_obj.path):
                # Ensure target directory exists
                os.makedirs(os.path.dirname(target_path), exist_ok=True)
                shutil.move(file_obj.path, target_path)

            rollback_data["original_path"] = file_obj.path
            rollback_data["target_path"] = target_path
            file_obj.path = target_path
            db.commit()
            new_status = "moved"

        else:
            raise ValueError(f"Unknown action: {action}")

        # Record in action history
        action_record = {
            "action_id": action_id,
            "action_type": action,
            "file_id": file_id,
            "source_path": file_obj.path,
            "target_path": target_path,
            "status": "completed",
            "created_at": now.isoformat(),
            "rollback_data": rollback_data,
        }
        _action_history[action_id] = action_record

        # Observe pattern for automatic rule learning
        if action in ("organize", "archive", "delete", "move"):
            file_tags = [t.name for t in file_obj.tags] if file_obj.tags else []
            observe_action(
                file_type=file_obj.file_type or "unknown",
                name=file_obj.name,
                action=action,
                project_id=file_obj.project_id,
                tags=file_tags
            )

        return {
            "action_id": action_id,
            "file_id": file_id,
            "status": new_status,
            "source_path": file_obj.path,
        }

    except Exception as e:
        db.rollback()
        raise ValueError(f"Action failed: {str(e)}")


@router.post("/execute-batch")
async def execute_batch(request: ExecuteBatchRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    批量执行操作

    Request:
        {
            "file_ids": ["file-1", "file-2"],
            "action": "organize" | "archive" | "delete" | "move",
            "target_path": "/path/to/target"  # only for move
        }

    Returns:
        {
            "success": true,
            "data": {
                "total": 2,
                "processed": 2,
                "results": [
                    {"file_id": "file-1", "status": "organized", "action_id": "..."},
                    {"file_id": "file-2", "status": "failed", "message": "..."}
                ]
            },
            "message": "执行完成"
        }
    """
    results = []
    processed = 0

    for file_id in request.file_ids:
        try:
            result = _execute_action_on_file(db, file_id, request.action, request.target_path)
            results.append(result)
            processed += 1
        except Exception as e:
            logger.error(f"执行失败: {file_id}, {e}")
            results.append({
                "file_id": file_id,
                "status": "failed",
                "message": str(e)
            })

    return {
        "success": True,
        "data": {
            "total": len(request.file_ids),
            "processed": processed,
            "results": results
        },
        "message": f"执行完成: {processed} 成功"
    }


@router.post("/execute-single")
async def execute_single(request: ExecuteSingleRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    执行单个文件操作

    Request:
        {
            "file_id": "file-1",
            "action": "organize" | "archive" | "delete" | "move",
            "target_path": "/path/to/target"  # only for move
        }

    Returns:
        {
            "success": true,
            "data": {
                "action_id": "...",
                "file_id": "file-1",
                "status": "organized"
            },
            "message": "执行成功"
        }
    """
    try:
        result = _execute_action_on_file(db, request.file_id, request.action, request.target_path)
        return {
            "success": True,
            "data": result,
            "message": "执行成功"
        }
    except Exception as e:
        logger.error(f"执行失败: {request.file_id}, {e}")
        return {
            "success": False,
            "data": {},
            "message": f"执行失败: {str(e)}"
        }


@router.post("/rollback/{action_id}")
async def rollback_action(action_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    回滚操作

    Args:
        action_id: 操作 ID

    Returns:
        {
            "success": true,
            "message": "回滚成功"
        }
    """
    # Look up action in history
    action = _action_history.get(action_id)

    if not action:
        return {
            "success": False,
            "data": {},
            "message": f"Action not found: {action_id}"
        }

    if action["status"] != "completed":
        return {
            "success": False,
            "data": {},
            "message": f"Action not completed, cannot rollback: {action['status']}"
        }

    rollback_data = action["rollback_data"]
    file_id = rollback_data["file_id"]
    original_action = rollback_data["action"]

    try:
        file_repo = FileRepo(db)
        file_obj = file_repo.get(file_id)

        if not file_obj:
            return {
                "success": False,
                "data": {},
                "message": f"File not found for rollback: {file_id}"
            }

        if original_action == "delete":
            # Restore original status
            original_status = rollback_data.get("original_status", "pending")
            file_obj.status = FileStatus(original_status)
            db.commit()

        elif original_action == "move":
            # Move file back to original path
            original_path = rollback_data.get("original_path")
            current_path = file_obj.path
            if original_path and os.path.exists(current_path):
                os.makedirs(os.path.dirname(original_path), exist_ok=True)
                shutil.move(current_path, original_path)
                file_obj.path = original_path
                db.commit()

        elif original_action == "archive":
            # Remove from archive, restore status
            archive_path = rollback_data.get("archive_path")
            if archive_path and os.path.exists(archive_path):
                os.remove(archive_path)
            original_status = rollback_data.get("original_status", "pending")
            file_obj.status = FileStatus(original_status)
            file_obj.archived_at = None
            db.commit()

        elif original_action == "organize":
            # Restore original status
            original_status = rollback_data.get("original_status", "pending")
            file_obj.status = FileStatus(original_status)
            db.commit()

        # Update action status to rolled_back
        action["status"] = "rolled_back"
        _action_history[action_id] = action

        return {
            "success": True,
            "data": {
                "action_id": action_id,
                "status": "rolled_back"
            },
            "message": "回滚成功"
        }

    except Exception as e:
        logger.error(f"回滚失败: {action_id}, {e}")
        db.rollback()
        return {
            "success": False,
            "data": {},
            "message": f"回滚失败: {str(e)}"
        }


@router.get("/history")
async def get_action_history(
    limit: int = 50,
    offset: int = 0,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """
    获取操作历史

    Returns:
        {
            "success": true,
            "data": {
                "actions": [...],
                "total": 100,
                "limit": 50,
                "offset": 0
            }
        }
    """
    repo = OperationLogRepo(db)
    try:
        logs = repo.list_all(skip=offset, limit=limit)
        if logs:
            return {
                "success": True,
                "data": {
                    "actions": [
                        {
                            "action_id": log.id,
                            "action_type": log.action,
                            "file_id": log.file_id,
                            "archive_id": log.archive_id,
                            "source_path": log.source_path,
                            "target_path": log.target_path,
                            "status": log.status,
                            "error_message": log.error_message,
                            "created_at": log.created_at.isoformat() if log.created_at else None,
                            "rollback_data": log.rollback_data,
                        }
                        for log in logs
                    ],
                    "total": repo.count(),
                    "limit": limit,
                    "offset": offset
                },
                "message": "OK"
            }
    except Exception as exc:
        logger.warning("Falling back to in-memory action history: %s", exc)

    # Sort in-memory legacy actions by created_at descending, apply pagination
    all_actions = sorted(
        _action_history.values(),
        key=lambda x: x.get("created_at", ""),
        reverse=True
    )

    total = len(all_actions)
    paginated = all_actions[offset:offset + limit]

    return {
        "success": True,
        "data": {
            "actions": paginated,
            "total": total,
            "limit": limit,
            "offset": offset
        },
        "message": "OK"
    }
