#!/bin/bash

echo "=== Testing AMKI-BFF Enhanced Logging ==="

echo ""
echo "1. Testing health endpoint..."
curl -s http://localhost:8082/health | jq

echo ""
echo "2. Testing login endpoint with detailed headers..."
curl -s -X POST \
  -H "Content-Type: application/json" \
  -H "User-Agent: TestClient/1.0 (Development)" \
  -H "Origin: http://localhost:5173" \
  -H "Referer: http://localhost:5173/login" \
  -d '{"flow": "test", "client": "dev-test"}' \
  http://localhost:8082/api/session/login | jq

echo ""
echo "3. Testing status endpoint (should fail without session)..."
curl -s -X GET \
  -H "User-Agent: StatusChecker/1.0" \
  http://localhost:8082/api/session/status | jq

echo ""
echo "4. Testing non-auth endpoint (should fail without session)..."
curl -s -X GET \
  -H "User-Agent: ProfileRequester/1.0" \
  -H "Authorization: Bearer fake-token" \
  http://localhost:8082/api/profile | jq

echo ""
echo "5. Testing admin endpoint (should fail without admin session)..."
curl -s -X GET \
  -H "User-Agent: AdminChecker/1.0" \
  http://localhost:8082/admin/api/users | jq

echo ""
echo "=== Log Analysis ==="
echo "Recent log entries (last 20 lines):"
tail -20 logs/bff.log

echo ""
echo "Log file size:"
ls -lh logs/bff.log