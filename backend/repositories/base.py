from sqlalchemy.orm import Session
from typing import Generic, TypeVar, Type, List, Optional
from models.models import Base

ModelType = TypeVar("ModelType", bound=Base)


class BaseRepo(Generic[ModelType]):
    def __init__(self, db: Session, model: Type[ModelType]):
        self._db = db
        self._model = model

    def get(self, id: str) -> Optional[ModelType]:
        return self._db.get(self._model, id)

    def list_all(self, skip: int = 0, limit: int = 100) -> List[ModelType]:
        return self._db.query(self._model).offset(skip).limit(limit).all()

    def create(self, obj: ModelType) -> ModelType:
        self._db.add(obj)
        self._db.commit()
        self._db.refresh(obj)
        return obj

    def update(self, obj: ModelType) -> ModelType:
        self._db.commit()
        self._db.refresh(obj)
        return obj

    def delete(self, id: str) -> bool:
        obj = self.get(id)
        if not obj:
            return False
        self._db.delete(obj)
        self._db.commit()
        return True

    def count(self) -> int:
        return self._db.query(self._model).count()