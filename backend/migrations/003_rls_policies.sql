-- Migration: 003_rls_policies.sql
-- Description: Enable Row Level Security for multi-tenant support
-- Date: 2026-05-07

-- Enable RLS on tables (for future multi-user support)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE files ENABLE ROW LEVEL SECURITY;
ALTER TABLE archives ENABLE ROW LEVEL SECURITY;
ALTER TABLE rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Create application role for API access (least privilege)
DO $$ BEGIN
    CREATE ROLE api_user WITH LOGIN PASSWORD 'app_password';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Grant permissions to api_user
GRANT CONNECT ON DATABASE gulidata TO api_user;
GRANT USAGE ON SCHEMA public TO api_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO api_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO api_user;

-- Default policy: users can only see their own data
-- Note: This assumes auth.uid() function exists (Supabase pattern)
-- For now, create permissive policies that can be refined later
CREATE POLICY "Allow all for api_user" ON projects
    FOR ALL TO api_user USING (true);

CREATE POLICY "Allow all for api_user" ON files
    FOR ALL TO api_user USING (true);

CREATE POLICY "Allow all for api_user" ON archives
    FOR ALL TO api_user USING (true);

CREATE POLICY "Allow all for api_user" ON rules
    FOR ALL TO api_user USING (true);

CREATE POLICY "Allow all for api_user" ON user_preferences
    FOR ALL TO api_user USING (true);

-- Revoke public schema access for security
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
