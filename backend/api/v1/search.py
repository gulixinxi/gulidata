"""
Search API Endpoints (V1-SEARCH-001)

自然语言搜索接口。
"""

import json
import logging
import os
import sys
import importlib
from datetime import datetime
from pathlib import Path
from typing import List, Optional, Dict, Any

# Add packages/ai-core to path for vector search
sys.path.insert(0, str(Path(__file__).resolve().parents[2].parent / "packages"))

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import or_

from core.database import get_db
from repositories.file import FileRepo
from repositories.tag import TagRepo
from repositories.project import ProjectRepo
from repositories.client import ClientRepo
from repositories.suggestion import SuggestionRepo
from models.models import File, FileStatus

logger = logging.getLogger(__name__)
router = APIRouter()

_vector_store = None
_embedding_fn = None


def _load_embedding_function():
    global _embedding_fn
    if _embedding_fn is None:
        embeddings_module = importlib.import_module("ai_core.embeddings")
        _embedding_fn = embeddings_module.get_embedding
    return _embedding_fn


def _load_vector_store_class():
    vector_store_module = importlib.import_module("ai_core.vector_store")
    return vector_store_module.VectorStore


def get_vector_store():
    if os.getenv("GULIDATA_DISABLE_VECTOR_SEARCH") == "1":
        raise RuntimeError("Vector search disabled")
    persist_dir = Path("./data/chroma")
    if not persist_dir.exists():
        raise RuntimeError("Chroma store is not initialized; fallback to database search")

    global _vector_store
    if _vector_store is None:
        vector_store_class = _load_vector_store_class()
        _vector_store = vector_store_class(persist_dir=str(persist_dir))
    return _vector_store

SEARCH_HISTORY_FILE = os.path.join(os.path.dirname(__file__), "..", "search_history.json")


class SearchResult(BaseModel):
    """搜索结果"""
    file_id: str
    file_name: str
    content_preview: str
    distance: float
    relevance: float


class SearchResponse(BaseModel):
    """搜索响应"""
    results: List[SearchResult]
    total: int
    query: str


class SearchRequest(BaseModel):
    """PRD-compatible search request body."""
    query: str = ""
    filters: Optional[Dict[str, Any]] = None
    page: int = 1
    page_size: int = 20


