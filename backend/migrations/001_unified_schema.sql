-- Migration: 001_unified_schema.sql
-- Description: Create unified database schema for 谷粒全系 (PostgreSQL + pgvector)
-- Date: 2026-05-10

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

DO $$ BEGIN
    CREATE TYPE tenant_status AS ENUM (quote_ident("initialized"), quote_ident("active"), quote_ident("paused"), quote_ident("trial_ended"));
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE file_status AS ENUM (quote_ident("pending"), quote_ident("processing"), quote_ident("confirmed"), quote_ident("archived"));
EXCEPTION WHEN duplicate_object THEN null;
END $$;
