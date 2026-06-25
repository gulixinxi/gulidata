from sqlalchemy.orm import Session
from typing import List, Optional
from models.models import Rule


class RuleRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[Rule]:
        return self._db.get(Rule, id)

    def list_all(self) -> List[Rule]:
        return (
            self._db.query(Rule)
            .order_by(Rule.priority.desc(), Rule.created_at.desc())
            .all()
        )

    def create(self, rule: Rule) -> Rule:
        self._db.add(rule)
        self._db.commit()
        self._db.refresh(rule)
        return rule

    def update(self, rule_id: str, **kwargs) -> Optional[Rule]:
        rule = self.get(rule_id)
        if not rule:
            return None
        for key, value in kwargs.items():
            if value is not None and hasattr(rule, key):
                setattr(rule, key, value)
        self._db.commit()
        self._db.refresh(rule)
        return rule

    def delete(self, rule_id: str) -> bool:
        rule = self.get(rule_id)
        if not rule:
            return False
        self._db.delete(rule)
        self._db.commit()
        return True

    def list_by_enabled(self, enabled: bool) -> List[Rule]:
        enabled_val = "1" if enabled else "0"
        return (
            self._db.query(Rule)
            .filter(Rule.enabled == enabled_val)
            .order_by(Rule.priority.desc(), Rule.created_at.desc())
            .all()
        )
