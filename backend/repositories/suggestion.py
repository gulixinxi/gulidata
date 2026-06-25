from sqlalchemy.orm import Session
from typing import List, Optional
from models.models import Suggestion


class SuggestionRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[Suggestion]:
        return self._db.get(Suggestion, id)

    def list_all(self, skip: int = 0, limit: int = 100) -> List[Suggestion]:
        return self._db.query(Suggestion).offset(skip).limit(limit).all()

    def list_by_file(self, file_id: str) -> List[Suggestion]:
        return self._db.query(Suggestion).filter(Suggestion.file_id == file_id).all()