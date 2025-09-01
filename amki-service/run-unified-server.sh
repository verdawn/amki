#!/bin/bash

# AMKI Unified Service Runner
echo "Starting AMKI Unified Service (User + Admin)..."

export DATABASE_URL="host=localhost port=5433 user=amki_user_service dbname=amki_main password=amki_user_service_2025 sslmode=disable TimeZone=Asia/Seoul"
export KEYCLOAK_AMKI_JWKS_URL="http://192.168.0.202:8180/realms/amki/protocol/openid-connect/certs"
export LOG_LEVEL=info

echo "Environment:"
echo "  - User Service: Port 8081"
echo "  - Admin Service: Port 8082"
echo "  - Database: PostgreSQL (port 5433)"
echo "  - Keycloak JWKS: $KEYCLOAK_AMKI_JWKS_URL"
echo ""

go run cmd/unified/main.go