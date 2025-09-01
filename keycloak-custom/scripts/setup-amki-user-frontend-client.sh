#!/bin/bash

# AMKI User Frontend Client Setup Script
# This script creates the amki-user-frontend client in Keycloak using the admin CLI

set -e

# Configuration
KEYCLOAK_URL="http://localhost:8180"
REALM="amki"
CLIENT_ID="amki-user-frontend"
ADMIN_USER="admin"
ADMIN_PASS="admin123"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🔧 AMKI User Frontend Client Setup${NC}"
echo "================================================="

# Check if Keycloak is running
echo -e "${YELLOW}Checking Keycloak availability...${NC}"
HEALTH_CHECK=$(curl -s -w "%{http_code}" -o /dev/null "${KEYCLOAK_URL}/health/ready" 2>/dev/null)
if [ "$HEALTH_CHECK" != "200" ]; then
    # Try legacy health endpoint
    HEALTH_CHECK=$(curl -s -w "%{http_code}" -o /dev/null "${KEYCLOAK_URL}/auth/health/ready" 2>/dev/null)
    if [ "$HEALTH_CHECK" != "200" ]; then
        # Try basic connectivity
        HEALTH_CHECK=$(curl -s -w "%{http_code}" -o /dev/null "${KEYCLOAK_URL}" 2>/dev/null)
        if [ "$HEALTH_CHECK" != "200" ] && [ "$HEALTH_CHECK" != "302" ]; then
            echo -e "${RED}❌ Keycloak is not accessible at ${KEYCLOAK_URL}${NC}"
            echo "Please check if Keycloak is running and accessible"
            exit 1
        fi
    fi
fi

echo -e "${GREEN}✅ Keycloak is running${NC}"

# Get admin access token
echo -e "${YELLOW}Getting admin access token...${NC}"
# Try new Keycloak path structure (no /auth)
TOKEN_RESPONSE=$(curl -s -X POST "${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=${ADMIN_USER}" \
  -d "password=${ADMIN_PASS}" \
  -d "grant_type=password" \
  -d "client_id=admin-cli" 2>/dev/null)

# If that fails, try legacy path structure
if [ $? -ne 0 ] || [[ "$TOKEN_RESPONSE" == *"error"* ]]; then
    TOKEN_RESPONSE=$(curl -s -X POST "${KEYCLOAK_URL}/auth/realms/master/protocol/openid-connect/token" \
      -H "Content-Type: application/x-www-form-urlencoded" \
      -d "username=${ADMIN_USER}" \
      -d "password=${ADMIN_PASS}" \
      -d "grant_type=password" \
      -d "client_id=admin-cli" 2>/dev/null)
    LEGACY_PATH="true"
fi

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Failed to get admin token${NC}"
    exit 1
fi

ACCESS_TOKEN=$(echo "$TOKEN_RESPONSE" | grep -o '"access_token":"[^"]*' | cut -d'"' -f4)

if [ -z "$ACCESS_TOKEN" ]; then
    echo -e "${RED}❌ Failed to extract access token${NC}"
    echo "Response: $TOKEN_RESPONSE"
    exit 1
fi

echo -e "${GREEN}✅ Admin token obtained${NC}"

# Check if realm exists
echo -e "${YELLOW}Checking if realm '${REALM}' exists...${NC}"
if [ "$LEGACY_PATH" = "true" ]; then
    ADMIN_BASE_URL="${KEYCLOAK_URL}/auth/admin"
else
    ADMIN_BASE_URL="${KEYCLOAK_URL}/admin"
fi

REALM_CHECK=$(curl -s -w "%{http_code}" -o /dev/null -X GET "${ADMIN_BASE_URL}/realms/${REALM}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}")

if [ "$REALM_CHECK" != "200" ]; then
    echo -e "${RED}❌ Realm '${REALM}' does not exist${NC}"
    echo "Please create the realm first or check the realm name"
    exit 1
fi

echo -e "${GREEN}✅ Realm '${REALM}' exists${NC}"

# Check if client already exists
echo -e "${YELLOW}Checking if client '${CLIENT_ID}' already exists...${NC}"
EXISTING_CLIENT=$(curl -s -X GET "${ADMIN_BASE_URL}/realms/${REALM}/clients?clientId=${CLIENT_ID}" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}")

if echo "$EXISTING_CLIENT" | grep -q "\"clientId\":\"${CLIENT_ID}\""; then
    echo -e "${YELLOW}⚠️  Client '${CLIENT_ID}' already exists${NC}"
    read -p "Do you want to delete and recreate it? (y/N): " confirm
    if [[ $confirm == [yY] || $confirm == [yY][eE][sS] ]]; then
        CLIENT_UUID=$(echo "$EXISTING_CLIENT" | grep -o '"id":"[^"]*' | cut -d'"' -f4)
        echo -e "${YELLOW}Deleting existing client...${NC}"
        curl -s -X DELETE "${ADMIN_BASE_URL}/realms/${REALM}/clients/${CLIENT_UUID}" \
          -H "Authorization: Bearer ${ACCESS_TOKEN}"
        echo -e "${GREEN}✅ Existing client deleted${NC}"
    else
        echo -e "${YELLOW}Skipping client creation${NC}"
        exit 0
    fi
