"""
Rule learner service - detects patterns from user actions and suggests rules.
"""
import logging
import json
import uuid
from collections import defaultdict
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from models.models import File, Rule
from repositories.rule import RuleRepo

logger = logging.getLogger(__name__)

# Pattern counters: key -> count
_pattern_counts: Dict[str, int] = defaultdict(int)
_PATTERN_THRESHOLD = 3  # Suggest rule after 3 occurrences

def observe_action(file_type: str, name: str, action: str, project_id: Optional[str], tags: List[str]):
    """Record an action for pattern learning."""
    # Create pattern keys
    patterns = [
        f"type:{file_type}:{action}",
        f"project:{project_id}:{action}",
    ]
    if tags:
        patterns.append(f"tag:{tags[0]}:{action}")

    # Name-based patterns (extract keywords)
    keywords = ["合同", "报表", "报告", "视频", "图片", "文档", "模板"]
    for kw in keywords:
        if kw in name:
            patterns.append(f"name:{kw}:{action}")
            break

    for p in patterns:
        _pattern_counts[p] += 1
        logger.debug(f"Pattern observed: {p} (count={_pattern_counts[p]})")

def get_suggested_rules() -> List[Dict]:
    """Get rules that meet the threshold."""
    suggestions = []
    for pattern, count in _pattern_counts.items():
        if count >= _PATTERN_THRESHOLD:
            parts = pattern.split(":")
            if len(parts) == 3:
                field, value, action = parts
                suggestions.append({
                    "pattern": {field: value},
                    "action": action,
                    "confidence": min(count / 10, 1.0),  # 0.3 to 1.0
                    "occurrences": count
                })
    return suggestions


_LEARNABLE_KEYWORDS = ["合同", "协议", "责任书", "方案", "计划", "实施", "SOP", "流程", "报表", "数据", "财务", "统计"]


def _extract_keyword(name: str) -> Optional[str]:
    for keyword in _LEARNABLE_KEYWORDS:
        if keyword in name:
            return keyword
    return None


def _normalize_rule_conditions(raw_conditions: Any) -> Dict[str, Any]:
    if isinstance(raw_conditions, dict):
        return raw_conditions
    if isinstance(raw_conditions, str):
        try:
            parsed = json.loads(raw_conditions)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}


def _normalize_rule_actions(raw_actions: Any) -> List[Dict[str, Any]]:
    if isinstance(raw_actions, list):
        return [action for action in raw_actions if isinstance(action, dict)]
    if isinstance(raw_actions, str):
        try:
            parsed = json.loads(raw_actions)
            return [action for action in parsed if isinstance(action, dict)] if isinstance(parsed, list) else []
        except json.JSONDecodeError:
            return []
    return []


def _rule_matches_learning_target(
    rule: Rule,
    conditions: Dict[str, Any],
    action: str,
    target_path: Optional[str],
) -> bool:
    existing_conditions = _normalize_rule_conditions(rule.conditions)
    if existing_conditions != conditions:
        return False

    existing_actions = _normalize_rule_actions(rule.actions)
    if not existing_actions:
        return False

    primary_action = existing_actions[0]
    if primary_action.get("action") != action:
        return False

    return (primary_action.get("target_path") or None) == target_path


def learn_rule_from_confirmation(
    db: Session,
    file_obj: File,
    action: str,
    target_path: Optional[str] = None,
    tags: Optional[List[str]] = None,
) -> Optional[Rule]:
    if action not in {"archive", "organize", "delete"}:
        return None

    keyword = _extract_keyword(file_obj.name or "")
    if keyword:
        conditions: Dict[str, Any] = {"name_contains": keyword}
    elif file_obj.file_type:
        conditions = {"file_type": file_obj.file_type}
    else:
        return None

    action_payload: Dict[str, Any] = {"action": action}
    if target_path:
        action_payload["target_path"] = target_path
    if tags:
        action_payload["tags"] = tags

    repo = RuleRepo(db)
    for rule in repo.list_by_enabled(True):
        if _rule_matches_learning_target(rule, conditions, action, target_path):
            if (rule.priority or 0) < 100:
                rule.priority = (rule.priority or 0) + 1
                db.commit()
                db.refresh(rule)
            return rule

    learned_rule = Rule(
        id=str(uuid.uuid4()),
        name=f"自动学习 - {keyword or file_obj.file_type} - {action}",
        description="根据用户确认动作自动学习",
        conditions=json.dumps(conditions, ensure_ascii=False),
        actions=json.dumps([action_payload], ensure_ascii=False),
        priority=1,
        enabled="1",
    )
    return repo.create(learned_rule)
