#!/bin/bash

echo "=== AMKI API 엔드포인트 확인 ==="
echo

echo "🔵 User Service (8081) 엔드포인트:"
curl -s http://localhost:8081/openapi.json | jq -r '.paths | keys[]' | sort
echo

echo "🔴 Admin Service (8082) 엔드포인트:" 
curl -s http://localhost:8082/openapi.json | jq -r '.paths | keys[]' | sort
echo

echo "📝 최근 추가된 DELETE /api/words/{id} 확인:"
curl -s http://localhost:8081/openapi.json | jq -r '.paths["/api/words/{id}"].delete.summary // "NOT FOUND"'
echo

echo "📊 전체 엔드포인트 개수:"
USER_COUNT=$(curl -s http://localhost:8081/openapi.json | jq '.paths | keys | length')
ADMIN_COUNT=$(curl -s http://localhost:8082/openapi.json | jq '.paths | keys | length')
echo "User Service: $USER_COUNT 개"
echo "Admin Service: $ADMIN_COUNT 개"