def _load_history() -> List[Dict[str, Any]]:
    """Load search history from JSON file."""
    if not os.path.exists(SEARCH_HISTORY_FILE):
        return []
    try:
        with open(SEARCH_HISTORY_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def _save_history(history: List[Dict[str, Any]]) -> None:
    """Save search history to JSON file."""
    try:
        with open(SEARCH_HISTORY_FILE, "w", encoding="utf-8") as f:
            json.dump(history, f, ensure_ascii=False, indent=2)
    except Exception as e:
        logger.error(f"Failed to save search history: {e}")


@router.get("")
async def search(
    q: str = Query("", description="搜索查询"),
    type: Optional[str] = Query(None, description="文件类型过滤"),
    project: Optional[str] = Query(None, description="项目 ID 过滤"),
    client: Optional[str] = Query(None, description="客户 ID 过滤"),
    tag: Optional[str] = Query(None, description="标签 ID 过滤"),
    status: Optional[str] = Query(None, description="状态过滤"),
    page: int = Query(1, ge=1, description="页码"),
    page_size: int = Query(20, ge=1, le=100, description="每页数量"),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    自然语言搜索

    使用向量相似性进行语义搜索。

    Query params:
        q: 搜索查询
        page: 页码，默认 1
        page_size: 每页数量，默认 20
        type: 文件类型过滤 (pdf, docx, etc.)
        project: 项目 ID 过滤
        client: 客户 ID 过滤
        tag: 标签 ID 过滤
        status: 状态过滤 (pending, organized, archived, deleted)

    Returns:
        {
            "success": true,
            "data": {
                "results": [
                    {
                        "file_id": "xxx",
                        "file_name": "合同.pdf",
                        "content_preview": "...匹配的文本片段...",
                        "distance": 0.15,
                        "relevance": 0.85
                    }
                ],
                "total": 10,
                "query": "上个月的合同"
            }
        }
    """
    logger.info(f"搜索请求: q={q}, page={page}, page_size={page_size}")

    file_repo = FileRepo(db)
    offset = (page - 1) * page_size

    # Try vector search first if query provided
    if q:
        try:
            vs = get_vector_store()
            query_embedding = _load_embedding_function()(q)
            filter_metadata = {}
            if type:
                filter_metadata["file_type"] = type
            if project:
                filter_metadata["project_id"] = project
            if client:
                filter_metadata["client_id"] = client
            if status:
                filter_metadata["status"] = status

            vector_results = vs.query(query_embedding, top_k=page_size * 2, filter_metadata=filter_metadata if filter_metadata else None)
            if vector_results and vector_results.get("ids"):
                file_ids = vector_results["ids"][0]
                distances = vector_results.get("distances", [[]])[0]
                documents = vector_results.get("documents", [[]])[0]

                # Fetch files by IDs from DB to get full metadata
                if file_ids:
                    files = db.query(File).filter(File.id.in_(file_ids)).all()
                    file_map = {f.id: f for f in files}

                    results = []
                    for i, file_id in enumerate(file_ids):
                        if file_id in file_map:
                            f = file_map[file_id]
                            results.append({
                                "file_id": f.id,
                                "file_name": f.name,
                                "content_preview": documents[i][:200] if i < len(documents) else (f.summary[:200] if f.summary else ""),
                                "distance": distances[i] if i < len(distances) else 0.0,
                                "relevance": 1.0 - distances[i] if i < len(distances) and distances[i] <= 1.0 else 0.85
                            })

                    if results:
                        total = len(results)
                        return {
                            "success": True,
                            "data": {
                                "results": results[offset:offset + page_size],
                                "total": total,
                                "query": q
                            },
                            "message": "向量搜索完成"
                        }
        except Exception as e:
            logger.warning(f"向量搜索失败，回退到数据库搜索: {e}")

    # Fallback to DB/keyword search
    query = file_repo._db.query(File)

    # Text search on name
    if q:
        query = query.filter(File.name.ilike(f"%{q}%"))

    # Type filter
    if type:
        query = query.filter(File.file_type == type)

    # Project filter
    if project:
        query = query.filter(File.project_id == project)

    # Client filter
    if client:
        query = query.filter(File.client_id == client)

    # Status filter
    if status:
        try:
            fs = FileStatus(status)
            query = query.filter(File.status == fs)
        except ValueError:
            pass

    # Get total count
    total = query.count()

    # Apply pagination and get results
    files = query.offset(offset).limit(page_size).all()

    results = []
    for f in files:
        results.append({
            "file_id": f.id,
            "file_name": f.name,
            "content_preview": f.summary[:200] if f.summary else "",
            "distance": 0.0,
            "relevance": 0.85
        })

    return {
        "success": True,
        "data": {
            "results": results,
            "total": total,
            "query": q
        },
        "message": "搜索完成"
    }


@router.post("")
async def search_by_body(
    request: SearchRequest,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    PRD-compatible semantic search.

    The frontend currently uses GET /api/v1/search?q=..., while the V1 PRD
    defines POST /api/v1/search with {query, filters}. Keep both contracts
    working so callers do not drift.
    """
    filters = request.filters or {}
    return await search(
        q=request.query,
        type=(filters.get("type") or (filters.get("types") or [None])[0]),
        project=(filters.get("project") or (filters.get("projectIds") or [None])[0]),
        client=filters.get("client"),
        tag=(filters.get("tag") or (filters.get("tags") or [None])[0]),
        status=filters.get("status"),
        page=request.page,
        page_size=request.page_size,
        db=db,
    )


@router.get("/history")
async def get_search_history(
    limit: int = Query(10, ge=1, le=50)
) -> Dict[str, Any]:
    """
    获取搜索历史

    Returns:
        {
            "success": true,
            "data": {
                "history": ["合同", "运营方案"]
            }
        }
    """
    history = _load_history()
    return {
        "success": True,
        "data": {
            "history": [item.get("query", "") for item in history[-limit:] if item.get("query")]
        },
        "message": "OK"
    }


@router.post("/history")
async def add_search_history(
    body: Dict[str, Any]
) -> Dict[str, Any]:
    """
    添加搜索历史

    Request body:
        { "query": "搜索词" }

    Returns:
        { "success": true }
    """
    query = body.get("query", "")
    if not query:
        return {"success": False, "data": {}, "message": "query is required"}

    logger.info(f"添加搜索历史: {query}")

    history = _load_history()
    history.append({
        "query": query,
        "timestamp": datetime.utcnow().isoformat()
    })
    _save_history(history)

    return {
        "success": True,
        "data": {},
        "message": "OK"
    }


@router.delete("/history")
async def clear_search_history() -> Dict[str, Any]:
    """
    清除搜索历史

    Returns:
        { "success": true }
    """
    _save_history([])
    return {
        "success": True,
        "data": {},
        "message": "已清除搜索历史"
    }


@router.get("/filters")
async def get_search_filters(
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    获取搜索过滤器选项

    Returns:
        {
            "success": true,
            "data": {
                "file_types": [
                    {"value": "pdf", "label": "PDF 文档"},
                    {"value": "docx", "label": "Word 文档"},
                    ...
                ],
                "projects": [...],
                "clients": [...],
                "tags": [...],
                "statuses": [...],
                "date_ranges": [
                    {"value": "today", "label": "今天"},
                    {"value": "this_week", "label": "本周"},
                    {"value": "this_month", "label": "本月"},
                    {"value": "last_month", "label": "上月"},
                    {"value": "this_year", "label": "今年"}
                ],
                "sort_options": [
                    {"value": "relevance", "label": "相关性"},
                    {"value": "date_desc", "label": "最新优先"},
                    {"value": "date_asc", "label": "最旧优先"},
                    {"value": "name_asc", "label": "名称 A-Z"},
                    {"value": "name_desc", "label": "名称 Z-A"},
                    {"value": "size_desc", "label": "大小递减"},
                    {"value": "size_asc", "label": "大小递增"}
                ]
            }
        }
    """
    # Get distinct file types from database
    file_types = db.query(File.file_type).filter(File.file_type.isnot(None)).distinct().all()
    file_type_options = [
        {"value": ft[0], "label": ft[0].upper() if ft[0] else "Unknown"}
        for ft in file_types
    ]

    # Get all tags
    tags = TagRepo(db).list_all()
    tag_options = [{"value": t.id, "label": t.name} for t in tags]

    # Get all projects
    projects = ProjectRepo(db).list_all()
    project_options = [{"value": p.id, "label": p.name} for p in projects]

    # Get all clients
    clients = ClientRepo(db).list_all()
    client_options = [{"value": c.id, "label": c.name} for c in clients]

    # Status options
    status_options = [
        {"value": "pending", "label": "待处理"},
        {"value": "organized", "label": "已整理"},
        {"value": "archived", "label": "已归档"},
        {"value": "deleted", "label": "已删除"},
    ]

    return {
        "success": True,
        "data": {
            "file_types": file_type_options,
            "tags": tag_options,
            "projects": project_options,
            "clients": client_options,
            "statuses": status_options,
            "date_ranges": [
                {"value": "today", "label": "今天"},
                {"value": "this_week", "label": "本周"},
                {"value": "this_month", "label": "本月"},
                {"value": "last_month", "label": "上月"},
                {"value": "this_year", "label": "今年"},
                {"value": "older", "label": "更早"}
            ],
            "sort_options": [
                {"value": "relevance", "label": "相关性"},
                {"value": "date_desc", "label": "最新优先"},
                {"value": "date_asc", "label": "最旧优先"},
                {"value": "name_asc", "label": "名称 A-Z"},
                {"value": "name_desc", "label": "名称 Z-A"},
                {"value": "size_desc", "label": "大小递减"},
                {"value": "size_asc", "label": "大小递增"}
            ]
        },
        "message": "OK"
    }


@router.get("/advanced")
async def advanced_search(
    q: str = Query("", description="搜索查询"),
    type: Optional[str] = Query(None, description="文件类型过滤"),
    project: Optional[str] = Query(None, description="项目 ID"),
    client: Optional[str] = Query(None, description="客户 ID"),
    tag: Optional[str] = Query(None, description="标签 ID"),
    status: Optional[str] = Query(None, description="状态过滤"),
    sort_by: str = Query("relevance", description="排序字段"),
    sort_order: str = Query("desc", description="排序方向: asc/desc"),
    page: int = Query(1, ge=1, description="页码"),
    page_size: int = Query(20, ge=1, le=100, description="每页数量"),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    高级搜索

    支持组合过滤和排序。

    Returns:
        {
            "success": true,
            "data": {
                "results": [...],
                "total": 100,
                "page": 1,
                "page_size": 20,
                "filters_applied": {...}
            }
        }
    """
    logger.info(f"高级搜索: q={q}, type={type}, project={project}, client={client}, tag={tag}, status={status}")

    file_repo = FileRepo(db)
    offset = (page - 1) * page_size

    # Try vector search first if query provided
    if q:
        try:
            vs = get_vector_store()
            query_embedding = _load_embedding_function()(q)
            filter_metadata = {}
            if type:
                filter_metadata["file_type"] = type
            if project:
                filter_metadata["project_id"] = project
            if client:
                filter_metadata["client_id"] = client
            if status:
                filter_metadata["status"] = status

            vector_results = vs.query(query_embedding, top_k=page_size * 2, filter_metadata=filter_metadata if filter_metadata else None)
            if vector_results and vector_results.get("ids"):
                file_ids = vector_results["ids"][0]
                distances = vector_results.get("distances", [[]])[0]
                documents = vector_results.get("documents", [[]])[0]

                # Fetch files by IDs from DB to get full metadata
                if file_ids:
                    files = db.query(File).filter(File.id.in_(file_ids)).all()
                    file_map = {f.id: f for f in files}

                    results = []
                    for i, file_id in enumerate(file_ids):
                        if file_id in file_map:
                            f = file_map[file_id]
                            results.append({
                                "file_id": f.id,
                                "file_name": f.name,
                                "content_preview": documents[i][:200] if i < len(documents) else (f.summary[:200] if f.summary else ""),
                                "distance": distances[i] if i < len(distances) else 0.0,
                                "relevance": 1.0 - distances[i] if i < len(distances) and distances[i] <= 1.0 else 0.85
                            })

                    if results:
                        # Apply sorting to vector results
                        if sort_by == "date_desc":
                            results.sort(key=lambda x: file_map.get(x["file_id"]).created_at if file_map.get(x["file_id"]) else 0, reverse=True)
                        elif sort_by == "date_asc":
                            results.sort(key=lambda x: file_map.get(x["file_id"]).created_at if file_map.get(x["file_id"]) else 0)
                        elif sort_by == "name_asc":
                            results.sort(key=lambda x: x["file_name"])
                        elif sort_by == "name_desc":
                            results.sort(key=lambda x: x["file_name"], reverse=True)

                        total = len(results)
                        return {
                            "success": True,
                            "data": {
                                "results": results[offset:offset + page_size],
                                "total": total,
                                "page": page,
                                "page_size": page_size,
                                "filters_applied": {
                                    "q": q,
                                    "type": type,
                                    "project": project,
                                    "client": client,
                                    "tag": tag,
                                    "status": status,
                                    "sort_by": sort_by,
                                    "sort_order": sort_order
                                }
                            },
                            "message": "向量搜索完成"
                        }
        except Exception as e:
            logger.warning(f"高级搜索向量搜索失败，回退到数据库搜索: {e}")

    # Fallback to DB/keyword search
    query = file_repo._db.query(File)

    # Text search on name
    if q:
        query = query.filter(File.name.ilike(f"%{q}%"))

    # Type filter
    if type:
        query = query.filter(File.file_type == type)

    # Project filter
    if project:
        query = query.filter(File.project_id == project)

    # Client filter
    if client:
        query = query.filter(File.client_id == client)

    # Status filter
    if status:
        try:
            fs = FileStatus(status)
            query = query.filter(File.status == fs)
        except ValueError:
            pass

    # Get total count
    total = query.count()

    # Apply sorting
    if sort_by == "date_desc":
        query = query.order_by(File.created_at.desc())
    elif sort_by == "date_asc":
        query = query.order_by(File.created_at.asc())
    elif sort_by == "name_asc":
        query = query.order_by(File.name.asc())
    elif sort_by == "name_desc":
        query = query.order_by(File.name.desc())
    elif sort_by == "size_desc":
        query = query.order_by(File.size.desc())
    elif sort_by == "size_asc":
        query = query.order_by(File.size.asc())

    # Apply pagination
    files = query.offset(offset).limit(page_size).all()

    results = []
    for f in files:
        results.append({
            "file_id": f.id,
            "file_name": f.name,
            "content_preview": f.summary[:200] if f.summary else "",
            "distance": 0.0,
            "relevance": 0.85
        })

    return {
        "success": True,
        "data": {
            "results": results,
            "total": total,
            "page": page,
            "page_size": page_size,
            "filters_applied": {
                "q": q,
                "type": type,
                "project": project,
                "client": client,
                "tag": tag,
                "status": status,
                "sort_by": sort_by,
                "sort_order": sort_order
            }
        },
        "message": "搜索完成"
    }


@router.get("/suggestions")
async def get_search_suggestions(
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    获取搜索建议（自动补全）

    Returns:
        {
            "success": true,
            "data": {
                "suggestions": [...]
            }
        }
    """
    # Get suggestions for pending files from SuggestionRepo
    suggestion_repo = SuggestionRepo(db)
    suggestions = suggestion_repo.list_all(limit=50)

    return {
        "success": True,
        "data": {
            "suggestions": [
                {
                    "file_id": s.file_id,
                    "action": s.action,
                    "confidence": s.confidence,
                    "reason": s.reason,
                    "target_path": s.target_path,
                    "status": s.status
                }
                for s in suggestions
            ]
        },
        "message": "OK"
    }
