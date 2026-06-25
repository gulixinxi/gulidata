"""
规则管理 API (V1-SUGGEST-003)

永久规则的 CRUD 操作。
"""

from fastapi import APIRouter, HTTPException, Query, Depends
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from sqlalchemy.orm import Session
import logging
import json
import uuid

from core.database import get_db
from repositories.rule import RuleRepo
from repositories.file import FileRepo
from models.models import Rule

logger = logging.getLogger(__name__)
router = APIRouter()


# ============ Request/Response Models ============

class RuleCondition(BaseModel):
    """规则条件"""
    file_type: Optional[str] = None  # 文件类型，如 ".pdf"
    name_contains: Optional[str] = None  # 文件名包含
    name_pattern: Optional[str] = None  # 文件名正则
    size_min: Optional[int] = None  # 最小大小
    size_max: Optional[int] = None  # 最大大小
    created_within_days: Optional[int] = None  # 创建时间在 N 天内


class RuleAction(BaseModel):
    """规则动作"""
    action: str  # "move", "copy", "archive", "add_tags", "set_project"
    target_path: Optional[str] = None
    tags: Optional[List[str]] = None
    project_id: Optional[str] = None
    client_id: Optional[str] = None


class RuleCreate(BaseModel):
    """创建规则"""
    name: str
    description: Optional[str] = None
    conditions: RuleCondition
    actions: List[RuleAction]
    priority: int = 0
    enabled: bool = True


class RuleUpdate(BaseModel):
    """更新规则"""
    name: Optional[str] = None
    description: Optional[str] = None
    conditions: Optional[RuleCondition] = None
    actions: Optional[List[RuleAction]] = None
    priority: Optional[int] = None
    enabled: Optional[bool] = None


class RuleResponse(BaseModel):
    """规则响应"""
    id: str
    name: str
    description: Optional[str]
    conditions: Dict[str, Any]
    actions: List[Dict[str, Any]]
    priority: int
    enabled: bool
    created_at: str
    updated_at: str


def _rule_to_response(rule: Rule) -> Dict[str, Any]:
    """Convert Rule model to response dict"""
    conditions = {}
    actions = []
    if rule.conditions:
        try:
            conditions = json.loads(rule.conditions) if isinstance(rule.conditions, str) else rule.conditions
        except:
            conditions = {}
    if rule.actions:
        try:
            actions = json.loads(rule.actions) if isinstance(rule.actions, str) else rule.actions
        except:
            actions = []
    return {
        "id": rule.id,
        "name": rule.name,
        "description": rule.description,
        "conditions": conditions,
        "actions": actions,
        "priority": rule.priority or 0,
        "enabled": rule.enabled == "1",
        "created_at": rule.created_at.isoformat() if rule.created_at else "",
        "updated_at": rule.updated_at.isoformat() if rule.updated_at else ""
    }


def _match_file(file, pattern: Dict[str, Any]) -> bool:
    """Check if a file matches the pattern"""
    if pattern.get("file_type") and file.file_type:
        if pattern["file_type"].lstrip(".") != file.file_type.lstrip("."):
            return False
    if pattern.get("name_contains") and file.name:
        if pattern["name_contains"] not in file.name:
            return False
    if pattern.get("name_pattern") and file.name:
        import re
        try:
            if not re.search(pattern["name_pattern"], file.name):
                return False
        except:
            pass
    return True


@router.get("/suggestions")
async def get_rule_suggestions() -> Dict[str, Any]:
    """
    Get auto-generated rule suggestions based on observed patterns.

    Returns: { success: bool, data: { suggestions: [...] }, message: str }
    """
    from services.rule_learner import get_suggested_rules
    suggestions = get_suggested_rules()
    return {
        "success": True,
        "data": {"suggestions": suggestions},
        "message": f"Found {len(suggestions)} suggested rules"
    }


