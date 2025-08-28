#!/usr/bin/env python3
"""
Keycloak Setup Script - Creates AMKI and AMKI-Internal realms programmatically
"""

import requests
import json
import time
import sys

# Keycloak configuration
KEYCLOAK_URL = "http://localhost:8180"
ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "admin123"

def get_admin_token():
    """Get admin access token from master realm"""
    token_url = f"{KEYCLOAK_URL}/realms/master/protocol/openid_connect/token"
    
    data = {
        'grant_type': 'password',
        'client_id': 'admin-cli',
        'username': ADMIN_USERNAME,
        'password': ADMIN_PASSWORD
    }
    
    headers = {
        'Content-Type': 'application/x-www-form-urlencoded'
    }
    
    try:
        response = requests.post(token_url, data=data, headers=headers, timeout=10)
        
        if response.status_code == 200:
            return response.json().get('access_token')
        else:
            print(f"❌ Failed to get admin token: {response.status_code}")
            print(f"Response: {response.text}")
            return None
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return None

def create_realm(token, realm_config):
    """Create a new realm"""
    realms_url = f"{KEYCLOAK_URL}/admin/realms"
    
    headers = {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/json'
    }
    
    try:
        response = requests.post(realms_url, json=realm_config, headers=headers, timeout=10)
        
        if response.status_code == 201:
            print(f"✅ Realm '{realm_config['realm']}' created successfully")
            return True
        elif response.status_code == 409:
            print(f"ℹ️  Realm '{realm_config['realm']}' already exists")
            return True
        else:
            print(f"❌ Failed to create realm '{realm_config['realm']}': {response.status_code}")
            print(f"Response: {response.text}")
            return False
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return False

def create_client(token, realm_name, client_config):
    """Create a client in the specified realm"""
    clients_url = f"{KEYCLOAK_URL}/admin/realms/{realm_name}/clients"
    
    headers = {
        'Authorization': f'Bearer {token}',
        'Content-Type': 'application/json'
    }
    
    try:
        response = requests.post(clients_url, json=client_config, headers=headers, timeout=10)
        
        if response.status_code == 201:
            print(f"✅ Client '{client_config['clientId']}' created in realm '{realm_name}'")
            return True
        elif response.status_code == 409:
            print(f"ℹ️  Client '{client_config['clientId']}' already exists in realm '{realm_name}'")
            return True
        else:
            print(f"❌ Failed to create client '{client_config['clientId']}': {response.status_code}")
            print(f"Response: {response.text}")
            return False
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {e}")
        return False

def main():
    print("🚀 Starting Keycloak setup...")
    
    # Wait for Keycloak to be ready
    print("⏳ Waiting for Keycloak to be ready...")
    time.sleep(5)
    
    # Get admin token
    print("🔑 Getting admin token...")
    token = get_admin_token()
    
    if not token:
        print("❌ Failed to get admin token. Keycloak may not be ready.")
        sys.exit(1)
    
    print(f"✅ Got admin token: {token[:50]}...")
    
    # AMKI Realm configuration
    amki_realm = {
        "realm": "amki",
        "enabled": True,
        "displayName": "AMKI Learning Platform",
        "registrationAllowed": True,
        "loginWithEmailAllowed": True,
        "duplicateEmailsAllowed": False,
        "resetPasswordAllowed": True,
        "accessTokenLifespan": 300,
        "sslRequired": "external",
        "loginTheme": "base"
    }
    
    # AMKI-Internal Realm configuration
    amki_internal_realm = {
        "realm": "amki-internal",
        "enabled": True,
        "displayName": "AMKI Internal Administration",
        "registrationAllowed": False,
        "loginWithEmailAllowed": True,
        "duplicateEmailsAllowed": False,
        "resetPasswordAllowed": True,
        "accessTokenLifespan": 300,
        "sslRequired": "external",
        "loginTheme": "base"
    }
    
    # Create realms
    print("🏗️  Creating AMKI realm...")
    if not create_realm(token, amki_realm):
        print("❌ Failed to create AMKI realm")
        sys.exit(1)
    
    print("🏗️  Creating AMKI-Internal realm...")
    if not create_realm(token, amki_internal_realm):
        print("❌ Failed to create AMKI-Internal realm")
        sys.exit(1)
    
    # AMKI User API Client
    amki_user_client = {
        "clientId": "amki-user-api",
        "name": "AMKI User Service API",
        "protocol": "openid-connect",
        "enabled": True,
        "publicClient": False,
        "directAccessGrantsEnabled": True,
        "serviceAccountsEnabled": True,
        "standardFlowEnabled": True,
        "implicitFlowEnabled": False,
        "clientAuthenticatorType": "client-secret",
        "secret": "amki-user-service-secret-2025",
        "redirectUris": ["*"],
        "webOrigins": ["*"]
    }
    
    # AMKI Admin API Client  
    amki_admin_client = {
        "clientId": "amki-admin-api",
        "name": "AMKI Admin Service API",
        "protocol": "openid-connect",
        "enabled": True,
        "publicClient": False,
        "directAccessGrantsEnabled": True,
        "serviceAccountsEnabled": True,
        "standardFlowEnabled": True,
        "implicitFlowEnabled": False,
        "clientAuthenticatorType": "client-secret",
        "secret": "amki-admin-service-secret-2025",
        "redirectUris": ["*"],
        "webOrigins": ["*"]
    }
    
    # Create clients
    print("🏗️  Creating AMKI User API client...")
    if not create_client(token, "amki", amki_user_client):
        print("❌ Failed to create AMKI User API client")
        sys.exit(1)
    
    print("🏗️  Creating AMKI Admin API client...")
    if not create_client(token, "amki-internal", amki_admin_client):
        print("❌ Failed to create AMKI Admin API client")
        sys.exit(1)
    
    print("🎉 Keycloak setup completed successfully!")
    print(f"""
📋 Setup Summary:
✅ AMKI Realm: {KEYCLOAK_URL}/realms/amki
✅ AMKI-Internal Realm: {KEYCLOAK_URL}/realms/amki-internal
✅ User API Client: amki-user-api (secret: amki-user-service-secret-2025)
✅ Admin API Client: amki-admin-api (secret: amki-admin-service-secret-2025)

🔗 JWKS URLs:
- AMKI: {KEYCLOAK_URL}/realms/amki/protocol/openid_connect/certs
- AMKI-Internal: {KEYCLOAK_URL}/realms/amki-internal/protocol/openid_connect/certs

🔑 Test Token URL:
- AMKI: {KEYCLOAK_URL}/realms/amki/protocol/openid_connect/token
- AMKI-Internal: {KEYCLOAK_URL}/realms/amki-internal/protocol/openid_connect/token
""")

if __name__ == "__main__":
    main()