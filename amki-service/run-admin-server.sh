#!/bin/bash

# AMKI Admin Service Runner
echo "Starting AMKI Admin Service..."

export DATABASE_URL="host=localhost port=5433 user=amki_admin_service dbname=amki_main password=amki_admin_service_2025 sslmode=disable TimeZone=Asia/Seoul"
export KEYCLOAK_AMKI_JWKS_URL="http://192.168.0.202:8180/realms/amki/protocol/openid-connect/certs"
export LOG_LEVEL=info

echo "Environment:"
echo "  - Port: 8084 (Admin Service)"
echo "  - Database: PostgreSQL (port 5433)"
echo "  - Keycloak JWKS: $KEYCLOAK_AMKI_JWKS_URL"

go run cmd/admin/main.go