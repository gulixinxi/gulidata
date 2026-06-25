"""init all tables

Revision ID: 3ca2a002892c
Revises:
Create Date: 2026-05-23 21:05:33.473114

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from datetime import datetime


# revision identifiers, used by Alembic.
revision: str = '3ca2a002892c'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create clients table first (projects references it)
    op.execute("""
        CREATE TABLE clients (
            id VARCHAR(36) PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            description TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Create projects table
    op.execute("""
        CREATE TABLE projects (
            id VARCHAR(36) PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            description TEXT,
            client_id VARCHAR(36),
            color VARCHAR(7),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (client_id) REFERENCES clients(id)
        )
    """)

    # Create tags table
    op.execute("""
        CREATE TABLE tags (
            id VARCHAR(36) PRIMARY KEY,
            name VARCHAR(100) NOT NULL UNIQUE,
            color VARCHAR(7),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Create files table
    op.execute("""
        CREATE TABLE files (
            id VARCHAR(36) PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            path VARCHAR(1024) NOT NULL,
            size INTEGER DEFAULT 0,
            file_type VARCHAR(50),
            mime_type VARCHAR(100),
            hash VARCHAR(64),
            status VARCHAR(20) DEFAULT 'PENDING',
            topic VARCHAR(255),
            summary TEXT,
            risk_level VARCHAR(20),
            risk_reason TEXT,
            project_id VARCHAR(36),
            client_id VARCHAR(36),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            archived_at TIMESTAMP,
            FOREIGN KEY (project_id) REFERENCES projects(id),
            FOREIGN KEY (client_id) REFERENCES clients(id)
        )
    """)

    # Create file_tags junction table
    op.execute("""
        CREATE TABLE file_tags (
            file_id VARCHAR(36) NOT NULL,
            tag_id VARCHAR(36) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (file_id, tag_id),
            FOREIGN KEY (file_id) REFERENCES files(id),
            FOREIGN KEY (tag_id) REFERENCES tags(id)
        )
    """)

    # Create archives table
    op.execute("""
        CREATE TABLE archives (
            id VARCHAR(36) PRIMARY KEY,
            file_id VARCHAR(36) NOT NULL,
            original_path VARCHAR(1024) NOT NULL,
            archived_path VARCHAR(1024) NOT NULL,
            operation VARCHAR(20) DEFAULT 'MOVE',
            project_id VARCHAR(36),
            client_id VARCHAR(36),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (file_id) REFERENCES files(id),
            FOREIGN KEY (project_id) REFERENCES projects(id),
            FOREIGN KEY (client_id) REFERENCES clients(id)
        )
    """)

    # Create suggestions table
    op.execute("""
        CREATE TABLE suggestions (
            id VARCHAR(36) PRIMARY KEY,
            file_id VARCHAR(36) NOT NULL,
            action VARCHAR(50) NOT NULL,
            target_path VARCHAR(1024),
            confidence INTEGER,
            reason TEXT,
            status VARCHAR(20) DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (file_id) REFERENCES files(id)
        )
    """)

    # Create operation logs table
    op.execute("""
        CREATE TABLE operation_logs (
            id VARCHAR(36) PRIMARY KEY,
            action VARCHAR(50) NOT NULL,
            status VARCHAR(20) NOT NULL,
            file_id VARCHAR(36),
            archive_id VARCHAR(36),
            project_id VARCHAR(36),
            client_id VARCHAR(36),
            source_path VARCHAR(1024),
            target_path VARCHAR(1024),
            error_message TEXT,
            rollback_data TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (file_id) REFERENCES files(id),
            FOREIGN KEY (archive_id) REFERENCES archives(id),
            FOREIGN KEY (project_id) REFERENCES projects(id),
            FOREIGN KEY (client_id) REFERENCES clients(id)
        )
    """)

    # Create rules table
    op.execute("""
        CREATE TABLE rules (
            id VARCHAR(36) PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            description TEXT,
            conditions TEXT,
            actions TEXT,
            priority INTEGER DEFAULT 0,
            enabled VARCHAR(1) DEFAULT '1',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Seed projects
    op.execute("""
        INSERT INTO projects (id, name, description, client_id, color, created_at, updated_at)
        VALUES ('p1', '年度总结', NULL, NULL, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('p2', '客户A项目', NULL, NULL, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('p3', '技术选型', NULL, NULL, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    """)

    # Seed clients
    op.execute("""
        INSERT INTO clients (id, name, description, created_at, updated_at)
        VALUES ('c1', '谷粒科技', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('c2', '客户A', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    """)

    # Seed files
    op.execute("""
        INSERT INTO files (id, name, path, size, file_type, status, hash, created_at, updated_at)
        VALUES ('f1', '项目方案.docx', 'uploads/demo/项目方案.docx', 2048576, 'document', 'PENDING', 'hash-f1', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('f2', '数据报表.xlsx', 'uploads/demo/数据报表.xlsx', 1048576, 'spreadsheet', 'PENDING', 'hash-f2', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('f3', '会议纪要.pdf', 'uploads/demo/会议纪要.pdf', 512000, 'pdf', 'ORGANIZED', 'hash-f3', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('f4', '产品图片.jpg', 'uploads/demo/产品图片.jpg', 3145728, 'image', 'PENDING', 'hash-f4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('f5', '合同模板.docx', 'uploads/demo/合同模板.docx', 256000, 'document', 'ARCHIVED', 'hash-f5', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('f6', '财务数据.xlsx', 'uploads/demo/财务数据.xlsx', 5242880, 'spreadsheet', 'PENDING', 'hash-f6', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('f7', '培训视频.mp4', 'uploads/demo/培训视频.mp4', 104857600, 'video', 'PENDING', 'hash-f7', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
               ('f8', '备份文件.zip', 'uploads/demo/备份文件.zip', 15728640, 'archive', 'PENDING', 'dup-archive', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    """)


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS rules CASCADE")
    op.execute("DROP TABLE IF EXISTS suggestions CASCADE")
    op.execute("DROP TABLE IF EXISTS operation_logs CASCADE")
    op.execute("DROP TABLE IF EXISTS archives CASCADE")
    op.execute("DROP TABLE IF EXISTS file_tags CASCADE")
    op.execute("DROP TABLE IF EXISTS files CASCADE")
    op.execute("DROP TABLE IF EXISTS tags CASCADE")
    op.execute("DROP TABLE IF EXISTS projects CASCADE")
    op.execute("DROP TABLE IF EXISTS clients CASCADE")
