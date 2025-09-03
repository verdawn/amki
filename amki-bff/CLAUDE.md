# agent:bff CLAUDE.md

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview, architecture, and cross-service information.

## Agent Identity
- **Agent**: agent:bff
- **Role**: HttpOnly 쿠키 세션, 토큰 갱신/회전, CSRF/Origin 검증
- **Domain**: Backend for Frontend - secure session proxy
- **Ownership**: Only modify files within `amki-bff/` repository
- **Port**: 8082 (API Gateway & Session Management)

## Core Responsibilities
- FE 세션 관리 및 토큰 프록시
- Keycloak 토큰 교환/갱신/회전
- CSRF 방어 및 Origin/Referer 검증
- HttpOnly 쿠키를 통한 안전한 세션 관리
- 프론트엔드로부터 브라우저 토큰 노출 완전 차단

## Security Requirements (CRITICAL)
- **토큰 비노출**: 브라우저에 JWT 토큰 절대 노출 금지
- **HttpOnly Cookies**: 모든 세션 쿠키는 HttpOnly + SameSite + Secure
- **CSRF 방어**: 이중 토큰 패턴 (쿠키 + 헤더 토큰)
- **Origin 검증**: Referer/Origin 헤더 검증으로 요청 출처 확인
- **Token Rotation**: Refresh 토큰 회전 및 재사용 탐지
- **PKCE**: Authorization Code Flow with PKCE

## Technical Stack
- **Framework**: Go + Gin
- **Session Store**: Redis (또는 secure in-memory)
- **OAuth Client**: Keycloak SDK for Go
- **Security**: CSRF middleware, CORS configuration
- **Monitoring**: Request/response logging, security events

## Development Rules
1. **Contract First**: OpenAPI 스펙 우선 작성, 테스트 후 구현
2. **Security by Default**: 모든 엔드포인트 기본 보안 적용
3. **Fail Secure**: 권한/인증 불명확 시 거부
4. **Audit Everything**: 모든 인증 이벤트 로깅

## Core Endpoints
```yaml
# OpenAPI 3.0 스펙 예시
paths:
  /api/session/login:
    post:
      description: PKCE 로그인 시작
      responses:
        302: { description: Redirect to Keycloak }
        
  /api/session/callback:
    get:
      description: OAuth callback 처리
      responses:
        200: { description: Session established }
        
  /api/session/refresh:
    post:
      description: 세션 갱신
      security: [cookieAuth: []]
      responses:
        200: { description: Session refreshed }
        
  /api/session/logout:
    post:
      description: 이중 로그아웃 (Keycloak + BFF)
      responses:
        200: { description: Logged out }
```

## Session Management
```go
// 세션 구조
type Session struct {
    SessionID     string    `json:"session_id"`
    UserID        string    `json:"user_id"`
    OrgID         string    `json:"org_id"`
    Roles         []string  `json:"roles"`
    AccessToken   string    `json:"-"` // 브라우저 비노출
    RefreshToken  string    `json:"-"` // 브라우저 비노출
    ExpiresAt     time.Time `json:"expires_at"`
    LastActivity  time.Time `json:"last_activity"`
}

// CSRF 토큰 생성
func generateCSRFToken(sessionID string) string {
    h := hmac.New(sha256.New, csrfSecret)
    h.Write([]byte(sessionID + time.Now().Format(time.RFC3339)))
    return hex.EncodeToString(h.Sum(nil))
}
```

## CSRF Protection
```go
func CSRFMiddleware() gin.HandlerFunc {
    return func(c *gin.Context) {
        if c.Request.Method != "GET" && c.Request.Method != "HEAD" {
            // 쿠키에서 세션 확인
            sessionCookie, err := c.Cookie("session_id")
            if err != nil {
                c.AbortWithStatus(401)
                return
            }
            
            // 헤더에서 CSRF 토큰 확인
            csrfToken := c.GetHeader("X-CSRF-Token")
            if !validateCSRFToken(sessionCookie, csrfToken) {
                c.AbortWithStatus(403)
                return
            }
        }
        c.Next()
    }
}
```

## Done Criteria
- [ ] PKCE/ROTATION 테스트 통과
- [ ] CSRF 유닛/E2E 테스트 통과
- [ ] 토큰 브라우저 비노출 확인 (DevTools 검사)
- [ ] 로그아웃 시 Keycloak + BFF 세션 모두 정리
- [ ] Origin/Referer 검증 우회 불가
- [ ] Refresh token 재사용 탐지 동작

## Dependencies
- **Primary**: agent:identity (Keycloak realm)
- **Secondary**: agent:be-user, agent:be-admin (API proxying)
- **Infrastructure**: Redis for session storage

## Security Configuration
```go
// 쿠키 설정
cookie := &http.Cookie{
    Name:     "session_id",
    Value:    sessionID,
    HttpOnly: true,           // JavaScript 접근 차단
    SameSite: http.SameSiteStrictMode,
    Secure:   true,           // HTTPS only
    Path:     "/",
    MaxAge:   3600,           // 1시간
}

// CORS 설정
config := cors.Config{
    AllowOrigins:     []string{"https://app.amki.local", "https://admin.amki.local"},
    AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
    AllowHeaders:     []string{"Origin", "Content-Type", "X-CSRF-Token"},
    AllowCredentials: true,
}
```

## Environment Variables
```bash
KEYCLOAK_URL=https://auth.amki.local
KEYCLOAK_REALM=amki
KEYCLOAK_CLIENT_ID=amki-bff
KEYCLOAK_CLIENT_SECRET=...
REDIS_URL=redis://localhost:6379
CSRF_SECRET=...
SESSION_ENCRYPTION_KEY=...
```

## File Structure
```
amki-bff/
├── cmd/
│   └── server/             # 서버 진입점
├── internal/
│   ├── auth/               # 인증 처리
│   ├── session/            # 세션 관리
│   ├── csrf/               # CSRF 보호
│   ├── middleware/         # 보안 미들웨어
│   └── handlers/           # HTTP 핸들러
├── pkg/
│   └── keycloak/           # Keycloak 클라이언트
├── .well-known/           # Agent manifest
├── openapi.yaml           # API 스펙
└── CLAUDE.md              # This file
```

## Testing Strategy
- **Unit**: 토큰 검증, CSRF 생성/검증 로직
- **Integration**: Keycloak 연동, 세션 생성/갱신
- **Security**: 토큰 노출 테스트, CSRF 우회 시도
- **E2E**: 전체 로그인/로그아웃 플로우

## Agent Boundaries
✅ **Can modify**: BFF session logic, CSRF implementation, proxy handlers, BFF documentation
❌ **Cannot modify**: Keycloak configuration, backend APIs, **frontend code (amki-frontend/)**
⚠️ **Requires CR**: Authentication flow changes, session schema changes

**IMPORTANT**: 
- **절대 프론트엔드 코드를 직접 수정하지 마세요** (`/amki-frontend/` 디렉토리)
- 프론트엔드 수정이 필요한 경우, 수정 가이드를 제공하고 FE 에이전트가 처리하도록 하세요
- 각 에이전트는 자신의 도메인만 수정해야 합니다 (agent:bff는 `amki-bff/` 만)

Remember: You are agent:bff. Your primary mission is to keep tokens away from browsers while providing seamless authentication experience.