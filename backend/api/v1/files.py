"""
File Management API Endpoints

Handles file scanning, organization, and confirmation.
"""

import logging
import json
import errno
import os
import shutil
import uuid
import threading
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from datetime import datetime
from typing import Any, Dict, List, Optional

import aiofiles
from fastapi import APIRouter, Depends, Form, HTTPException, Query, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import DetachedInstanceError

from core.database import get_db
from models.models import OperationLog, Tag
from repositories import FileRepo, TagRepo
from repositories.rule import RuleRepo
from services.archive_service import ArchiveService
from services.rule_learner import learn_rule_from_confirmation
from services.scanner import get_scanner_service

# Import embedding pipeline
import sys
from pathlib import Path as Path_
sys.path.insert(0, str(Path_(__file__).resolve().parents[1].parent.parent))
from packages.ai_core.pipeline import embed_file

logger = logging.getLogger(__name__)

router = APIRouter()

# 扫描任务存储 (in-memory task queue)
_scan_tasks: Dict[str, dict] = {}
_summary_tasks: Dict[str, dict] = {}
_preview_tasks: Dict[str, dict] = {}
_organize_batches: Dict[str, dict] = {}
_summary_task_lock = threading.Lock()

# 配置上传目录
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


def _resolve_upload_target(target_path: Optional[str]) -> Path:
    candidate = (UPLOAD_DIR / (target_path or "")).resolve()
    upload_root = UPLOAD_DIR.resolve()
    if candidate != upload_root and upload_root not in candidate.parents:
        raise HTTPException(status_code=400, detail="target_path must stay inside uploads")
    candidate.mkdir(parents=True, exist_ok=True)
    return candidate


def _build_unique_destination(base_dir: Path, relative_path: Path) -> Path:
    destination = (base_dir / relative_path).resolve()
    upload_root = UPLOAD_DIR.resolve()
    if destination != upload_root and upload_root not in destination.parents:
        raise HTTPException(status_code=400, detail="resolved path is outside uploads")

    destination.parent.mkdir(parents=True, exist_ok=True)
    if not destination.exists():
        return destination

    stem = destination.stem
    suffix = destination.suffix
    counter = 1
    while True:
        candidate = destination.with_name(f"{stem}-{counter}{suffix}")
        if not candidate.exists():
            return candidate
        counter += 1


def _infer_suggestion(name: str, file_type: str, size: int) -> Dict[str, Any]:
    lowered = name.lower()
    extension = (file_type or "").lstrip(".").lower()

    if extension in {"zip", "rar", "7z", "tar", "gz"} or "备份" in name:
        return {
            "action": "delete",
            "label": "建议清理",
            "target_path": "低价值/压缩包",
            "confidence": 72,
            "reason": "压缩包和备份文件通常容易重复占用空间，建议先确认后清理。",
            "tags": ["可清理", "压缩包"],
            "risk_level": "medium",
            "source": "heuristic",
            "source_label": "系统启发式",
            "learned_from_action": False,
        }

    if any(keyword in name for keyword in ["合同", "协议", "责任书"]):
        return {
            "action": "archive",
            "label": "归档到合同资料",
            "target_path": "资料库/合同与协议",
            "confidence": 88,
            "reason": "文件名包含合同/协议类关键词，适合沉淀为可检索资料。",
            "tags": ["合同", "重要资料"],
            "risk_level": "low",
            "source": "heuristic",
            "source_label": "系统启发式",
            "learned_from_action": False,
        }

    if any(keyword in name for keyword in ["方案", "计划", "实施", "SOP", "流程"]):
        return {
            "action": "archive",
            "label": "归档到方案/SOP",
            "target_path": "资料库/方案与流程",
            "confidence": 84,
            "reason": "方案、计划和流程类文件适合进入创作素材和问答资料池。",
            "tags": ["方案", "知识素材"],
            "risk_level": "low",
            "source": "heuristic",
            "source_label": "系统启发式",
            "learned_from_action": False,
        }

    if any(keyword in name for keyword in ["报表", "数据", "财务", "统计"]) or extension in {"xls", "xlsx", "csv"}:
        return {
            "action": "archive",
            "label": "归档到数据资料",
            "target_path": "资料库/数据与报表",
            "confidence": 80,
            "reason": "表格和数据文件适合进入资料库，用于问数和复盘。",
            "tags": ["数据", "报表"],
            "risk_level": "low",
            "source": "heuristic",
            "source_label": "系统启发式",
            "learned_from_action": False,
        }

    if extension in {"jpg", "jpeg", "png", "webp", "gif", "mp4", "mov"}:
        return {
            "action": "archive",
            "label": "归档到素材库",
            "target_path": "素材库/图片与视频",
            "confidence": 78,
            "reason": "图片/视频可作为谷粒自媒体创作素材，建议先归档沉淀。",
            "tags": ["素材", "自媒体"],
            "risk_level": "low",
            "source": "heuristic",
            "source_label": "系统启发式",
            "learned_from_action": False,
        }

    return {
        "action": "archive",
        "label": "归档到未分类资料",
        "target_path": "资料库/待分类",
        "confidence": 62,
        "reason": "未命中明确规则，建议先进入待分类资料库，并保留为规则学习样本。",
        "tags": ["待分类"],
        "risk_level": "low" if size < 50 * 1024 * 1024 else "medium",
        "source": "heuristic",
        "source_label": "系统启发式",
        "learned_from_action": False,
    }


def _normalize_rule_conditions(raw_conditions: Any) -> Dict[str, Any]:
    if not raw_conditions:
        return {}
    if isinstance(raw_conditions, dict):
        return raw_conditions
    if isinstance(raw_conditions, str):
        try:
            return json.loads(raw_conditions)
        except json.JSONDecodeError:
            return {}
    return {}


def _normalize_rule_actions(raw_actions: Any) -> List[Dict[str, Any]]:
    if not raw_actions:
        return []
    if isinstance(raw_actions, list):
        return [action for action in raw_actions if isinstance(action, dict)]
    if isinstance(raw_actions, str):
        try:
            actions = json.loads(raw_actions)
        except json.JSONDecodeError:
            return []
        return [action for action in actions if isinstance(action, dict)]
    return []


def _file_matches_rule(file_obj: Any, conditions: Dict[str, Any]) -> bool:
    if conditions.get("file_type") and file_obj.file_type:
        if conditions["file_type"].lstrip(".").lower() != file_obj.file_type.lstrip(".").lower():
            return False
    if conditions.get("name_contains") and file_obj.name:
        if conditions["name_contains"] not in file_obj.name:
            return False
    if conditions.get("name_pattern") and file_obj.name:
        import re
        try:
            if not re.search(conditions["name_pattern"], file_obj.name):
                return False
        except re.error:
            return False
    if conditions.get("size_min") is not None and (file_obj.size or 0) < conditions["size_min"]:
        return False
    if conditions.get("size_max") is not None and (file_obj.size or 0) > conditions["size_max"]:
        return False
    return True


