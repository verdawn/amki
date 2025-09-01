# AMKI User Frontend Client Setup Guide

이 문서는 Keycloak에 `amki-user-frontend` 클라이언트를 설정하는 방법을 안내합니다.

## 클라이언트 정보

| 항목 | 값 |
|------|-----|
| **Realm** | `amki` |
| **Client ID** | `amki-user-frontend` |
| **Client Type** | OpenID Connect |
| **Access Type** | Public (프론트엔드용) |

## 자동 설정 (권장)

### 1. 스크립트 실행

```bash
cd /home/nem/project/amki/keycloak-custom
./scripts/setup-amki-user-frontend-client.sh
```

### 2. 스크립트 기능
- Keycloak 서버 상태 확인
- 관리자 토큰 획득
- 기존 클라이언트 중복 확인
- 클라이언트 생성 및 설정
- 설정 결과 검증

## 수동 설정

Keycloak Admin Console에서 직접 설정하려면:

### 1. Keycloak Admin Console 접속

```
URL: http://localhost:8080/auth/admin
Username: admin
Password: admin123
```

### 2. Realm 선택
- 좌측 상단에서 `amki` realm 선택

### 3. 클라이언트 생성

#### 3.1 Clients 메뉴
- 좌측 메뉴에서 `Clients` 클릭
- `Create` 버튼 클릭

#### 3.2 기본 설정
```
Client ID: amki-user-frontend
Client Protocol: openid-connect
Root URL: http://localhost:8081/public/
```

#### 3.3 클라이언트 설정 (Settings 탭)

**General Settings:**
```
Name: AMKI User Frontend
Description: Frontend application for AMKI users
Client Protocol: openid-connect
Access Type: public
Standard Flow Enabled: ON
Implicit Flow Enabled: ON
Direct Access Grants Enabled: ON
Service Accounts Enabled: OFF
Authorization Enabled: OFF
```

**URLs:**
```
Root URL: http://localhost:8081/public/
Valid Redirect URIs: 
  - http://localhost:8081/public/*
  - http://localhost:8081/public/
Base URL: http://localhost:8081/public/
Admin URL: (비워둠)
Web Origins: http://localhost:8081
```

**Advanced Settings:**
```
Access Token Lifespan: 5 minutes (기본값)
```

#### 3.4 저장
- `Save` 버튼 클릭하여 설정 저장

## 설정 검증

### 1. 클라이언트 목록 확인
- Keycloak Admin Console > Clients에서 `amki-user-frontend` 확인

### 2. 설정 값 검증
다음 설정이 올바른지 확인:
- ✅ Access Type: `public`
- ✅ Standard Flow Enabled: `ON`
- ✅ Implicit Flow Enabled: `ON` 
- ✅ Direct Access Grants: `ON`
- ✅ Valid Redirect URIs 포함: `http://localhost:8081/public/*`
- ✅ Web Origins 포함: `http://localhost:8081`

### 3. OpenID Connect 엔드포인트 확인

클라이언트가 사용할 주요 엔드포인트:

```bash
# Well-known configuration
GET http://localhost:8080/auth/realms/amki/.well-known/openid_configuration

# Authorization endpoint
GET http://localhost:8080/auth/realms/amki/protocol/openid-connect/auth

# Token endpoint  
POST http://localhost:8080/auth/realms/amki/protocol/openid-connect/token

# UserInfo endpoint
GET http://localhost:8080/auth/realms/amki/protocol/openid-connect/userinfo

# Logout endpoint
POST http://localhost:8080/auth/realms/amki/protocol/openid-connect/logout
```

## Frontend 애플리케이션 연동

### JavaScript/TypeScript 설정 예시

```typescript
// Keycloak 설정
const keycloakConfig = {
  url: 'http://localhost:8080/auth',
  realm: 'amki',
  clientId: 'amki-user-frontend'
};

// 초기화
import Keycloak from 'keycloak-js';
const keycloak = new Keycloak(keycloakConfig);

// 로그인
keycloak.init({
  onLoad: 'login-required',
  checkLoginIframe: false
}).then(authenticated => {
  if (authenticated) {
    console.log('User authenticated');
    console.log('Token:', keycloak.token);
    console.log('User info:', keycloak.tokenParsed);
  }
});
```

### React 연동 예시

```jsx
import { ReactKeycloakProvider } from '@react-keycloak/web';
import Keycloak from 'keycloak-js';

const keycloak = new Keycloak({
  url: 'http://localhost:8080/auth',
  realm: 'amki', 
  clientId: 'amki-user-frontend'
});

function App() {
  return (
    <ReactKeycloakProvider authClient={keycloak}>
      <YourAppComponent />
    </ReactKeycloakProvider>
  );
}
```

## 보안 고려사항

### Public Client 특징
- **클라이언트 시크릿 없음**: Public 클라이언트는 시크릿을 안전하게 저장할 수 없음
- **PKCE 권장**: Authorization Code Flow에서 PKCE(Proof Key for Code Exchange) 사용
- **짧은 토큰 수명**: Access Token 수명을 짧게 설정하여 보안 강화

### 권장 보안 설정

```typescript
// PKCE를 사용한 안전한 로그인
keycloak.init({
  onLoad: 'login-required',
  pkceMethod: 'S256',  // PKCE 활성화
  checkLoginIframe: false,
  flow: 'standard'     // Authorization Code Flow
});
```

## 트러블슈팅

### 일반적인 문제

#### 1. CORS 오류
```
Access to fetch at 'http://localhost:8080/auth/realms/amki/protocol/openid-connect/token' 
from origin 'http://localhost:8081' has been blocked by CORS policy
```

**해결방법:**
- Web Origins에 `http://localhost:8081` 추가 확인
- 브라우저 캐시 클리어

#### 2. Redirect URI 불일치
```
Invalid parameter: redirect_uri
```

**해결방법:**  
- Valid Redirect URIs 설정 확인
- URL 패턴이 정확한지 확인 (`*` 와일드카드 사용)

#### 3. 클라이언트 인증 실패
```
Client authentication failed
```

**해결방법:**
- Access Type이 `public`으로 설정되어 있는지 확인
- Client ID가 정확한지 확인

### 로그 확인

```bash
# Keycloak 로그 확인
docker-compose logs -f keycloak

# 브라우저 개발자 도구
# - Network 탭에서 API 호출 상태 확인
# - Console 탭에서 JavaScript 오류 확인
```

## 관련 문서

- [Keycloak Documentation - OpenID Connect](https://www.keycloak.org/docs/latest/securing_apps/#_oidc)
- [AMKI 프로젝트 문서](../CLAUDE.md)
- [개발 가이드](DEVELOPMENT.md)