멋지게 정리하셨어요. 전반적 방향(마이크로프런트엔드/마이크로서비스 + Keycloak 중심 인증 + RLS까지)은 **안전·확장·운영** 모두에 맞는 좋은 선택입니다. 아래에 “잘한 점”과 “바로 손보면 좋아지는 부분(핵심 개선안)”을 먼저 짚고, 이어서 **구조/보안/코드 스니펫**까지 실무적으로 보강했습니다.

---

## 👍 잘한 점

* **경계(Trust Boundary) 분리**: FE 3종(User/Admin/Customer) + BE 4종(User/Admin/Customer/LLM)로 서비스 경계를 명확히 했습니다.
* **중앙 인증(Keycloak)**: JWT 발급·갱신 위임, 2FA/정책/감사 로깅을 바로 활용 가능.
* **DB 권한 세분화 + RLS 예정**: 서비스별 DB 계정·권한을 분리하고 RLS로 조직 데이터 격리 계획까지 수립.
* **컨테이너 기반 인프라**: Compose→(추후)K8s로 자연스러운 확장 경로.

---

## 🚩 바로 고치면 좋은 핵심 개선안 (우선순위 순)

### 1) Realm 설계: 과다 분할 위험 → “Single realm(+Internal)” 권장

현재 `amki-users / amki-admin / amki-customers / amki-llm` **4개 realm**은 운영 복잡도(정책/클라이언트/매퍼/IDP 연동 ×4)와 **교차 도메인 SSO/권한전달** 이슈를 키울 수 있어요.
**권장 모델**

* **amki (메인)**: 모든 최종 사용자(일반/고객사 관리자) 수용.

  * 조직(tenant) = **Group/Attribute**로 관리, 토큰에 `org_id`, `roles`를 **Protocol Mapper**로 삽입.
* **amki-internal (플랫폼 운영자/시스템 관리자)**: 콘솔/운영자만 별도 realm(강 MFA, IP 제한).
* **M2M(LLM 등)**: 별도 realm 대신 **amki의 “confidential client” 서비스 계정**으로 처리(클라이언트 크리덴셜 플로우).
  → Realm 수를 **2개**로 줄이면 정책/운영 난이도가 큰 폭으로 낮아집니다.

> 다중 테넌트 완전 격리가 진짜 필요(규정/계약)하면 ‘**Tenant per realm**’로 가되, 고객 수가 수십/수백을 넘으면 운영 난이도가 폭증합니다. 그때는 **Single realm + RLS + group-based**가 현실적입니다.

### 2) 토큰 전략: 브라우저 노출 최소화(BFF/PKCE) + 짧은 수명

* FE에서 **액세스 토큰을 로컬스토리지에 두지 마세요**.

  * 권장: **BFF 패턴**(FE→자사 BFF 쿠키, BFF가 Keycloak 토큰 보관/프록시) + **SameSite/HttpOnly/Secure 쿠키**.
  * SPA 직접 통합이 필요하면 **PKCE + short-lived access token(5–10m)**, **Refresh token rotation**.
* Admin 영역은 **2FA 필수**, 토큰 수명 더 짧게(예: 3–5m) + 세션 아이들 타임아웃.

### 3) Admin 접근 경로/면: 네트워크·도메인 격리

* **서브도메인 분리 + 별도 ingress**: `admin.amki.app`는 **사설망/VPN/IP allowlist**(또는 Cloudflare Access) 뒤에 두면 계정 탈취 리스크를 크게 줄입니다.
* Keycloak Admin Console는 **외부 비공개**, 운영망에서만 접근.

### 4) RLS 즉시 적용 + Claim 매핑 자동화

* Keycloak **Protocol Mapper**로 JWT에 `org_id`, `role(s)` 삽입 → BE에서 컨텍스트에 주입 → **RLS POLICY**에 바로 사용.
* RLS 없이는 코드 실수 한 번으로 테넌트간 데이터 노출. (아래 스니펫 참고)

### 5) 고객/관리자 권한: “Client Role + Group” 조합으로 단순화

* **Realm Role 남용 금지**. 각 API(front/backend) 별 **Client Role**로 권한을 붙이고,
  **Group(=조직)** 에 그 역할들을 묶어 사용자에게 상속하도록 설계하면 관리가 깔끔해집니다.

### 6) LLM 서비스: **PII/비식별화·레이트리밋·감사**

* 프롬프트에 **PII(개인식별)** 유입 금지(서버 측 마스킹), **조직/사용자 식별자 토큰화**,
  **LLM 요청·응답 전문**은 **민감도 낮춘 형태로만** 저장.
* LLM 서비스는 **서비스 계정(M2M)** 토큰만 허용 + **요청량·비용 가드**(rate limit/circuit breaker).

---

## 🔧 구조·코드 보완 (스니펫 포함)

### A) Keycloak → JWT Claim 매핑(예: org\_id, roles)

* **Group attribute** `org_id`를 사용자에게 붙이고, Protocol Mapper로 `org_id` → 토큰 클레임.
* **Client Role** `admin`, `content_manager` 등 역할을 토큰 `resource_access.{client}.roles[]`로 제공.

### B) Gin 미들웨어(검증 + 컨텍스트 주입)

