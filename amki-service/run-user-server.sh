#!/bin/bash

# AMKI User Service Runner
echo "Starting AMKI User Service..."

export DATABASE_URL="host=localhost port=5433 user=amki_user_service dbname=amki_main password=amki_user_service_2025 sslmode=disable TimeZone=Asia/Seoul"
export KEYCLOAK_AMKI_JWKS_URL="http://192.168.0.202:8180/realms/amki/protocol/openid-connect/certs"
export LOG_LEVEL=info

echo "Environment:"
echo "  - Port: 8083 (User Service)"
echo "  - Database: PostgreSQL (port 5433)"
echo "  - Keycloak JWKS: $KEYCLOAK_AMKI_JWKS_URL"

go run cmd/server/main.go