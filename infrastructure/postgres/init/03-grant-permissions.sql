-- 03-grant-permissions.sql
-- Grant permissions and set up RLS (Row Level Security) for multi-tenant isolation

-- Connect to amki_main database for main application permissions
\c amki_main;

-- Create schema for application tables if not exists
CREATE SCHEMA IF NOT EXISTS public;

-- Create application tables (migrated from SQLite)
-- Note: These will be created by migration scripts, but we set up RLS structure

-- User service permissions: study and progress related tables
GRANT CONNECT ON DATABASE amki_main TO amki_user_service_role;
-- Specific table permissions will be granted after migration

-- Admin service permissions: content and system management
GRANT CONNECT ON DATABASE amki_main TO amki_admin_service_role;
-- Specific table permissions will be granted after migration

-- LLM service permissions: word generation and analysis
GRANT CONNECT ON DATABASE amki_main TO amki_llm_service_role;
-- Specific table permissions will be granted after migration

-- Enable RLS by default for all future tables
ALTER DATABASE amki_main SET row_security = on;

-- Create function to get current organization ID from session
CREATE OR REPLACE FUNCTION current_org_id() RETURNS text AS $$
BEGIN
  RETURN current_setting('app.org_id', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to check if user has admin role
CREATE OR REPLACE FUNCTION is_admin() RETURNS boolean AS $$
BEGIN
  RETURN current_setting('app.user_role', true) = 'admin';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;