fi

# Create the client
echo -e "${YELLOW}Creating client '${CLIENT_ID}'...${NC}"

CLIENT_CONFIG=$(cat <<EOF
{
  "clientId": "${CLIENT_ID}",
  "name": "AMKI User Frontend",
  "description": "Frontend application for AMKI users",
  "protocol": "openid-connect",
  "publicClient": true,
  "standardFlowEnabled": true,
  "implicitFlowEnabled": true,
  "directAccessGrantsEnabled": true,
  "serviceAccountsEnabled": false,
  "authorizationServicesEnabled": false,
  "fullScopeAllowed": true,
  "rootUrl": "http://192.168.0.202:8081/public/",
  "baseUrl": "http://192.168.0.202:8081/public/",
  "redirectUris": [
    "http://192.168.0.202:8081/public/*",
    "http://192.168.0.202:8081/public/",
    "http://localhost:8081/public/*",
    "http://localhost:8081/public/"
  ],
  "webOrigins": [
    "http://192.168.0.202:8081",
    "http://localhost:8081"
  ],
  "defaultClientScopes": [
    "web-origins",
    "profile",
    "roles",
    "email"
  ],
  "optionalClientScopes": [
    "address",
    "phone",
    "offline_access",
    "microprofile-jwt"
  ],
  "attributes": {
    "pkce.code.challenge.method": "S256",
    "post.logout.redirect.uris": "http://192.168.0.202:8081/public/+http://localhost:8081/public/",
    "oauth2.device.authorization.grant.enabled": "false",
    "oidc.ciba.grant.enabled": "false"
  }
}
EOF
)

RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/client_create_response -X POST "${ADMIN_BASE_URL}/realms/${REALM}/clients" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "$CLIENT_CONFIG")

if [ "$RESPONSE" = "201" ]; then
    echo -e "${GREEN}✅ Client '${CLIENT_ID}' created successfully!${NC}"
    echo ""
    echo -e "${GREEN}📋 Client Configuration Summary:${NC}"
    echo "================================================="
    echo "Realm: ${REALM}"
    echo "Client ID: ${CLIENT_ID}"
    echo "Client Type: OpenID Connect (Public)"
    echo "Standard Flow: Enabled"
    echo "Implicit Flow: Enabled" 
    echo "Direct Access Grants: Enabled"
    echo ""
    echo "Valid Redirect URIs:"
    echo "  - http://192.168.0.202:8081/public/*"
    echo "  - http://192.168.0.202:8081/public/"
    echo "  - http://localhost:8081/public/*"
    echo "  - http://localhost:8081/public/"
    echo ""
    echo "Web Origins:"
    echo "  - http://192.168.0.202:8081"
    echo "  - http://localhost:8081"
    echo ""
    echo "Root URL: http://192.168.0.202:8081/public/"
    echo ""
    echo -e "${GREEN}🎉 Setup completed successfully!${NC}"
    echo ""
    echo -e "${YELLOW}Next steps:${NC}"
    echo "1. Configure your frontend application to use this client"
    echo "2. Use the following endpoints:"
    if [ "$LEGACY_PATH" = "true" ]; then
        echo "   - Auth URL: ${KEYCLOAK_URL}/auth/realms/${REALM}/protocol/openid-connect/auth"
        echo "   - Token URL: ${KEYCLOAK_URL}/auth/realms/${REALM}/protocol/openid-connect/token"
        echo "   - Userinfo URL: ${KEYCLOAK_URL}/auth/realms/${REALM}/protocol/openid-connect/userinfo"
        echo "   - Logout URL: ${KEYCLOAK_URL}/auth/realms/${REALM}/protocol/openid-connect/logout"
    else
        echo "   - Auth URL: ${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/auth"
        echo "   - Token URL: ${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token"
        echo "   - Userinfo URL: ${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/userinfo"
        echo "   - Logout URL: ${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/logout"
    fi
else
    echo -e "${RED}❌ Failed to create client${NC}"
    echo "HTTP Response Code: $RESPONSE"
    echo "Response body:"
    cat /tmp/client_create_response
    exit 1
fi

# Clean up
rm -f /tmp/client_create_response

echo ""
echo -e "${GREEN}🔗 You can verify the client in Keycloak Admin Console:${NC}"
if [ "$LEGACY_PATH" = "true" ]; then
    echo "${KEYCLOAK_URL}/auth/admin/console/#/realms/${REALM}/clients"
else
    echo "${KEYCLOAK_URL}/admin/console/#/realms/${REALM}/clients"
fi