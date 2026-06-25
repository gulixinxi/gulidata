"""
归档库 Pydantic Schemas (V1-ARCHIVE-001)
"""

from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime


class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None
    client_id: Optional[str] = None
    color: Optional[str] = None


class ProjectCreate(ProjectBase):
    pass


class ProjectResponse(ProjectBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: datetime


class ClientBase(BaseModel):
    name: str
    description: Optional[str] = None


class ClientCreate(ClientBase):
    pass


class ClientResponse(ClientBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: datetime


class TagBase(BaseModel):
    name: str
    color: Optional[str] = None


class TagCreate(TagBase):
    pass


class TagResponse(TagBase):
    model_config = ConfigDict(from_attributes=True)

    id: str


class ArchiveBase(BaseModel):
    file_id: str
    original_path: str
    archived_path: str
    operation: str
    project_id: Optional[str] = None
    client_id: Optional[str] = None


class ArchiveCreate(ArchiveBase):
    pass


class ArchiveResponse(ArchiveBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: datetime


class RuleBase(BaseModel):
    name: str
    description: Optional[str] = None
    conditions: str  # JSON string
    actions: str  # JSON string
    priority: int = 0
    enabled: bool = True


class RuleCreate(RuleBase):
    pass


class RuleResponse(RuleBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_at: datetime
    updated_at: datetime
