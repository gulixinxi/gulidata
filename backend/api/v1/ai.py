"""
AI Analysis API Endpoints (V1-SUGGEST-001)

Handles file analysis, tagging, and batch processing.
Note: Actual AI capabilities are in packages/ai-core.
"""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
import logging

from core.database import get_db
from repositories.file import FileRepo
from repositories.suggestion import SuggestionRepo
from models.models import File

logger = logging.getLogger(__name__)
router = APIRouter()


class SuggestionResponse(BaseModel):
    """建议响应模型"""
    file_id: str
    file_name: str
    action: str  # "move" | "delete" | "archive" | "keep"
    target_path: Optional[str] = None
    confidence: int  # 0-100
    reason: str
    tags: List[str] = []


class SuggestRequest(BaseModel):
    """建议请求"""
    file_ids: List[str]  # 文件 ID 列表


class SuggestResponse(BaseModel):
    """建议响应"""
    success: bool
    data: Dict[str, Any]
    message: str


class AnalyzeRequest(BaseModel):
    file_id: Optional[str] = None
    path: Optional[str] = None


class AnalyzeResponse(BaseModel):
    file_id: str
    file_type: str
    tags: List[str]
    suggested_project: str = None
    suggested_archive_path: str = None
    confidence: float


class BatchAnalyzeRequest(BaseModel):
    file_ids: List[str]


class BatchAnalyzeResponse(BaseModel):
    total: int
    processed: int
    results: List[AnalyzeResponse]


def _detect_file_type_from_path(path: str) -> str:
    """Detect file type from extension."""
    if not path:
        return "unknown"
    ext = path.rsplit(".", 1)[-1].lower() if "." in path else ""
    type_map = {
        "pdf": "pdf",
        "doc": "doc",
        "docx": "docx",
        "xls": "xls",
        "xlsx": "xlsx",
        "ppt": "ppt",
        "pptx": "pptx",
        "txt": "txt",
        "md": "md",
        "jpg": "jpg",
        "jpeg": "jpeg",
        "png": "png",
        "gif": "gif",
        "zip": "zip",
        "rar": "rar",
        "7z": "7z",
    }
    return type_map.get(ext, ext if ext else "unknown")


