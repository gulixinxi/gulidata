-- Migration: 002_seed_data.sql
-- Description: Insert seed data for development
-- Date: 2026-05-07

-- Insert default user preferences
INSERT INTO user_preferences (id, watch_directories, default_archive_path, auto_confirm_threshold, theme, view_mode)
VALUES (
    uuid_generate_v4(),
    '[]'::jsonb,
    '/archive',
    0.95,
    'auto',
    'list'
) ON CONFLICT DO NOTHING;

-- Insert sample tags
INSERT INTO tags (id, name, color, type, file_count) VALUES
    (uuid_generate_v4(), '合同', '#EF4444', 'system', 0),
    (uuid_generate_v4(), '发票', '#F59E0B', 'system', 0),
    (uuid_generate_v4(), '报告', '#10B981', 'system', 0),
    (uuid_generate_v4(), '设计', '#8B5CF6', 'system', 0),
    (uuid_generate_v4(), '视频', '#EC4899', 'system', 0),
    (uuid_generate_v4(), '图片', '#06B6D4', 'system', 0),
    (uuid_generate_v4(), '文档', '#3B82F6', 'system', 0),
    (uuid_generate_v4(), '压缩包', '#6B7280', 'system', 0)
ON CONFLICT (name) DO NOTHING;

-- Insert sample rules
INSERT INTO rules (id, name, condition, action, enabled, match_count) VALUES
    (
        uuid_generate_v4(),
        '自动归档合同',
        '{"type": "ai_type", "operator": "equals", "value": "contract"}'::jsonb,
        '{"type": "move", "target": "/archive/contracts"}'::jsonb,
        true,
        0
    ),
    (
        uuid_generate_v4(),
        '高重复文件标记',
        '{"type": "duplicate_similarity", "operator": "gte", "value": 0.9}'::jsonb,
        '{"type": "tag", "tag": "duplicate"}'::jsonb,
        true,
        0
    ),
    (
        uuid_generate_v4(),
        '大文件警告',
        '{"type": "size", "operator": "gt", "value": 104857600}'::jsonb,
        '{"type": "notify", "message": "文件超过100MB"}'::jsonb,
        true,
        0
    )
ON CONFLICT DO NOTHING;