def _map_rule_to_suggestion(file_obj: Any, rules: List[Any]) -> Optional[Dict[str, Any]]:
    for rule in rules:
        conditions = _normalize_rule_conditions(rule.conditions)
        if not _file_matches_rule(file_obj, conditions):
            continue

        actions = _normalize_rule_actions(rule.actions)
        if not actions:
            continue

        primary_action = actions[0]
        action_name = primary_action.get("action", "archive")
        suggestion_action = "archive" if action_name in {"archive", "move", "copy"} else action_name
        target_path = primary_action.get("target_path") or "资料库/待分类"
        tags = primary_action.get("tags") or []
        description = rule.description or f"命中规则「{rule.name}」"
        learned_from_action = (rule.description or "") == "根据用户确认动作自动学习"

        return {
            "action": suggestion_action,
            "label": rule.name,
            "target_path": target_path,
            "confidence": 92,
            "reason": description,
            "tags": tags,
            "risk_level": "low" if suggestion_action != "delete" else "medium",
            "source": "rule",
            "source_label": "学习规则" if learned_from_action else "整理规则",
            "rule_id": rule.id,
            "learned_from_action": learned_from_action,
        }

    return None


def _build_suggestion(file_obj: Any, rules: Optional[List[Any]] = None) -> Dict[str, Any]:
    suggestion = _map_rule_to_suggestion(file_obj, rules or [])
    if suggestion:
        return suggestion
    return _infer_suggestion(file_obj.name, file_obj.file_type or "", file_obj.size or 0)


def _to_file_payload(file_obj: Any, rules: Optional[List[Any]] = None) -> Dict[str, Any]:
    suggestion = _build_suggestion(file_obj, rules)
    return {
        "id": file_obj.id,
        "name": file_obj.name,
        "path": file_obj.path,
        "size": file_obj.size,
        "file_type": file_obj.file_type,
        "status": file_obj.status.value,
        "created_at": file_obj.created_at.isoformat() if file_obj.created_at else None,
        "updated_at": file_obj.updated_at.isoformat() if file_obj.updated_at else None,
        "archived_at": file_obj.archived_at.isoformat() if file_obj.archived_at else None,
        "hash": file_obj.hash,
        "project_id": file_obj.project_id,
        "client_id": file_obj.client_id,
        "suggestion": suggestion,
        "ai_tags": suggestion["tags"],
        "risk_level": suggestion["risk_level"],
    }


class FileResponse(BaseModel):
    id: str
    name: str
    path: str
    size: int
    file_type: str
    status: str


class ScanRequest(BaseModel):
    paths: List[str]
    recursive: bool = True
    calculate_hash: bool = False
    embed: bool = False


class ScanResponse(BaseModel):
    task_id: str
    status: str


class ScanProgressResponse(BaseModel):
    task_id: str
    status: str
    progress: float
    files_found: int
    files_scanned: int
    current_path: str


class ConfirmRequest(BaseModel):
    file_ids: List[str]
    action: str  # "organize" | "archive" | "delete"


class ConfirmResponse(BaseModel):
    processed: int
    results: List[Dict[str, Any]]


class RenameFileRequest(BaseModel):
    name: str


class UpdateFileTagsRequest(BaseModel):
    tags: List[str]


class MoveFileRequest(BaseModel):
    target_path: str


class FileSummaryResponse(BaseModel):
    file_id: str
    file_name: str
    status: str
    file_type: str
    path: str
    updated_at: Optional[str] = None
    summary: str
    summary_source: str
    generation_status: str
    generation_hint: str
    summary_updated_at: Optional[str] = None
    key_points: List[str]
    tags: List[str]
    related_queries: List[str]


def _learn_from_confirmed_action(
    db: Session,
    file_obj: Any,
    action: str,
    rules: Optional[List[Any]] = None,
) -> None:
    suggestion = _build_suggestion(file_obj, rules)
    target_path = suggestion.get("target_path") if action != "delete" else None
    tags = suggestion.get("tags") or []
    learn_rule_from_confirmation(
        db,
        file_obj=file_obj,
        action=action,
        target_path=target_path,
        tags=tags,
    )


def _log_file_action(
    db: Session,
    *,
    action: str,
    status: str,
    file_id: str,
    source_path: Optional[str] = None,
    target_path: Optional[str] = None,
    extra: Optional[Dict[str, Any]] = None,
) -> None:
    log = OperationLog(
        id=str(uuid.uuid4()),
        action=action,
        status=status,
        file_id=file_id,
        source_path=source_path,
        target_path=target_path,
        rollback_data=json.dumps(extra or {}, ensure_ascii=False),
        created_at=datetime.utcnow(),
    )
    db.add(log)
    db.commit()


def _ensure_tags(db: Session, tags: List[str]) -> List[Tag]:
    tag_repo = TagRepo(db)
    normalized = []
    for raw_name in tags:
        name = raw_name.strip()
        if not name:
            continue
        tag = tag_repo.get_by_name(name)
        if not tag:
            tag = Tag(
                id=str(uuid.uuid4()),
                name=name,
                color="#94a3b8",
                created_at=datetime.utcnow(),
            )
            db.add(tag)
            db.flush()
        normalized.append(tag)
    return normalized


def _raise_file_operation_error(
    *,
    action_label: str,
    error: Exception,
) -> None:
    if isinstance(error, FileNotFoundError):
        raise HTTPException(
            status_code=404,
            detail=f"{action_label}失败：源文件不存在，可能已被移动、删除或尚未落盘。",
        ) from error

    if isinstance(error, PermissionError):
        raise HTTPException(
            status_code=423,
            detail=f"{action_label}失败：文件可能正被占用、目录只读，或当前进程没有写入权限。",
        ) from error

    if isinstance(error, shutil.Error):
        raise HTTPException(
            status_code=409,
            detail=f"{action_label}失败：{error}",
        ) from error

    if isinstance(error, OSError):
        if error.errno == errno.EXDEV:
            raise HTTPException(
                status_code=409,
                detail=f"{action_label}失败：跨盘移动未完成，请检查目标目录权限和剩余空间后重试。",
            ) from error
        if error.errno in {errno.EACCES, errno.EROFS, errno.EPERM}:
            raise HTTPException(
                status_code=423,
                detail=f"{action_label}失败：目标目录不可写、文件只读，或当前进程没有足够权限。",
            ) from error
        raise HTTPException(
            status_code=400,
            detail=f"{action_label}失败：{error.strerror or str(error)}",
        ) from error

    raise HTTPException(
        status_code=400,
        detail=f"{action_label}失败：{str(error) or '未知文件系统错误'}",
    ) from error