@router.get("")
async def list_rules(
    enabled: Optional[bool] = Query(None, description="过滤启用状态"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    获取规则列表

    Returns:
        {
            "success": true,
            "data": {
                "rules": [...],
                "total": 10
            }
        }
    """
    repo = RuleRepo(db)

    if enabled is not None:
        rules = repo.list_by_enabled(enabled)
    else:
        rules = repo.list_all()

    total = len(rules)
    # Apply pagination
    rules = rules[offset:offset + limit]

    return {
        "success": True,
        "data": {
            "rules": [_rule_to_response(r) for r in rules],
            "total": total,
            "limit": limit,
            "offset": offset
        },
        "message": "OK"
    }


@router.get("/{rule_id}")
async def get_rule(rule_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    获取单个规则详情

    Returns:
        {
            "success": true,
            "data": {
                "rule": {...}
            }
        }
    """
    rule = RuleRepo(db).get(rule_id)
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")

    return {
        "success": True,
        "data": {
            "rule": _rule_to_response(rule)
        },
        "message": "OK"
    }


@router.post("")
async def create_rule(rule_data: RuleCreate, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    创建新规则

    Request:
        {
            "name": "合同归档规则",
            "description": "将合同文件归档到指定目录",
            "conditions": {
                "file_type": ".pdf",
                "name_contains": "合同"
            },
            "actions": [
                {
                    "action": "move",
                    "target_path": "/archive/contracts"
                }
            ],
            "priority": 10,
            "enabled": true
        }

    Returns:
        {
            "success": true,
            "data": {
                "rule_id": "xxx"
            },
            "message": "规则创建成功"
        }
    """
    logger.info(f"创建规则: {rule_data.name}")

    rule = Rule(
        id=str(uuid.uuid4()),
        name=rule_data.name,
        description=rule_data.description,
        conditions=json.dumps(rule_data.conditions.model_dump(exclude_none=True)),
        actions=json.dumps([a.model_dump(exclude_none=True) for a in rule_data.actions]),
        priority=rule_data.priority,
        enabled="1" if rule_data.enabled else "0"
    )

    created = RuleRepo(db).create(rule)

    return {
        "success": True,
        "data": {
            "rule_id": created.id
        },
        "message": "规则创建成功"
    }


@router.put("/{rule_id}")
async def update_rule(rule_id: str, rule_data: RuleUpdate, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    更新规则

    Returns:
        {
            "success": true,
            "message": "规则更新成功"
        }
    """
    logger.info(f"更新规则: {rule_id}")

    update_dict = {}
    if rule_data.name is not None:
        update_dict["name"] = rule_data.name
    if rule_data.description is not None:
        update_dict["description"] = rule_data.description
    if rule_data.conditions is not None:
        update_dict["conditions"] = json.dumps(rule_data.conditions.model_dump(exclude_none=True))
    if rule_data.actions is not None:
        update_dict["actions"] = json.dumps([a.model_dump(exclude_none=True) for a in rule_data.actions])
    if rule_data.priority is not None:
        update_dict["priority"] = rule_data.priority
    if rule_data.enabled is not None:
        update_dict["enabled"] = "1" if rule_data.enabled else "0"

    updated = RuleRepo(db).update(rule_id, **update_dict)
    if not updated:
        raise HTTPException(status_code=404, detail="Rule not found")

    return {
        "success": True,
        "data": {},
        "message": "规则更新成功"
    }


@router.delete("/{rule_id}")
async def delete_rule(rule_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    删除规则

    Returns:
        {
            "success": true,
            "message": "规则删除成功"
        }
    """
    logger.info(f"删除规则: {rule_id}")

    deleted = RuleRepo(db).delete(rule_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Rule not found")

    return {
        "success": True,
        "data": {},
        "message": "规则删除成功"
    }


@router.post("/learn")
async def learn_from_action(action_data: Dict[str, Any], db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    从用户操作学习新规则

    Request:
        {
            "pattern": {"file_type": "pdf", "name_contains": "合同"},
            "action": "archive",
            "file_ids": ["file-id-1", "file-id-2"]
        }

    Returns:
        {
            "success": true,
            "data": {
                "learned": true,
                "rule_id": "xxx",
                "rule": {...}
            },
            "message": "已学习新规则"
        }
    """
    logger.info(f"从操作学习规则: {action_data}")

    pattern = action_data.get("pattern", {})
    action_str = action_data.get("action", "organize")

    rule = Rule(
        id=str(uuid.uuid4()),
        name=f"自动学习的规则 - {action_str}",
        description="从用户行为自动学习",
        conditions=json.dumps(pattern),
        actions=json.dumps([{"action": action_str}]),
        priority=0,
        enabled="1"
    )

    created = RuleRepo(db).create(rule)

    return {
        "success": True,
        "data": {
            "learned": True,
            "rule_id": created.id,
            "rule": _rule_to_response(created)
        },
        "message": "已学习新规则"
    }


@router.post("/test")
async def test_rule(test_data: Dict[str, Any], db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    测试规则匹配

    Request:
        {
            "pattern": {"file_type": "pdf", "name_contains": "合同"}
        }

    Returns:
        {
            "success": true,
            "data": {
                "matched": [{file_id, file_name, matched_reason}],
                "unmatched": []
            }
        }
    """
    pattern = test_data.get("pattern", {})
    logger.info(f"测试规则匹配: {pattern}")

    files = FileRepo(db).list_all(limit=1000)
    matched = []

    for f in files:
        if _match_file(f, pattern):
            reasons = []
            if pattern.get("file_type"):
                reasons.append(f"file_type={f.file_type}")
            if pattern.get("name_contains"):
                reasons.append(f"name_contains='{pattern['name_contains']}'")
            matched.append({
                "file_id": f.id,
                "file_name": f.name,
                "matched_reason": "; ".join(reasons)
            })

    return {
        "success": True,
        "data": {
            "matched": matched,
            "unmatched": []
        },
        "message": f"测试完成，匹配 {len(matched)} 个文件"
    }