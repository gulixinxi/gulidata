from sqlalchemy.orm import Session
from typing import List, Optional
from models.models import Tag


class TagRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[Tag]:
        return self._db.get(Tag, id)

    def list_all(self) -> List[Tag]:
        return self._db.query(Tag).all()

    def get_by_name(self, name: str) -> Optional[Tag]:
        return self._db.query(Tag).filter(Tag.name == name).first()

    def create(self, tag: Tag) -> Tag:
        self._db.add(tag)
        self._db.commit()
        self._db.refresh(tag)
        return tag

    def delete(self, tag_id: str) -> bool:
        tag = self.get(tag_id)
        if not tag:
            return False
        self._db.delete(tag)
        self._db.commit()
        return True