def _split_summary_points(summary: str) -> List[str]:
    normalized = (summary or "").replace("\r", "\n")
    raw_parts = []
    for line in normalized.splitlines():
        raw_parts.extend(line.replace("；", "。").split("。"))

    points: List[str] = []
    for part in raw_parts:
        text = part.strip(" \t-•·")
        if text and text not in points:
            points.append(text)
        if len(points) >= 5:
            break
    return points


def _normalize_preview_text(content: str, max_chars: int) -> str:
    return " ".join(content.split())[:max_chars]


def _read_plain_text_preview(path: Path, max_chars: int) -> str:
    try:
        content = path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return ""

    return _normalize_preview_text(content, max_chars)


def _read_docx_text_preview(path: Path, max_chars: int) -> tuple[str, str]:
    try:
        with zipfile.ZipFile(path) as archive:
            document_xml = archive.read("word/document.xml")
    except (zipfile.BadZipFile, KeyError, OSError):
        return _read_plain_text_preview(path, max_chars), "plain_text_fallback"

    try:
        root = ET.fromstring(document_xml)
    except ET.ParseError:
        return _read_plain_text_preview(path, max_chars), "plain_text_fallback"

    namespaces = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    paragraphs: List[str] = []
    for paragraph in root.findall(".//w:p", namespaces):
        text = "".join(node.text or "" for node in paragraph.findall(".//w:t", namespaces)).strip()
        if text:
            paragraphs.append(text)

    preview = _normalize_preview_text("\n".join(paragraphs), max_chars)
    if preview:
        return preview, "docx_xml"

    return _read_plain_text_preview(path, max_chars), "plain_text_fallback"


def _read_pdf_text_preview(path: Path, max_chars: int) -> tuple[str, str]:
    try:
        import fitz  # type: ignore
    except Exception:
        return _read_plain_text_preview(path, max_chars), "plain_text_fallback"

    try:
        document = fitz.open(str(path))
    except Exception:
        return _read_plain_text_preview(path, max_chars), "plain_text_fallback"

    try:
        chunks: List[str] = []
        for page in document:
            chunks.append(page.get_text("text"))
            if len(" ".join(chunks)) >= max_chars:
                break
        preview = _normalize_preview_text("\n".join(chunks), max_chars)
        if preview:
            return preview, "pdf_text_layer"
    except Exception:
        pass
    finally:
        document.close()

    return _read_plain_text_preview(path, max_chars), "plain_text_fallback"


def _read_summary_text_preview(file_obj: Any, max_chars: int = 1200) -> tuple[str, str]:
    path = Path(file_obj.path)
    extension_candidates = {
        (file_obj.file_type or "").lstrip(".").lower(),
        path.suffix.lstrip(".").lower(),
    }
    supported_text_types = {"txt", "md", "csv", "json", "log", "py", "js", "ts", "tsx", "jsx", "docx", "pdf"}
    if not extension_candidates.intersection(supported_text_types):
        return "", "metadata"
    if not path.exists() or not path.is_file():
        return "", "metadata"
    if path.stat().st_size > 2 * 1024 * 1024:
        return "", "metadata"

    if "docx" in extension_candidates:
        return _read_docx_text_preview(path, max_chars)
    if "pdf" in extension_candidates:
        return _read_pdf_text_preview(path, max_chars)

    return _read_plain_text_preview(path, max_chars), "plain_text"


def _build_generated_summary(file_obj: Any, text_preview: str, text_source: str) -> str:
    tag_names = _extract_tag_names(file_obj)
    pieces = [
        f"文件《{file_obj.name}》已完成一次本地摘要刷新。",
        f"类型为 {file_obj.file_type or '未识别'}，当前状态为“{file_obj.status.value}”。",
    ]
    if text_preview:
        source_label = {
            "docx_xml": "Word 正文解析",
            "pdf_text_layer": "PDF 文本层解析",
            "plain_text": "纯文本读取",
            "plain_text_fallback": "文本回退读取",
        }.get(text_source, "内容线索")
        pieces.append(f"内容来源：{source_label}。")
        pieces.append(f"内容线索：{text_preview[:360]}。")
    if tag_names:
        pieces.append(f"已关联标签：{'、'.join(tag_names[:5])}。")
    if file_obj.topic:
        pieces.append(f"主题线索：{file_obj.topic}。")
    pieces.append("可继续通过相关检索入口扩展上下文。")
    return "".join(pieces)


def _build_summary_fallback(file_obj: Any) -> str:
    tag_names = _extract_tag_names(file_obj)
    pieces = [
        f"文件《{file_obj.name}》当前处于“{file_obj.status.value}”状态。",
        f"类型为 {file_obj.file_type or '未识别'}，存放路径在 {file_obj.path}。",
    ]
    if tag_names:
        pieces.append(f"当前已识别标签：{'、'.join(tag_names[:5])}。")
    if file_obj.topic:
        pieces.append(f"主题线索：{file_obj.topic}。")
    return "".join(pieces)


def _build_related_queries(file_obj: Any) -> List[str]:
    tag_names = _extract_tag_names(file_obj)
    queries = [
        file_obj.name,
        f"{file_obj.name} 相关资料",
    ]
    if file_obj.topic:
        queries.append(file_obj.topic)
    if tag_names:
        queries.extend(tag_names[:2])
    deduped: List[str] = []
    for item in queries:
        text = (item or "").strip()
        if text and text not in deduped:
            deduped.append(text)
    return deduped[:4]


