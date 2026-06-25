from sqlalchemy.orm import Session
from typing import List, Optional
from models.models import Project


class ProjectRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[Project]:
        return self._db.get(Project, id)

    def list_all(self) -> List[Project]:
        return self._db.query(Project).all()

    def create(self, project: Project) -> Project:
        self._db.add(project)
        self._db.commit()
        self._db.refresh(project)
        return project

    def delete(self, id: str) -> bool:
        project = self.get(id)
        if not project:
            return False
        self._db.delete(project)
        self._db.commit()
        return True

    def update(self, id: str, **kwargs) -> Optional[Project]:
        project = self.get(id)
        if not project:
            return None
        for key, value in kwargs.items():
            if value is not None and hasattr(project, key):
                setattr(project, key, value)
        self._db.commit()
        self._db.refresh(project)
        return project