```go
// middleware/keycloak.go
func KeycloakAuth(expectedAud string) gin.HandlerFunc {
  jwksURL := os.Getenv("KEYCLOAK_JWKS_URL")
  jwks := gojwks.New(jwksURL)

  return func(c *gin.Context) {
    tokenStr := extractBearer(c.Request.Header.Get("Authorization"))
    token, err := jwt.Parse(tokenStr, jwks.Keyfunc)
    if err != nil || !token.Valid {
      c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error":"invalid token"})
      return
    }
    claims := token.Claims.(jwt.MapClaims)

    // aud 체크(클라이언트 위조 방지)
    if !containsAudience(claims["aud"], expectedAud) {
      c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error":"bad audience"})
      return
    }

    // org_id/roles 추출 → 컨텍스트에 주입
    orgID := claims["org_id"]
    roles := extractClientRoles(claims, expectedAud) // resource_access[expectedAud].roles
    c.Set("org_id", orgID)
    c.Set("roles", roles)
    c.Next()
  }
}
```

**엔드포인트 가드**

```go
func RequireRoles(required ...string) gin.HandlerFunc {
  return func(c *gin.Context) {
    roles := c.MustGet("roles").([]string)
    if !hasAll(roles, required) {
      c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error":"insufficient role"})
      return
    }
    c.Next()
  }
}

// 사용
r.GET("/admin/users", KeycloakAuth("amki-admin-api"), RequireRoles("system-admin"), listUsers)
```

### C) PostgreSQL RLS 정책(조직 격리)

```sql
-- org_id 컬럼이 모든 테이블에 존재한다고 가정
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_isolation ON users
  USING (org_id::text = current_setting('app.org_id', true));

-- 요청 시작 시 BE가 세션 변수 주입
-- Tx 시작 직후:
-- SET LOCAL app.org_id = '<jwt_org_id>';
```

> **중요**: BE가 매 요청 트랜잭션 시작 시 `SET LOCAL app.org_id`를 주입해야 RLS가 안전하게 동작합니다.
> 서비스별 DB 유저는 **BYPASSRLS 없어야** 하며, 관리자 API에서도 의도한 범위 외에는 RLS를 해제하지 마세요.

### D) Nginx/Traefik 라우팅(서브도메인 분리)

```nginx
server {
  server_name admin.amki.app;
  location / {
    proxy_set_header X-Forwarded-Proto https;
    proxy_pass http://amki-admin-service:8080;
    # IP allowlist 예시
    allow 203.0.113.0/24; deny all;
  }
}
server {
  server_name users.amki.app;
  location / { proxy_pass http://amki-user-frontend:5173; }
  location /api/ { proxy_pass http://amki-user-service:8080; }
}
```

### E) FE 통합(옵션) – BFF 패턴

* `amki-bff/` 서비스 추가: FE는 **쿠키 세션**만 사용, BFF가 **Keycloak 교환/갱신·토큰 보관**.
* 장점: 토큰 탈취 리스크 대폭 감소(CSRF 대비는 **CSRF 토큰**으로 처리).

---

## 🧪 운영·DevSecOps 체크리스트

* **토큰 수명/회전**: Access 5–10m, Refresh rotation on, reuse-detection on, offline token 제한.
* **2FA 정책**: `amki-internal` realm에 **필수**, 일반 `amki` realm은 관리자/고객 관리자에게는 필수.
* **Audit/Alert**: Keycloak 이벤트(로그인 실패, 비정상 위치), 관리자 API 호출 감사로그, BE/DB 접근 이상탐지.
* **비밀 관리**: `.env`는 로컬 dev만. 실제는 **Vault/SSM**로 관리 + 환경변수 주입.
* **마이그레이션**: **Dual-stack(구 JWT + Keycloak)** 기간 운영 및 점진적 컷오버. 롤백 시 세션 무효화 전략 준비.
* **스키마 관리**: `golang-migrate`로 버저닝, PR마다 마이그레이션 테스트.
* **IaC**: Compose → Helm/K8s로 승격시 차트화.
* **키 회전**: Keycloak **Realm Keys** 주기적 회전 + BE JWKS 캐싱/재로딩.

---

## 🤖 AI 에이전트 운용 팁

* **리포 구조**: polyrepo 유지(서비스별 repo) + `amki-shared`는 **버전 패키지**로 배포.

  * 각 repo에 **CLAUDE.md(컨텍스트 지침)**, **CODEOWNERS**, **OpenAPI 스펙** 포함 → 에이전트가 정확히 일함.
* **역할 고정 프롬프트**:

  * Keycloak 에이전트: Realm/Client/Mapper JSON만 편집.
  * BE 에이전트: 핸들러/미들웨어/저장소 레이어만 편집(스키마 변경은 PR로 요청).
  * FE 에이전트: 라우팅/가드/KeycloakProvider 한정.
* **체크 체인**: 생성 → 보안 에이전트 정적분석(Secrets, JWT, CORS, SSRF) → DevOps 에이전트 Compose up/헬스체크.

---

## 총평

계획의 큰 방향은 **아주 적절**합니다. 다만 **realm 과다 분리**만 정리(→ **amki / amki-internal** 2개 체계 + M2M은 서비스 계정)하면 운영 복잡도를 크게 낮추면서 보안도 더 강하게 가져갈 수 있어요.
여기에 **BFF/PKCE, 짧은 토큰, Admin 경로 네트워크 격리, 즉시 RLS, Client Role 중심 권한 모델**까지 반영하면, “관리자 계정 탈취 → 관리 콘솔 접근” 류의 리스크는 **현저히 감소**합니다.

원하시면 위 변경안을 반영한 **Keycloak realm export 예시(JSON)**, **Gin 미들웨어/세션 주입 전체 코드**, **RLS 정책 템플릿**까지 묶어서 드릴게요.