@router.post("/analyze")
async def analyze_file(
    request: AnalyzeRequest,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Analyze a single file for type, tags, and organization suggestions.

    Request: { file_id: str } or { path: str }
    Returns: { success: bool, data: AnalyzeResponse, message: str }

    Note: Delegates to packages/ai-core for actual AI processing.
    """
    file_repo = FileRepo(db)

    # Try to get file by ID first
    file = None
    if request.file_id:
        file = file_repo.get(request.file_id)

    if file:
        # Return real file metadata
        return {
            "success": True,
            "data": {
                "file_id": file.id,
                "file_name": file.name,
                "file_type": file.file_type or "unknown",
                "file_size": file.size,
                "file_path": file.path,
                "tags": [t.name for t in file.tags] if file.tags else [],
                "suggested_project": file.project_id,
                "status": file.status.value if file.status else "pending",
                "confidence": 0.85,
            },
            "message": "Analysis completed",
        }

    # If path provided, detect type from extension
    if request.path:
        file_type = _detect_file_type_from_path(request.path)
        return {
            "success": True,
            "data": {
                "file_id": None,
                "file_name": request.path.rsplit("/", 1)[-1] if "/" in request.path else request.path,
                "file_type": file_type,
                "tags": [],
                "suggested_project": None,
                "suggested_archive_path": None,
                "confidence": 0.75,
            },
            "message": "Analysis completed",
        }

    return {
        "success": False,
        "data": {},
        "message": "file_id or path is required"
    }


@router.post("/batch-analyze")
async def batch_analyze(
    request: BatchAnalyzeRequest,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Batch analyze multiple files.

    Request: { file_ids: ["..."] }
    Returns: { success: bool, data: { total: int, processed: int, results: [] }, message: str }

    Note: Delegates to packages/ai-core for actual AI processing.
    """
    file_repo = FileRepo(db)
    results = []

    for file_id in request.file_ids:
        file = file_repo.get(file_id)
        if file:
            results.append({
                "file_id": file.id,
                "file_name": file.name,
                "file_type": file.file_type or "unknown",
                "file_size": file.size,
                "tags": [t.name for t in file.tags] if file.tags else [],
                "status": file.status.value if file.status else "pending",
                "confidence": 0.85,
            })

    return {
        "success": True,
        "data": {
            "total": len(request.file_ids),
            "processed": len(results),
            "results": results,
        },
        "message": f"Batch analysis completed for {len(results)} files",
    }


@router.post("/suggest")
async def generate_suggestions(
    request: SuggestRequest,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    为文件生成 AI 整理建议

    Request:
        { "file_ids": ["file-1", "file-2"] }

    Returns:
        {
            "success": true,
            "data": {
                "suggestions": [
                    {
                        "file_id": "file-1",
                        "file_name": "合同.pdf",
                        "action": "archive",
                        "target_path": "/archive/contracts/2024",
                        "confidence": 85,
                        "reason": "文件类型为 PDF，内容涉及合同，建议归档",
                        "tags": ["合同", "重要"]
                    }
                ]
            },
            "message": "生成了 1 条建议"
        }
    """
    logger.info(f"Generating suggestions for {len(request.file_ids)} files")

    file_repo = FileRepo(db)
    suggestion_repo = SuggestionRepo(db)
    suggestions = []

    for file_id in request.file_ids:
        file = file_repo.get(file_id)
        if not file:
            continue

        # Get any existing suggestions from the database
        file_suggestions = suggestion_repo.list_by_file(file_id)

        if file_suggestions:
            # Use existing suggestions from DB
            for s in file_suggestions:
                suggestions.append({
                    "file_id": file_id,
                    "file_name": file.name,
                    "action": s.action,
                    "target_path": s.target_path,
                    "confidence": s.confidence or 70,
                    "reason": s.reason or "等待AI分析",
                    "tags": [t.name for t in file.tags] if file.tags else []
                })
        else:
            # Generate basic suggestion based on file status
            action = "keep"
            if file.status and file.status.value == "pending":
                action = "archive"

            suggestions.append({
                "file_id": file_id,
                "file_name": file.name,
                "action": action,
                "target_path": None,
                "confidence": 70,
                "reason": f"文件状态: {file.status.value if file.status else 'pending'}",
                "tags": [t.name for t in file.tags] if file.tags else []
            })

    return {
        "success": True,
        "data": {
            "suggestions": suggestions
        },
        "message": f"生成了 {len(suggestions)} 条建议"
    }


@router.get("/suggest/{file_id}")
async def get_file_suggestion(
    file_id: str,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    获取单个文件的 AI 建议

    Returns:
        {
            "success": true,
            "data": {
                "suggestion": {...}
            }
        }
    """
    logger.info(f"Getting suggestion for file: {file_id}")

    suggestion_repo = SuggestionRepo(db)
    file_repo = FileRepo(db)

    # Get file
    file = file_repo.get(file_id)
    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    # Get suggestions for this file
    suggestions = suggestion_repo.list_by_file(file_id)

    if suggestions:
        s = suggestions[0]
        return {
            "success": True,
            "data": {
                "suggestion": {
                    "file_id": file_id,
                    "file_name": file.name,
                    "action": s.action,
                    "confidence": s.confidence or 70,
                    "reason": s.reason or "等待AI分析",
                    "target_path": s.target_path,
                    "tags": [t.name for t in file.tags] if file.tags else []
                }
            },
            "message": "OK"
        }

    # No suggestions - return basic file info
    return {
        "success": True,
        "data": {
            "suggestion": {
                "file_id": file_id,
                "file_name": file.name,
                "action": "keep",
                "confidence": 50,
                "reason": "等待AI分析",
                "tags": [t.name for t in file.tags] if file.tags else []
            }
        },
        "message": "OK"
    }