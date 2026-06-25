"""
归档库数据模型 (V1-ARCHIVE-001)

定义 Projects, Clients, Tags, Archives 等模型。
"""

from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, ForeignKey, Text, Enum as SQLEnum
from sqlalchemy.orm import relationship, declarative_base
import enum


Base = declarative_base()

__all__ = [
    "Base",
    "File",
    "Project",
    "Client",
    "Tag",
    "Archive",
    "Suggestion",
    "Rule",
    "FileTag",
    "FileStatus",
    "ArchiveOperation",
    "OperationLog",
    "RecentAccess",
    "Favorite",
    "SourceAsset",
    "KnowledgeItem",
    "AssetRelation",
]


class FileStatus(str, enum.Enum):
    """文件状态"""
    PENDING = "pending"        # 待处理
    ORGANIZED = "organized"    # 已整理
    ARCHIVED = "archived"      # 已归档
    DELETED = "deleted"       # 已删除


class ArchiveOperation(str, enum.Enum):
    """归档操作类型"""
    MOVE = "move"             # 移动
    COPY = "copy"             # 复制
    REFERENCE = "reference"   # 引用


class File(Base):
    """文件模型"""
    __tablename__ = "files"

    id = Column(String(36), primary_key=True)
    name = Column(String(255), nullable=False)
    path = Column(String(1024), nullable=False)
    size = Column(Integer, default=0)
    file_type = Column(String(50))
    mime_type = Column(String(100))
    hash = Column(String(64))  # SHA256

    status = Column(SQLEnum(FileStatus), default=FileStatus.PENDING)

    # AI 分析结果
    topic = Column(String(255))
    summary = Column(Text)
    risk_level = Column(String(20))
    risk_reason = Column(Text)

    # 关联
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=True)
    client_id = Column(String(36), ForeignKey("clients.id"), nullable=True)

    # 时间戳
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    archived_at = Column(DateTime, nullable=True)

    # 关系
    project = relationship("Project", back_populates="files")
    client = relationship("Client", back_populates="files")
    tags = relationship("Tag", secondary="file_tags", back_populates="files")
    suggestions = relationship("Suggestion", back_populates="file")


class Project(Base):
    """项目模型"""
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True)
    name = Column(String(255), nullable=False)
    description = Column(Text)
    client_id = Column(String(36), ForeignKey("clients.id"), nullable=True)
    color = Column(String(7))  # HEX color

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    client = relationship("Client", back_populates="projects")
    files = relationship("File", back_populates="project")


class Client(Base):
    """客户模型"""
    __tablename__ = "clients"

    id = Column(String(36), primary_key=True)
    name = Column(String(255), nullable=False)
    description = Column(Text)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    projects = relationship("Project", back_populates="client")
    files = relationship("File", back_populates="client")


class Tag(Base):
    """标签模型"""
    __tablename__ = "tags"

    id = Column(String(36), primary_key=True)
    name = Column(String(100), nullable=False, unique=True)
    color = Column(String(7))  # HEX color

    created_at = Column(DateTime, default=datetime.utcnow)

    # 关系
    files = relationship("File", secondary="file_tags", back_populates="tags")


