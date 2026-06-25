from sqlalchemy.orm import Session
from typing import List, Optional
from models.models import Client


class ClientRepo:
    def __init__(self, db: Session):
        self._db = db

    def get(self, id: str) -> Optional[Client]:
        return self._db.get(Client, id)

    def list_all(self) -> List[Client]:
        return self._db.query(Client).all()

    def create(self, client: Client) -> Client:
        self._db.add(client)
        self._db.commit()
        self._db.refresh(client)
        return client

    def delete(self, id: str) -> bool:
        client = self.get(id)
        if not client:
            return False
        self._db.delete(client)
        self._db.commit()
        return True

    def update(self, id: str, **kwargs) -> Optional[Client]:
        client = self.get(id)
        if not client:
            return None
        for key, value in kwargs.items():
            if value is not None and hasattr(client, key):
                setattr(client, key, value)
        self._db.commit()
        self._db.refresh(client)
        return client