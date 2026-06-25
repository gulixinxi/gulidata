"""add asset hub tables

Revision ID: 9f3f0f8a4f2b
Revises: 3ca2a002892c
Create Date: 2026-05-28 23:00:00.000000
"""

from typing import Sequence, Union

from alembic import op


revision: str = "9f3f0f8a4f2b"
down_revision: Union[str, None] = "3ca2a002892c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS source_assets (
            id VARCHAR(36) PRIMARY KEY,
            workspace_id VARCHAR(100) NOT NULL DEFAULT 'default',
            file_id VARCHAR(36) UNIQUE,
            type VARCHAR(50) NOT NULL,
            title VARCHAR(255) NOT NULL,
            description TEXT,
            mime_type VARCHAR(100),
            extension VARCHAR(50),
            size INTEGER DEFAULT 0,
            hash VARCHAR(64),
            fingerprint VARCHAR(255),
            origin VARCHAR(50) NOT NULL DEFAULT 'import',
            storage_path VARCHAR(1024),
            source_url VARCHAR(1024),
            preview_url VARCHAR(1024),
            thumbnail_url VARCHAR(1024),
            metadata_json TEXT NOT NULL DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (file_id) REFERENCES files(id)
        )
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS knowledge_items (
            id VARCHAR(36) PRIMARY KEY,
            asset_id VARCHAR(36) NOT NULL,
            file_id VARCHAR(36),
            type VARCHAR(50) NOT NULL,
            content TEXT NOT NULL,
            vector_id VARCHAR(255),
            confidence INTEGER,
            metadata_json TEXT NOT NULL DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (asset_id) REFERENCES source_assets(id),
            FOREIGN KEY (file_id) REFERENCES files(id)
        )
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS asset_relations (
            id VARCHAR(36) PRIMARY KEY,
            source_asset_id VARCHAR(36) NOT NULL,
            target_asset_id VARCHAR(36),
            relation_type VARCHAR(50) NOT NULL,
            metadata_json TEXT NOT NULL DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (source_asset_id) REFERENCES source_assets(id),
            FOREIGN KEY (target_asset_id) REFERENCES source_assets(id)
        )
        """
    )

    op.execute(
        """
        INSERT INTO source_assets (
            id, workspace_id, file_id, type, title, description, mime_type, extension,
            size, hash, fingerprint, origin, storage_path, metadata_json, created_at, updated_at
        )
        SELECT
            files.id,
            'default',
            files.id,
            CASE
                WHEN lower(COALESCE(files.file_type, '')) IN ('png','jpg','jpeg','webp','gif','bmp','svg','image') THEN 'image'
                WHEN lower(COALESCE(files.file_type, '')) IN ('mp4','mov','avi','mkv','wmv','video') THEN 'video'
                WHEN lower(COALESCE(files.file_type, '')) IN ('mp3','wav','aac','ogg','flac','audio') THEN 'audio'
                ELSE 'document'
            END,
            files.name,
            files.summary,
            files.mime_type,
            lower(COALESCE(files.file_type, '')),
            COALESCE(files.size, 0),
            files.hash,
            COALESCE(files.hash, files.path),
            CASE
                WHEN lower(COALESCE(files.file_type, '')) IN ('png','jpg','jpeg','webp','gif','bmp','svg','pdf') THEN 'ocr'
                ELSE 'import'
            END,
            files.path,
            '{}',
            files.created_at,
            files.updated_at
        FROM files
        WHERE NOT EXISTS (
            SELECT 1 FROM source_assets WHERE source_assets.file_id = files.id
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS asset_relations")
    op.execute("DROP TABLE IF EXISTS knowledge_items")
    op.execute("DROP TABLE IF EXISTS source_assets")