class Archive(Base):
    """归档记录模型"""
    __tablename__ = "archives"

    id = Column(String(36), primary_key=True)
    file_id = Column(String(36), ForeignKey("files.id"), nullable=False)
    original_path = Column(String(1024), nullable=False)
    archived_path = Column(String(1024), nullable=False)

    operation = Column(SQLEnum(ArchiveOperation), default=ArchiveOperation.MOVE)

    project_id = Column(String(36), ForeignKey("projects.id"), nullable=True)
    client_id = Column(String(36), ForeignKey("clients.id"), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    # 关系
    file = relationship("File")
    project = relationship("Project")
    client = relationship("Client")


class OperationLog(Base):
    """用户确认动作审计日志"""
    __tablename__ = "operation_logs"

    id = Column(String(36), primary_key=True)
    action = Column(String(50), nullable=False)
    status = Column(String(20), nullable=False)

    file_id = Column(String(36), ForeignKey("files.id"), nullable=True)
    archive_id = Column(String(36), ForeignKey("archives.id"), nullable=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=True)
    client_id = Column(String(36), ForeignKey("clients.id"), nullable=True)

    source_path = Column(String(1024))
    target_path = Column(String(1024))
    error_message = Column(Text)
    rollback_data = Column(Text)

    created_at = Column(DateTime, default=datetime.utcnow)

    file = relationship("File")
    archive = relationship("Archive")


class Suggestion(Base):
    """AI 整理建议模型"""
    __tablename__ = "suggestions"

    id = Column(String(36), primary_key=True)
    file_id = Column(String(36), ForeignKey("files.id"), nullable=False)

    action = Column(String(50), nullable=False)  # "move", "delete", "archive", "merge"
    target_path = Column(String(1024))
    confidence = Column(Integer)  # 0-100

    reason = Column(Text)  # 建议理由
    status = Column(String(20), default="pending")  # "pending", "accepted", "rejected"

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关系
    file = relationship("File", back_populates="suggestions")


class Rule(Base):
    """永久规则模型"""
    __tablename__ = "rules"

    id = Column(String(36), primary_key=True)
    name = Column(String(255), nullable=False)
    description = Column(Text)

    # 规则条件 (JSON)
    conditions = Column(Text)  # JSON: {"file_type": "pdf", "name_contains": "合同"}

    # 规则动作 (JSON)
    actions = Column(Text)  # JSON: {"move_to": "/archive/contracts", "add_tags": ["合同"]}

    priority = Column(Integer, default=0)
    enabled = Column(String(1), default="1")

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class FileTag(Base):
    """文件-标签关联表"""
    __tablename__ = "file_tags"

    file_id = Column(String(36), ForeignKey("files.id"), primary_key=True)
    tag_id = Column(String(36), ForeignKey("tags.id"), primary_key=True)

    created_at = Column(DateTime, default=datetime.utcnow)


class RecentAccess(Base):
    """最近访问文件夹模型"""
    __tablename__ = "recent_accesses"

    id = Column(String(36), primary_key=True)
    category = Column(String(50), nullable=False)  # "downloads", "wechat", "contracts", "favorites"
    label = Column(String(100), nullable=False)
    folder_path = Column(String(1024), nullable=False)
    last_accessed = Column(DateTime, default=datetime.utcnow)
    file_count = Column(Integer, default=0)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Favorite(Base):
    """收藏夹模型"""
    __tablename__ = "favorites"

    id = Column(String(36), primary_key=True)
    category = Column(String(50), nullable=False, unique=True)  # "invoices", "clients"
    label = Column(String(100), nullable=False)
    folder_path = Column(String(1024), nullable=False)
    last_accessed = Column(DateTime, default=datetime.utcnow)
    file_count = Column(Integer, default=0)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class SourceAsset(Base):
    """独立资料资产对象"""
    __tablename__ = "source_assets"

    id = Column(String(36), primary_key=True)
    workspace_id = Column(String(100), nullable=False, default="default")
    file_id = Column(String(36), ForeignKey("files.id"), nullable=True, unique=True)
    type = Column(String(50), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text)
    mime_type = Column(String(100))
    extension = Column(String(50))
    size = Column(Integer, default=0)
    hash = Column(String(64))
    fingerprint = Column(String(255))
    origin = Column(String(50), nullable=False, default="import")
    storage_path = Column(String(1024))
    source_url = Column(String(1024))
    preview_url = Column(String(1024))
    thumbnail_url = Column(String(1024))
    metadata_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    file = relationship("File")
    knowledge_items = relationship("KnowledgeItem", back_populates="asset")
    outgoing_relations = relationship(
        "AssetRelation",
        foreign_keys="AssetRelation.source_asset_id",
        back_populates="source_asset",
    )
    incoming_relations = relationship(
        "AssetRelation",
        foreign_keys="AssetRelation.target_asset_id",
        back_populates="target_asset",
    )


class KnowledgeItem(Base):
    """独立知识对象"""
    __tablename__ = "knowledge_items"

    id = Column(String(36), primary_key=True)
    asset_id = Column(String(36), ForeignKey("source_assets.id"), nullable=False)
    file_id = Column(String(36), ForeignKey("files.id"), nullable=True)
    type = Column(String(50), nullable=False)
    content = Column(Text, nullable=False)
    vector_id = Column(String(255))
    confidence = Column(Integer)
    metadata_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime, default=datetime.utcnow)

    asset = relationship("SourceAsset", back_populates="knowledge_items")
    file = relationship("File")


class AssetRelation(Base):
    """资料资产关系图"""
    __tablename__ = "asset_relations"

    id = Column(String(36), primary_key=True)
    source_asset_id = Column(String(36), ForeignKey("source_assets.id"), nullable=False)
    target_asset_id = Column(String(36), ForeignKey("source_assets.id"), nullable=True)
    relation_type = Column(String(50), nullable=False)
    metadata_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime, default=datetime.utcnow)

    source_asset = relationship(
        "SourceAsset",
        foreign_keys=[source_asset_id],
        back_populates="outgoing_relations",
    )
    target_asset = relationship(
        "SourceAsset",
        foreign_keys=[target_asset_id],
        back_populates="incoming_relations",
    )
