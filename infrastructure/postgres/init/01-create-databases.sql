-- 01-create-databases.sql
-- Create databases for AMKI microservices architecture

-- Keycloak dedicated database
CREATE DATABASE keycloak;

-- Main AMKI application database
CREATE DATABASE amki_main;

-- Analytics database (read-only replica in production)
CREATE DATABASE amki_analytics;