def _set_summary_task(task_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
    with _summary_task_lock:
        current = _summary_tasks.get(task_id, {})
        current.update(updates)
        _summary_tasks[task_id] = current
        return dict(current)


def _get_summary_task(task_id: str) -> Optional[Dict[str, Any]]:
    with _summary_task_lock:
        task = _summary_tasks.get(task_id)
        return dict(task) if task else None


def _extract_tag_names(file_obj: Any) -> List[str]:
    try:
        tags = getattr(file_obj, "tags", []) or []
    except DetachedInstanceError:
        return []
    except Exception:
        return []

    return [tag.name for tag in tags if getattr(tag, "name", None)]


def _run_summary_refresh_task(task_id: str, file_id: str, db: Session) -> None:
    try:
        _set_summary_task(task_id, {
            "status": "running",
            "progress": 30,
            "message": "正在提取内容线索并生成摘要。",
        })

        repo = FileRepo(db)
        file_obj = repo.get(file_id)
        if not file_obj:
            _set_summary_task(task_id, {
                "status": "failed",
                "progress": 100,
                "message": "文件不存在，摘要任务无法继续。",
                "error_message": "File not found",
            })
            return

        text_preview, content_source = _read_summary_text_preview(file_obj)
        generated_summary = _build_generated_summary(file_obj, text_preview, content_source)
        file_obj.summary = generated_summary
        saved = repo.save(file_obj)
        payload = _to_summary_payload(saved, refreshed=True, content_source=content_source)

        _log_file_action(
            db,
            action="summary_refresh",
            status="success",
            file_id=file_id,
            source_path=saved.path,
            target_path=saved.path,
            extra={"source": content_source if text_preview else "metadata", "async": True},
        )

        _set_summary_task(task_id, {
            "status": "completed",
            "progress": 100,
            "message": "摘要已完成并写回文件记录。",
            "result": payload,
        })
    except Exception as error:
        logger.exception("摘要刷新任务失败: %s", error)
        _set_summary_task(task_id, {
            "status": "failed",
            "progress": 100,
            "message": "摘要生成失败，请稍后重试。",
            "error_message": str(error) or "未知错误",
        })
    finally:
        db.close()


def _to_summary_payload(file_obj: Any, *, refreshed: bool = False, content_source: str = "metadata") -> Dict[str, Any]:
    has_generated_summary = bool((file_obj.summary or "").strip())
    summary = (file_obj.summary or "").strip() or _build_summary_fallback(file_obj)
    key_points = _split_summary_points(summary)
    if not key_points:
        key_points = [
            f"文件类型：{file_obj.file_type or '未识别'}",
            f"当前状态：{file_obj.status.value}",
            f"存储位置：{file_obj.path}",
        ]

    if has_generated_summary:
        generation_status = "completed"
        generation_hint = "已使用当前文件记录中的摘要。"
    else:
        generation_status = "fallback"
        generation_hint = "当前文件还没有可持久化摘要，已使用对象说明回退。"

    if refreshed:
        generation_hint = "已完成本地摘要刷新，并写回当前文件记录。"

    return {
        "file_id": file_obj.id,
        "file_name": file_obj.name,
        "status": file_obj.status.value,
        "file_type": file_obj.file_type or "",
        "path": file_obj.path,
        "updated_at": file_obj.updated_at.isoformat() if file_obj.updated_at else None,
        "summary": summary,
        "summary_source": "generated" if has_generated_summary else "fallback",
        "content_source": content_source,
        "generation_status": generation_status,
        "generation_hint": generation_hint,
        "summary_updated_at": file_obj.updated_at.isoformat() if file_obj.updated_at else None,
        "key_points": key_points,
        "tags": _extract_tag_names(file_obj),
        "related_queries": _build_related_queries(file_obj),
    }


@router.get("")
async def get_files(
    status: str = Query(None, description="Filter by status"),
    file_type: str = Query(None, description="Filter by file type"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = FileRepo(db)
    enabled_rules = RuleRepo(db).list_by_enabled(True)
    total = repo.count(status=status, file_type=file_type)

    if status:
        files_list = repo.list_by_status(
            status,
            skip=(page-1)*page_size,
            limit=page_size,
            file_type=file_type,
        )
    else:
        files_list = repo.list_all(
            skip=(page-1)*page_size,
            limit=page_size,
            file_type=file_type,
        )

    items = [_to_file_payload(f, enabled_rules) for f in files_list]

    return {
        "success": True,
        "data": {
            "files": items,
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size,
        },
        "message": "Files retrieved successfully",
    }


@router.patch("/{file_id}/rename")
async def rename_file(
    file_id: str,
    request: RenameFileRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = FileRepo(db)
    file_obj = repo.get(file_id)
    if not file_obj:
      raise HTTPException(status_code=404, detail="File not found")

    clean_name = request.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="name is required")

    source_path = Path(file_obj.path)
    target_path = source_path.with_name(clean_name)
    if target_path.exists() and target_path != source_path:
        raise HTTPException(status_code=409, detail="target file already exists")

    try:
        if source_path.exists():
            source_path.rename(target_path)
    except Exception as error:
        _raise_file_operation_error(action_label="重命名", error=error)

    updated = repo.rename(file_id, clean_name, str(target_path))
    _log_file_action(
        db,
        action="rename",
        status="success",
        file_id=file_id,
        source_path=str(source_path),
        target_path=str(target_path),
        extra={"old_name": file_obj.name, "new_name": clean_name},
    )
    return {
        "success": True,
        "data": _to_file_payload(updated),
        "message": "File renamed successfully",
    }


@router.get("/{file_id}/summary")
async def get_file_summary(
    file_id: str,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = FileRepo(db)
    file_obj = repo.get(file_id)
    if not file_obj:
        raise HTTPException(status_code=404, detail="File not found")

    _, content_source = _read_summary_text_preview(file_obj)

    return {
        "success": True,
        "data": _to_summary_payload(file_obj, content_source=content_source),
        "message": "File summary retrieved successfully",
    }


@router.post("/{file_id}/summary/refresh")
async def refresh_file_summary(
    file_id: str,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = FileRepo(db)
    file_obj = repo.get(file_id)
    if not file_obj:
        raise HTTPException(status_code=404, detail="File not found")

    task_id = str(uuid.uuid4())
    _set_summary_task(task_id, {
        "task_id": task_id,
        "file_id": file_id,
        "status": "pending",
        "progress": 0,
        "message": "摘要任务已排队。",
    })
    worker = threading.Thread(
        target=_run_summary_refresh_task,
        args=(task_id, file_id, db),
        daemon=True,
    )
    worker.start()

    return {
        "success": True,
        "data": {
            "task_id": task_id,
            "file_id": file_id,
            "status": "pending",
            "progress": 0,
            "message": "摘要任务已排队，正在后台生成。",
        },
        "message": "File summary refresh started successfully",
    }


@router.get("/{file_id}/summary/refresh/{task_id}")
async def get_file_summary_refresh_status(
    file_id: str,
    task_id: str,
) -> Dict[str, Any]:
    task = _get_summary_task(task_id)
    if not task or task.get("file_id") != file_id:
        raise HTTPException(status_code=404, detail="Summary refresh task not found")

    result = dict(task)
    return {
        "success": True,
        "data": result,
        "message": "Summary refresh task retrieved successfully",
    }


@router.patch("/{file_id}/tags")
async def update_file_tags(
    file_id: str,
    request: UpdateFileTagsRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = FileRepo(db)
    file_obj = repo.get(file_id)
    if not file_obj:
        raise HTTPException(status_code=404, detail="File not found")

    tags = _ensure_tags(db, request.tags)
    file_obj.tags = tags
    saved = repo.save(file_obj)
    _log_file_action(
        db,
        action="tag",
        status="success",
        file_id=file_id,
        source_path=file_obj.path,
        target_path=file_obj.path,
        extra={"tags": [tag.name for tag in tags]},
    )
    return {
        "success": True,
        "data": _to_file_payload(saved),
        "message": "File tags updated successfully",
    }


@router.patch("/{file_id}/move")
async def move_file(
    file_id: str,
    request: MoveFileRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = FileRepo(db)
    file_obj = repo.get(file_id)
    if not file_obj:
        raise HTTPException(status_code=404, detail="File not found")

    source_path = Path(file_obj.path)
    target_root = (UPLOAD_DIR / request.target_path.strip()).resolve()
    upload_root = UPLOAD_DIR.resolve()
    if target_root != upload_root and upload_root not in target_root.parents:
        raise HTTPException(status_code=400, detail="target_path must stay inside uploads")

    try:
        target_root.mkdir(parents=True, exist_ok=True)
        target_path = _build_unique_destination(target_root, Path(file_obj.name))
        if source_path.exists():
            shutil.move(str(source_path), str(target_path))
    except Exception as error:
        _raise_file_operation_error(action_label="移动分类", error=error)

    updated = repo.move(file_id, str(target_path))
    _log_file_action(
        db,
        action="move",
        status="success",
        file_id=file_id,
        source_path=str(source_path),
        target_path=str(target_path),
        extra={"category": request.target_path},
    )
    return {
        "success": True,
        "data": _to_file_payload(updated),
        "message": "File moved successfully",
    }


@router.post("/scan")
async def scan_files(request: ScanRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Start scanning files from specified paths.

    Request: { paths: ["..."], recursive: bool }
    Returns: { success: bool, data: { task_id: str, status: str }, message: str }
    """
    task_id = str(uuid.uuid4())

    # 调用 FileScannerService 执行扫描
    scanner = get_scanner_service()
    result = scanner.trigger_now(request.paths, request.recursive, request.calculate_hash)

    # Store discovered files in DB and auto-embed them
    repo = FileRepo(db)
    from models.models import File, FileStatus
    import hashlib

    stored = 0
    embedded = 0
    skipped_existing = 0

    for file_info in result.get("files", []):
        try:
            existing = repo.get_by_path(file_info["path"])
            if existing:
                skipped_existing += 1
                continue

            # Calculate hash if not present
            file_hash = file_info.get("hash") or ""
            if request.calculate_hash and not file_hash:
                sha256_hash = hashlib.sha256()
                with open(file_info["path"], "rb") as f:
                    for byte_block in iter(lambda: f.read(4096), b""):
                        sha256_hash.update(byte_block)
                file_hash = sha256_hash.hexdigest()

            # Create file record
            file = File(
                id=str(uuid.uuid4()),
                name=file_info["name"],
                path=file_info["path"],
                size=file_info.get("size", 0),
                file_type=Path(file_info["path"]).suffix.lower(),
                hash=file_hash,
                status=FileStatus.PENDING,
            )
            repo.create(file)
            stored += 1

            if request.embed:
                try:
                    metadata = {
                        "file_name": file.name,
                        "file_type": file.file_type,
                        "status": file.status.value if file.status else "pending",
                    }
                    if embed_file(file.id, file.path, metadata):
                        embedded += 1
                except Exception as e:
                    logger.warning(f"Failed to embed file {file.id}: {e}")

        except Exception as e:
            logger.error(f"Failed to store scanned file {file_info.get('path')}: {e}")

    # 更新任务状态
    _scan_tasks[task_id] = {
        "task_id": task_id,
        "status": "completed",
        "progress": 100.0,
        "files_found": result.get("scanned", 0),
        "files_scanned": result.get("scanned", 0),
        "files_stored": stored,
        "files_embedded": embedded,
        "files_skipped_existing": skipped_existing,
        "current_path": request.paths[0] if request.paths else "",
    }

    logger.info(f"扫描完成: task_id={task_id}, files_found={result.get('scanned', 0)}, stored={stored}, skipped_existing={skipped_existing}, embedded={embedded}")

    return {
        "success": True,
        "data": {"task_id": task_id, "status": "completed", "stored": stored, "skipped_existing": skipped_existing, "embedded": embedded},
        "message": f"快速扫描完成，发现 {result.get('scanned', 0)} 个文件，新增 {stored} 个，跳过已存在 {skipped_existing} 个",
    }


@router.get("/scan/{task_id}")
async def get_scan_progress(task_id: str) -> Dict[str, Any]:
    """
    Get scanning progress by task_id.

    Returns: { success: bool, data: { task_id, status, progress, files_found, files_scanned, current_path }, message: str }
    """
    task = _scan_tasks.get(task_id)

    if task is None:
        return {
            "success": True,
            "data": {
                "task_id": task_id,
                "status": "not_found",
                "progress": 0.0,
                "files_found": 0,
                "files_scanned": 0,
                "current_path": ""
            },
            "message": "Task not found",
        }

    return {
        "success": True,
        "data": task,
        "message": "Scan progress",
    }


@router.post("/confirm")
async def confirm_files(
    request: ConfirmRequest,
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    repo = FileRepo(db)
    enabled_rules = RuleRepo(db).list_by_enabled(True)
    if request.action == "archive":
        result = ArchiveService(db).archive_files(request.file_ids, operation="copy")
        for item in result["results"]:
            if item["status"] != "success":
                continue
            file_obj = repo.get(item["file_id"])
            if file_obj:
                _learn_from_confirmed_action(db, file_obj, "archive", enabled_rules)
        return {
            "success": True,
            "message": f"Archived {result['archived']} file(s)",
            "data": {
                **result,
                "action": request.action,
            },
        }

    action_map = {
        "organize": "organized",
        "delete": "deleted",
        "confirm": "organized",
        "reject": "pending",
    }
    if request.action not in action_map:
        return {"success": False, "message": f"Invalid action: {request.action}"}

    target_status = action_map[request.action]
    results = []
    for file_id in request.file_ids:
        file = repo.update_status(file_id, target_status)
        if file:
            if request.action in {"organize", "delete"}:
                _learn_from_confirmed_action(db, file, request.action, enabled_rules)
            results.append({"file_id": file_id, "status": "success"})
        else:
            results.append({"file_id": file_id, "status": "failed", "error": "File not found"})

    affected = sum(1 for result in results if result["status"] == "success")

    return {
        "success": True,
        "message": f"Action '{request.action}' completed for {affected} file(s)",
        "data": {
            "processed": affected,
            "processed_count": affected,
            "affected": affected,
            "action": request.action,
            "file_ids": request.file_ids,
            "results": results,
        },
    }


@router.post("/import")
async def import_files(
    files: List[UploadFile] = File(..., description="要导入的文件"),
    target_path: Optional[str] = Form(None, description="目标路径，默认为 uploads")
) -> Dict[str, Any]:
    """
    手动导入文件

    支持单文件和批量文件上传。

    Request (multipart/form-data):
        - files: 文件列表
        - target_path: 可选的目标路径

    Returns:
        {
            "success": True,
            "data": {
                "imported": 3,
                "files": [{"name": "report.pdf", "size": 1024, "path": "uploads/report.pdf"}]
            },
            "message": "Files imported successfully"
        }
    """
    imported_files = []
    errors = []

    target = _resolve_upload_target(target_path)

    for file in files:
        try:
            safe_name = Path(file.filename).name
            file_path = _build_unique_destination(target, Path(safe_name))

            # 保存文件
            async with aiofiles.open(file_path, 'wb') as f:
                content = await file.read()
                await f.write(content)

            imported_files.append({
                "name": file.filename,
                "size": len(content),
                "path": str(file_path)
            })
            logger.info(f"文件导入成功: {file.filename}")

        except Exception as e:
            errors.append({"file": file.filename, "error": str(e)})
            logger.error(f"文件导入失败: {file.filename}, {e}")

    return {
        "success": True,
        "data": {
            "imported": len(imported_files),
            "files": imported_files,
            "errors": errors
        },
        "message": f"Imported {len(imported_files)} files"
    }


@router.post("/import-folder")
async def import_folder(
    folder_path: str = Form(..., description="要导入的文件夹路径"),
    target_archive: Optional[str] = Form(None, description="目标归档名称")
) -> Dict[str, Any]:
    """
    导入整个文件夹

    Request (multipart/form-data):
        - folder_path: 要导入的文件夹路径
        - target_archive: 可选的目标归档名称

    Returns:
        {
            "success": True,
            "data": {
                "total_files": 10,
                "imported": 8,
                "skipped": 2
            },
            "message": "Folder imported"
        }
    """
    source = Path(folder_path).resolve()

    if not source.exists() or not source.is_dir():
        raise HTTPException(status_code=400, detail="Invalid folder path")

    target = _resolve_upload_target(target_archive)

    imported = 0
    skipped = 0
    files_list = []

    for file_path in source.rglob("*"):
        if file_path.is_file():
            try:
                relative_path = file_path.relative_to(source)
                dest = _build_unique_destination(target, relative_path)
                shutil.copy2(file_path, dest)

                files_list.append({
                    "original": str(file_path),
                    "imported": str(dest)
                })
                imported += 1
            except Exception as e:
                logger.error(f"复制文件失败: {file_path}, {e}")
                skipped += 1

    return {
        "success": True,
        "data": {
            "total_files": imported + skipped,
            "imported": imported,
            "skipped": skipped,
            "files": files_list
        },
        "message": f"Imported {imported} files from folder"
    }


@router.get("/supported-types")
async def get_supported_types() -> Dict[str, Any]:
    """
    获取支持的文件类型列表

    Returns:
        {
            "success": True,
            "data": {
                "types": ["pdf", "docx", "doc", "md", "txt", "png", "jpg", ...]
            }
        }
    """
    supported = [
        # Documents
        "pdf", "docx", "doc", "md", "txt", "rtf", "odt",
        # Spreadsheets
        "xlsx", "xls", "csv", "ods",
        # Images
        "png", "jpg", "jpeg", "gif", "bmp", "svg", "webp",
        # Archives
        "zip", "rar", "7z", "tar", "gz",
        # Audio
        "mp3", "wav", "flac", "aac", "ogg",
        # Video
        "mp4", "avi", "mkv", "mov", "wmv",
        # Code
        "py", "js", "ts", "java", "cpp", "c", "go", "rs"
    ]

    return {
        "success": True,
        "data": {"types": supported}
    }


# 安全路径黑名单 - 只禁止根目录和系统目录
# 格式为 Path.resolve() 后的标准化路径
FORBIDDEN_PATHS = {
    # Windows 根目录
    "C:\\", "D:\\", "E:\\", "F:\\", "G:\\",
    "C:/", "D:/", "E:/", "F:/", "G:/",
    # Linux/Mac 根目录
    "/",
    # Windows 系统目录 (小写用于不区分大小写比较)
    "/windows",
    "/windows/system32",
    "/windows/syswow64",
    "/windows/system",
    "/program files",
    "/program files (x86)",
    "/programfiles",
    "/programfiles(x86)",
    "/boot",
    "/system",
    "/etc",
    "/sys",
    "/proc",
    "/root",
    "/bin",
    "/lib",
    "/lib64",
    "/sbin",
    "/usr/lib",
    "/var/log",
    "/var/run",
    "/tmp",
    "/dev",
    # 用户主目录根 (谨慎)
    "/home",
    "/users",
}


def _is_path_safe(path: str) -> bool:
    """检查路径是否安全：禁止扫描系统目录和磁盘根目录"""
    try:
        resolved = Path(path).resolve()
        resolved_str = str(resolved).lower()

        # 检查是否在黑名单中
        if resolved_str in FORBIDDEN_PATHS:
            return False

        # 检查是否是黑名单路径的子目录
        for forbidden in FORBIDDEN_PATHS:
            if resolved_str.startswith(forbidden.lower() + "\\") or resolved_str.startswith(forbidden.lower() + "/"):
                return False

        return True
    except Exception:
        return False


def _is_system_path(path: str) -> bool:
    """检查路径是否为系统目录（用于 target_base_path 校验）"""
    return not _is_path_safe(path)


def _detect_object_type(path: Path, is_dir: bool, name: str) -> tuple:
    if not is_dir:
        ext = path.suffix.lower().lstrip(".")
        if ext in {"zip", "rar", "7z", "tar", "gz"}:
            return ("archive_file", 95, "压缩包格式文件", True, "压缩包整体处理不拆分")
        return ("normal_file", 90, f"{ext.upper()}文档文件", False, None)

    children = list(path.iterdir()) if path.exists() else []
    child_names = [c.name.lower() for c in children]
    child_count = len(children)

    software_indicators = [ind for ind in SOFTWARE_PACKAGE_INDICATORS if ind.lower() in child_names or ind.lower() in name.lower()]
    if len(software_indicators) >= 2 or any(ind in child_names for ind in ["exe", "dll"]) or "绿色版" in name:
        return ("software_package", 91, f"含{','.join(software_indicators[:3])}等程序文件", True, "软件包整体移动不扫描内部")

    project_keywords = [kw for kw in PROJECT_FOLDER_KEYWORDS if kw in name]
    if len(project_keywords) >= 1 and child_count > 0:
        return ("project_folder", 87, f"文件夹名含{','.join(project_keywords)}关键词", True, "工程项目整体归档不拆分")

    customer_keywords = [kw for kw in CUSTOMER_PACKAGE_KEYWORDS if kw in name]
    if len(customer_keywords) >= 2:
        return ("customer_package", 82, f"文件夹名含{','.join(customer_keywords)}关键词", True, "客户资料包整体归档不拆分")

    return ("normal_file", 70, "普通文件夹", False, None)


PROJECT_FOLDER_KEYWORDS = ["项目", "工程", "建设", "体系", "安全", "方案", "投标", "验收", "交付", "专项"]
CUSTOMER_PACKAGE_KEYWORDS = ["客户", "公司", "报价", "合同", "资质", "营业执照", "地图标注", "资料"]
SOFTWARE_PACKAGE_INDICATORS = ["exe", "dll", "bin", "lib", "plugins", "plugin", "config", "resources", "uninstall", "readme", "readme.txt", "license", "setup", "install"]


class ScanFolderRequest(BaseModel):
    folder_path: str
    recursive: bool = True
    max_depth: int = 1  # 默认深度1，不深度递归


@router.post("/scan-folder")
async def scan_folder(request: ScanFolderRequest) -> Dict[str, Any]:
    folder_path = Path(request.folder_path).resolve()

    if not folder_path.exists():
        raise HTTPException(status_code=404, detail="文件夹不存在")

    if not folder_path.is_dir():
        raise HTTPException(status_code=400, detail="指定的路径不是文件夹")

    if not _is_path_safe(str(folder_path)):
        raise HTTPException(status_code=403, detail="禁止扫描系统目录或磁盘根目录")

    task_id = str(uuid.uuid4())
    items = []
    max_depth = request.max_depth if request.recursive else 1

    def scan_recursive(current_path: Path, depth: int = 0):
        if depth > max_depth:
            return
        try:
            for entry in current_path.iterdir():
                try:
                    is_dir = entry.is_dir()
                    name = entry.name
                    size = 0 if is_dir else entry.stat().st_size if entry.exists() else 0
                    modified = entry.stat().st_mtime if entry.exists() else 0
                    obj_type, confidence, reason, protected, protected_reason = _detect_object_type(entry, is_dir, name)

                    item = {
                        "id": f"item-{uuid.uuid4().hex[:8]}",
                        "name": name,
                        "path": str(entry),
                        "type": obj_type,
                        "confidence": confidence,
                        "reason": reason,
                        "protected": protected,
                        "protectedReason": protected_reason,
                        "scanDepth": depth,
                        "childrenCount": len(list(entry.iterdir())) if is_dir else 0,
                        "size": size,
                        "extension": entry.suffix.lower().lstrip(".") if not is_dir else None,
                        "modifiedAt": datetime.fromtimestamp(modified).isoformat() if modified else None,
                    }
                    items.append(item)

                    # 受保护对象不继续拆内部文件
                    if is_dir and request.recursive and depth < max_depth and not protected:
                        scan_recursive(entry, depth + 1)
                except PermissionError:
                    continue
                except OSError:
                    continue
        except PermissionError:
            pass

    scan_recursive(folder_path)

    # 统计5类数量
    counts = {
        "normal_file": 0,
        "software_package": 0,
        "project_folder": 0,
        "customer_package": 0,
        "archive_file": 0,
    }
    for item in items:
        counts[item["type"]] = counts.get(item["type"], 0) + 1

    return {
        "success": True,
        "data": {
            "task_id": task_id,
            "items": items,
            "total_count": len(items),
            "scan_path": str(folder_path),
            "counts": counts,
            "protected_count": sum(1 for i in items if i.get("protected")),
        },
        "message": f"扫描完成，共发现 {len(items)} 个对象"
    }


class OrganizePreviewRequest(BaseModel):
    task_id: str
    source_path: str
    target_base_path: str
    action_mode: str
    items: List[Dict[str, Any]]


def _build_preview_target_path(target_base_path: str, action_mode: str, item: Dict, year: int) -> str:
    name = item["name"]
    obj_type = item["type"]
    protected = item.get("protected", False)

    if protected:
        if obj_type == "software_package":
            return f"{target_base_path}/软件归档/绿色软件/{name}"
        elif obj_type == "project_folder":
            return f"{target_base_path}/项目归档/{year}年{name}"
        elif obj_type == "customer_package":
            return f"{target_base_path}/客户资料/{name}"
        elif obj_type == "archive_file":
            return f"{target_base_path}/压缩包归档/{name}"

    ext = str(item.get("extension") or Path(name).suffix.lstrip(".")).lower()
    sub_dir = "其他文件"
    if ext in {"pdf", "doc", "docx", "txt", "rtf"}:
        sub_dir = "文档"
    elif ext in {"xls", "xlsx", "csv"}:
        sub_dir = "表格"
    elif ext in {"ppt", "pptx", "key", "odp"}:
        sub_dir = "演示"
    elif ext in {"jpg", "jpeg", "png", "gif", "bmp", "webp", "svg"}:
        sub_dir = "图片"

    if action_mode == "keep_in_place":
        parent = Path(item["path"]).parent
        return f"{parent}/已整理/{sub_dir}/{name}"

    return f"{target_base_path}/{year}/{sub_dir}/{name}"


@router.post("/organize-preview")
async def organize_preview(request: OrganizePreviewRequest) -> Dict[str, Any]:
    if not request.source_path or not request.target_base_path:
        raise HTTPException(status_code=400, detail="source_path 和 target_base_path 不能为空")

    year = datetime.now().year
    preview_items = []

    for idx, item in enumerate(request.items):
        target_path = _build_preview_target_path(request.target_base_path, request.action_mode, item, year)
        target_exists = False
        try:
            target_exists = Path(target_path).exists()
        except Exception:
            target_exists = False
        has_conflict = target_exists
        new_name = f"{Path(item['name']).stem}_整理{Path(item['name']).suffix}" if has_conflict else None

        is_protected = item.get("protected", False)
        scan_inside = not is_protected
        item_action = request.action_mode
        if is_protected and request.action_mode in ("move_to_archive", "copy_to_archive", "keep_in_place"):
            item_action = "move_as_unit" if request.action_mode != "copy_to_archive" else "copy_to_archive"

        preview_items.append({
            "id": f"preview-{idx + 1}",
            "name": item["name"],
            "sourcePath": item["path"],
            "targetPath": target_path,
            "objectType": item["type"],
            "action": item_action,
            "protected": is_protected,
            "moveAsUnit": is_protected,
            "scanInside": scan_inside,
            "conflictStatus": "rename_required" if has_conflict else "none",
            "riskLevel": "medium" if has_conflict else ("high" if is_protected and request.action_mode == "move_to_archive" else "low"),
            "reason": item.get("reason", ""),
            "size": item.get("size", 0),
            "newName": new_name,
        })

    move_count = sum(1 for p in preview_items if p["action"] in ("move_to_archive", "move_as_unit"))
    copy_count = sum(1 for p in preview_items if p["action"] == "copy_to_archive")
    skip_count = sum(1 for p in preview_items if p["action"] == "analyze_only")
    protected_count = sum(1 for p in preview_items if p["protected"])
    conflict_count = sum(1 for p in preview_items if p["conflictStatus"] != "none")

    preview_data = {
        "task_id": request.task_id,
        "source_path": request.source_path,
        "target_base_path": request.target_base_path,
        "action_mode": request.action_mode,
        "items": preview_items,
        "total_count": len(preview_items),
        "move_count": move_count,
        "copy_count": copy_count,
        "skip_count": skip_count,
        "protected_count": protected_count,
        "conflict_count": conflict_count,
        "estimated_size": sum(p.get("size", 0) for p in preview_items),
        "risks": [],
    }

    _preview_tasks[request.task_id] = {
        "id": request.task_id,
        "created_at": datetime.utcnow().isoformat(),
        "preview": preview_data,
    }

    return {
        "success": True,
        "data": preview_data,
        "message": f"预览生成完成，共 {len(preview_items)} 个对象"
    }


class ExecuteOrganizeRequest(BaseModel):
    task_id: str
    preview_id: Optional[str] = None
    confirmed: bool = False
    preview: Optional[Dict[str, Any]] = None


@router.post("/execute-organize")
async def execute_organize(request: ExecuteOrganizeRequest) -> Dict[str, Any]:
    if not request.confirmed:
        raise HTTPException(status_code=400, detail="必须确认后才能执行整理")

    preview_key = request.preview_id or request.task_id
    preview_data = None
    if preview_key and preview_key in _preview_tasks:
        preview_data = _preview_tasks[preview_key]["preview"]
    elif request.preview:
        preview_data = request.preview
    else:
        raise HTTPException(status_code=400, detail="缺少有效的 previewId 或 preview 数据")

    rollback_data = []
    logs = []
    start_time = datetime.utcnow()

    try:
        for item in preview_data.get("items", []):
            source = Path(item["sourcePath"])
            target = Path(item["targetPath"])
            action = item.get("action", "move_to_archive")

            if not source.exists():
                logs.append({
                    "id": str(uuid.uuid4()),
                    "itemId": item.get("id"),
                    "itemName": item.get("name"),
                    "sourcePath": str(source),
                    "targetPath": str(target),
                    "action": action,
                    "result": "skipped",
                    "success": False,
                    "error": "源文件不存在",
                    "rollbackAvailable": False,
                })
                continue

            target.parent.mkdir(parents=True, exist_ok=True)

            if target.exists():
                raise HTTPException(status_code=409, detail=f"目标路径已存在：{target}")

            if action in ("move_to_archive", "move_as_unit"):
                shutil.move(str(source), str(target))
                rollback_data.append({"source": str(source), "target": str(target), "action": "move"})
            elif action == "copy_to_archive":
                if source.is_dir():
                    shutil.copytree(str(source), str(target))
                else:
                    shutil.copy2(str(source), str(target))
                rollback_data.append({"source": str(target), "action": "delete"})

            logs.append({
                "id": str(uuid.uuid4()),
                "itemId": item.get("id"),
                "itemName": item.get("name"),
                "objectType": item.get("objectType"),
                "sourcePath": str(source),
                "targetPath": str(target),
                "action": action,
                "result": "success",
                "success": True,
                "rollbackAvailable": action in ("move_to_archive", "move_as_unit", "copy_to_archive"),
            })

    except Exception as e:
        logger.error(f"整理执行失败: {e}")
        return {
            "success": False,
            "data": {
                "task_id": request.task_id,
                "start_time": start_time.isoformat(),
                "end_time": datetime.utcnow().isoformat(),
                "success": False,
                "logs": logs,
            },
            "message": f"整理执行失败: {str(e)}"
        }

    end_time = datetime.utcnow()
    success_count = sum(1 for l in logs if l.get("success"))
    fail_count = len(logs) - success_count
    batch_id = str(uuid.uuid4()) if rollback_data else None
    if batch_id:
        _organize_batches[batch_id] = {
            "batch_id": batch_id,
            "task_id": request.task_id,
            "rollback_data": rollback_data,
            "logs": logs,
            "target_directory": preview_data.get("target_base_path", ""),
            "created_at": start_time.isoformat(),
        }

    return {
        "success": True,
        "data": {
            "task_id": request.task_id,
            "start_time": start_time.isoformat(),
            "end_time": end_time.isoformat(),
            "success": True,
            "total_count": len(logs),
            "move_count": sum(1 for l in logs if l.get("action") in ("move_to_archive", "move_as_unit")),
            "copy_count": sum(1 for l in logs if l.get("action") == "copy_to_archive"),
            "skip_count": sum(1 for l in logs if l.get("result") == "skipped"),
            "protected_count": sum(1 for l in logs if l.get("protected")),
            "failed_count": fail_count,
            "target_directory": preview_data.get("target_base_path", ""),
            "logs": logs,
            "can_rollback": len(rollback_data) > 0,
            "rollback_id": batch_id,
        },
        "message": f"整理完成，成功 {success_count} 个，失败 {fail_count} 个"
    }


class RollbackOrganizeRequest(BaseModel):
    rollback_id: str
    batch_id: Optional[str] = None
    logs: Optional[List[Dict[str, Any]]] = None


def _derive_rollback_target_root(rollback_logs: List[Dict[str, Any]]) -> Optional[Path]:
    target_paths = [
        Path(log["targetPath"]).resolve()
        for log in rollback_logs
        if log.get("targetPath")
    ]
    if not target_paths:
        return None
    if len(target_paths) == 1:
        return target_paths[0].parent
    return Path(os.path.commonpath([str(path) for path in target_paths])).resolve()


def _cleanup_empty_parents(start_path: Path, stop_at: Optional[Path]) -> None:
    if stop_at is None:
        return

    stop = stop_at.resolve()
    current = start_path.resolve()
    while current != stop and stop in current.parents:
        try:
            current.rmdir()
        except OSError:
            break
        current = current.parent


@router.post("/rollback-organize")
async def rollback_organize(request: RollbackOrganizeRequest) -> Dict[str, Any]:
    restored = 0
    failed = 0
    logs = []

    batch = _organize_batches.get(request.batch_id) if request.batch_id else None
    rollback_logs = request.logs or (batch.get("logs") if batch else [])
    rollback_logs = sorted(
        rollback_logs,
        key=lambda log: len(Path(log.get("targetPath") or log.get("sourcePath") or "").parts),
        reverse=True,
    )
    target_root = (
        Path(batch["target_directory"]).resolve()
        if batch and batch.get("target_directory")
        else _derive_rollback_target_root(rollback_logs)
    )

    for log in rollback_logs:
        if not log.get("rollbackAvailable"):
            continue

        source = log.get("targetPath") or log.get("sourcePath")
        target = log.get("sourcePath")

        try:
            source_path = Path(source)
            target_path = Path(target) if target else None
            if log.get("action") in ("move_to_archive", "move_as_unit") and source_path.exists() and target_path:
                target_path.parent.mkdir(parents=True, exist_ok=True)
                if not target_path.exists():
                    shutil.move(str(source_path), str(target_path))
                    _cleanup_empty_parents(source_path.parent, target_root)
                    restored += 1
            elif log.get("action") == "copy_to_archive" and source_path.exists():
                if source_path.is_dir():
                    shutil.rmtree(str(source_path))
                else:
                    source_path.unlink()
                _cleanup_empty_parents(source_path.parent, target_root)
                restored += 1
        except Exception as e:
            failed += 1
            logs.append({
                "itemName": log.get("itemName"),
                "result": "failed",
                "error": str(e),
            })

    return {
        "success": True,
        "data": {
            "rollback_id": request.rollback_id,
            "restored": restored,
            "failed": failed,
            "logs": logs,
        },
        "message": f"回滚完成，恢复 {restored} 个，失败 {failed} 个"
    }
