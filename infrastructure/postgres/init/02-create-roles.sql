-- 02-create-roles.sql
-- Create roles and users for microservices

-- Keycloak dedicated user
CREATE USER keycloak_user WITH PASSWORD 'keycloak_secure_password_2025';
GRANT ALL PRIVILEGES ON DATABASE keycloak TO keycloak_user;

-- Microservice roles (following principle of least privilege)
CREATE ROLE amki_user_service_role;    -- User + Customer services
CREATE ROLE amki_admin_service_role;   -- System admin service
CREATE ROLE amki_llm_service_role;     -- LLM service

-- Microservice users
CREATE USER amki_user_service WITH PASSWORD 'user_service_secure_password_2025';
CREATE USER amki_admin_service WITH PASSWORD 'admin_service_secure_password_2025';
CREATE USER amki_llm_service WITH PASSWORD 'llm_service_secure_password_2025';

-- Assign roles to users
GRANT amki_user_service_role TO amki_user_service;
GRANT amki_admin_service_role TO amki_admin_service;
GRANT amki_llm_service_role TO amki_llm_service;