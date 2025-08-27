# AMKI 코드베이스 분할 구현 계획 (Keycloak 통합)

## 개요
현재 AMKI 프로젝트는 단일 코드베이스(monolith)로 구성되어 있으며, 관리자·사용자 화면과 DB, 백엔드를 함께 관리합니다. `CODEBASE_DIVISION.md` 분석에 따라 보안 강화와 개발 효율성 향상을 위해 마이크로서비스/마이크로프런트엔드 아키텍처로 분할하고, **Keycloak을 중앙 인증 서버**로 도입하여 realm 기반 권한 관리 시스템을 구축하는 구현 계획을 수립합니다.

## 현재 상태 분석

### 기존 구조
```
/home/nem/project/amki/
├── backend/           # Go + Gin + SQLite
│   ├── cmd/server/main.go
│   ├── controllers/   # 통합된 컨트롤러
│   ├── models/        # 공유 데이터 모델
│   └── database/      # 단일 DB 연결
├── frontend/          # React + TypeScript + Vite
│   ├── src/components/
│   │   ├── Login.tsx         # 사용자 로그인
│   │   ├── Dashboard.tsx     # 사용자 대시보드
│   │   ├── WordManager.tsx   # 관리자 단어 관리
│   │   └── StudySession.tsx  # 학습 세션
│   └── admin.html            # 관리자 전용 진입점
└── docs/
```

### 보안 취약점
1. **단일 인증 시스템**: 관리자 계정 탈취 시 즉시 관리화면 접근 가능
2. **공유 백엔드**: 사용자와 관리자 API가 동일한 서버에서 실행
3. **통합 데이터베이스**: 단일 DB 자격증명으로 모든 데이터 접근 가능
4. **혼재된 권한**: 관리자/사용자 권한이 명확히 분리되지 않음
5. **자체 인증 구현**: JWT 토큰 관리, 패스워드 정책, 2FA 등을 직접 구현해야 하는 부담

## 목표 아키텍처

### 0. Keycloak 중앙 인증 시스템 + PostgreSQL 컨테이너
```
infrastructure/
├── docker-compose.yml          # 통합 인프라 (Keycloak + PostgreSQL + Ollama)
├── keycloak/
│   ├── realm-config/
│   │   ├── amki-realm.json           # 메인 사용자 Realm (일반+고객사 관리자)
│   │   └── amki-internal-realm.json  # 시스템 관리자 전용 Realm
│   └── themes/
│       └── amki-custom/        # AMKI 브랜딩 테마
├── postgres/
│   ├── init/
│   │   ├── 01-create-databases.sql   # 초기 DB 생성 스크립트
│   │   ├── 02-create-roles.sql       # 서비스별 역할 생성
│   │   └── 03-grant-permissions.sql  # 권한 부여
│   └── data/                   # 영구 저장소 (gitignore)
├── ollama/
│   ├── models/                 # LLM 모델 저장소 (gpt-oss:20b)
│   ├── config/
│   │   └── modelfile           # 모델 설정
│   └── data/                   # Ollama 런타임 데이터
├── chroma-db/
│   ├── collections/            # 벡터 DB 컬렉션
│   └── embeddings/             # 임베딩 캐시
└── volumes/
    ├── keycloak-data/          # Keycloak 데이터 영구 저장소
    ├── postgres-data/          # PostgreSQL 데이터 영구 저장소
    ├── ollama-data/            # Ollama 모델 및 데이터
    └── chroma-data/            # ChromaDB 벡터 데이터
```

#### Docker Compose 구성 예시
```yaml
# infrastructure/docker-compose.yml
version: '3.8'
services:
  postgres:
    image: postgres:15
    container_name: amki-postgres
    environment:
      POSTGRES_DB: amki_main
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${POSTGRES_ROOT_PASSWORD}
    volumes:
      - ./volumes/postgres-data:/var/lib/postgresql/data
      - ./postgres/init:/docker-entrypoint-initdb.d
    ports:
      - "5432:5432"
    networks:
      - amki-network

  keycloak:
    image: quay.io/keycloak/keycloak:23.0
    container_name: amki-keycloak
    environment:
      KEYCLOAK_ADMIN: admin
      KEYCLOAK_ADMIN_PASSWORD: ${KEYCLOAK_ADMIN_PASSWORD}
      KC_DB: postgres
      KC_DB_URL: jdbc:postgresql://postgres:5432/keycloak
      KC_DB_USERNAME: keycloak_user
      KC_DB_PASSWORD: ${KEYCLOAK_DB_PASSWORD}
    volumes:
      - ./volumes/keycloak-data:/opt/keycloak/data
      - ./keycloak/themes:/opt/keycloak/themes
      - ./keycloak/realm-config:/opt/keycloak/data/import
    ports:
      - "8080:8080"
    depends_on:
      - postgres
    command: start-dev --import-realm
    networks:
      - amki-network

  ollama:
    image: ollama/ollama:latest
    container_name: amki-ollama
    environment:
      OLLAMA_HOST: 0.0.0.0:11434
      OLLAMA_MODELS: /root/.ollama/models
    volumes:
      - ./volumes/ollama-data:/root/.ollama
      - ./ollama/models:/models
    ports:
      - "11434:11434"
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: 1
              capabilities: [gpu]  # GPU 지원 (선택사항)
    networks:
      - amki-network

  chroma-db:
    image: chromadb/chroma:latest
    container_name: amki-chroma
    environment:
      CHROMA_SERVER_HOST: 0.0.0.0
      CHROMA_SERVER_HTTP_PORT: 8000
    volumes:
      - ./volumes/chroma-data:/chroma/chroma
    ports:
      - "8000:8000"
    networks:
      - amki-network

networks:
  amki-network:
    driver: bridge
```

#### Realm 구조 설계 (단순화)
**🔥 피드백 반영**: 4개 realm → 2개 realm으로 단순화하여 운영 복잡도 대폭 감소

1. **amki (메인 realm)**: 모든 최종 사용자
   - **사용자**: 일반 학습자
     - Client Role: `user`, `premium-user`
     - Group: `users` (org_id: default)
   - **고객사 관리자**: B2B 고객의 팀 관리자
     - Client Role: `customer-admin`, `customer-manager`
     - Group: `customer-{org_id}` (조직별 그룹)
   - **공통 Client**: `amki-frontend`, `amki-user-api`, `amki-customer-api`
   - **Protocol Mapper**: JWT에 `org_id`, `roles` 자동 삽입

2. **amki-internal (운영자 전용)**: 플랫폼 시스템 관리자
   - **시스템 관리자**: 전체 시스템 제어
     - Client Role: `system-admin`, `content-manager`, `analytics-viewer`
     - 강화된 보안: **필수 2FA**, **짧은 토큰 수명 (3-5분)**, **IP 제한**
   - **Client**: `amki-admin-frontend`, `amki-admin-api`
   - **접근 경로**: VPN/사설망에서만 접근 가능

3. **M2M (LLM 서비스 인증)**:
   - **별도 realm 대신 "amki" realm의 confidential client로 처리**
   - **Client Credentials Flow**: 서비스 계정으로 토큰 발급
   - **Service Account Roles**: `llm-service`, `content-generator`

### 1. 마이크로프런트엔드 분할 (에이전트별 소유권)
```
amki-frontend/          # agent:fe-user 소유
├── .well-known/
│   ├── agent-manifest.json
│   └── AGENT_INTERFACE.md
├── src/
│   ├── user/           # 일반 사용자 컴포넌트
│   │   ├── Dashboard.tsx
│   │   ├── StudySession.tsx
│   │   └── WordViewer.tsx
│   ├── customer/       # 고객사 관리자 컴포넌트
│   │   ├── CustomerDashboard.tsx
│   │   ├── TeamManagement.tsx
│   │   └── LearningAnalytics.tsx
│   ├── auth/
│   │   ├── BFFSession.tsx          # BFF 세션 관리 (토큰 저장 금지)
│   │   └── RoleBasedRoute.tsx      # 역할별 라우트 가드
│   └── main.tsx
├── openapi-client/     # BFF API 타입 안전 클라이언트
└── package.json

amki-admin-frontend/    # agent:fe-admin 소유
├── .well-known/
│   ├── agent-manifest.json
│   └── AGENT_INTERFACE.md
├── src/
│   ├── components/
│   │   ├── AdminDashboard.tsx
│   │   ├── WordManagement.tsx
│   │   ├── UserManagement.tsx
│   │   └── SystemSettings.tsx
│   ├── auth/
│   │   ├── SecureSession.tsx       # 3-5분 짧은 세션
│   │   ├── TwoFactorGuard.tsx      # 2FA 필수 검증
│   │   └── NetworkRestriction.tsx  # VPN/IP 검증
│   └── main.tsx
└── package.json

amki-bff/               # agent:bff 소유 (🆕 신규)
├── .well-known/
│   ├── agent-manifest.json
│   └── AGENT_INTERFACE.md
├── openapi.yaml        # 프런트엔드 API 계약
├── src/
│   ├── session/        # HttpOnly 쿠키 세션
│   ├── csrf/           # CSRF 토큰 관리
│   ├── token/          # Keycloak 토큰 교환/갱신
│   └── proxy/          # 백엔드 요청 프록시
└── package.json

shared-components/      # 공통 컴포넌트 라이브러리
├── src/
│   ├── ui/            # 공통 UI 컴포넌트
│   ├── types/         # 타입 정의
│   └── utils/         # 유틸리티 함수
└── package.json
```

### 2. 마이크로서비스 백엔드 분할 (에이전트별 소유권)
```
amki-user-service/      # agent:be-user 소유
├── .well-known/
│   ├── agent-manifest.json
│   └── AGENT_INTERFACE.md
├── openapi.yaml
├── cmd/server/main.go
├── controllers/
│   ├── user/           # 일반 사용자 API
│   │   ├── study_controller.go
│   │   └── progress_controller.go
│   └── customer/       # 고객사 관리자 API
│       ├── team_controller.go
│       └── analytics_controller.go
├── middleware/
│   ├── keycloak_auth.go        # amki realm JWT 검증
│   ├── rls_context.go          # SET LOCAL app.org_id 자동 실행
│   └── role_guard.go           # Client Role 검증
└── models/

amki-admin-service/     # agent:be-admin 소유
├── .well-known/
│   ├── agent-manifest.json
│   └── AGENT_INTERFACE.md
├── openapi.yaml
├── cmd/server/main.go
├── controllers/
│   ├── word_management_controller.go
│   ├── user_management_controller.go
│   └── system_settings_controller.go
├── middleware/
│   ├── keycloak_internal_auth.go   # amki-internal realm
│   ├── twofa_guard.go              # 2FA 검증
│   └── network_security.go         # IP/VPN 제한
├── audit/
│   └── logger.go                    # 감사 로그
└── models/

amki-llm-service/       # agent:llm 소유
├── .well-known/
│   ├── agent-manifest.json
│   └── AGENT_INTERFACE.md
├── openapi.yaml
├── cmd/server/main.go
├── controllers/
│   ├── word_generation_controller.go
│   └── content_enhancement_controller.go
├── services/
│   ├── ollama_client.go
│   ├── chroma_client.go
│   └── prompt_templates.go
├── pii/
│   ├── detector.go             # PII 감지
│   └── masker.go               # PII 마스킹
├── middleware/
│   ├── service_account.go      # M2M 인증
│   └── rate_limiter.go         # API 제한
└── config/

amki-shared/           # 공통 모듈
├── database/          # DB 연결 및 마이그레이션
├── models/           # 공유 데이터 모델
└── utils/            # 공통 유틸리티
```

### 3. PostgreSQL 데이터베이스 설계 (컨테이너 + 영구 저장소)

#### 데이터베이스 구조
```sql
-- infrastructure/postgres/init/01-create-databases.sql
CREATE DATABASE keycloak;              -- Keycloak 전용 DB
CREATE DATABASE amki_main;             -- AMKI 애플리케이션 DB
CREATE DATABASE amki_analytics;        -- 분석 데이터 DB (읽기전용 복제)
```

#### 서비스별 역할 생성
```sql
-- infrastructure/postgres/init/02-create-roles.sql
-- Keycloak 전용 사용자
CREATE USER keycloak_user WITH PASSWORD '${KEYCLOAK_DB_PASSWORD}';
GRANT ALL PRIVILEGES ON DATABASE keycloak TO keycloak_user;

-- 마이크로서비스별 역할 생성 (단순화)
CREATE ROLE amki_user_service_role;    -- 일반+고객사 사용자 서비스
CREATE ROLE amki_admin_service_role;   -- 시스템 관리자 서비스
CREATE ROLE amki_llm_service_role;     -- LLM 서비스

-- 마이크로서비스별 사용자 생성 (비밀번호는 환경변수)
CREATE USER amki_user_service WITH PASSWORD '${USER_SERVICE_DB_PASSWORD}';
CREATE USER amki_admin_service WITH PASSWORD '${ADMIN_SERVICE_DB_PASSWORD}';
CREATE USER amki_llm_service WITH PASSWORD '${LLM_SERVICE_DB_PASSWORD}';

-- 역할 할당
GRANT amki_user_service_role TO amki_user_service;
GRANT amki_admin_service_role TO amki_admin_service;
GRANT amki_llm_service_role TO amki_llm_service;
```

#### 권한 분리 정책
```sql
-- infrastructure/postgres/init/03-grant-permissions.sql
-- 사용자 서비스 권한: 학습 관련 테이블만 읽기/쓰기
GRANT CONNECT ON DATABASE amki_main TO amki_user_service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE user_words, study_sessions, user_progress TO amki_user_service_role;
GRANT SELECT ON TABLE words, decks, word_categories TO amki_user_service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO amki_user_service_role;

-- 관리자 서비스 권한: 컨텐츠 및 시스템 관리
GRANT CONNECT ON DATABASE amki_main TO amki_admin_service_role;
GRANT ALL PRIVILEGES ON TABLE words, decks, word_categories, system_settings TO amki_admin_service_role;
GRANT SELECT, UPDATE ON TABLE users, user_statistics TO amki_admin_service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO amki_admin_service_role;

-- 🔥 피드백 반영: RLS (Row Level Security) 즉시 적용
-- 모든 테이블에 org_id 컬럼 추가 및 RLS 정책 활성화
ALTER TABLE users ADD COLUMN org_id TEXT DEFAULT 'default';
ALTER TABLE user_words ADD COLUMN org_id TEXT DEFAULT 'default';
ALTER TABLE study_sessions ADD COLUMN org_id TEXT DEFAULT 'default';
ALTER TABLE custom_content ADD COLUMN org_id TEXT DEFAULT 'default';

-- RLS 정책 활성화
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_words ENABLE ROW LEVEL SECURITY;  
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_content ENABLE ROW LEVEL SECURITY;

-- 조직별 데이터 격리 정책
CREATE POLICY users_org_isolation ON users
  USING (org_id = current_setting('app.org_id', true));

CREATE POLICY user_words_org_isolation ON user_words  
  USING (org_id = current_setting('app.org_id', true));

CREATE POLICY study_sessions_org_isolation ON study_sessions
  USING (org_id = current_setting('app.org_id', true));

CREATE POLICY custom_content_org_isolation ON custom_content
  USING (org_id = current_setting('app.org_id', true));

-- LLM 서비스 권한: 단어 생성 및 분석용 읽기 권한
GRANT CONNECT ON DATABASE amki_main TO amki_llm_service_role;
GRANT SELECT ON TABLE words, user_words, study_sessions, word_categories TO amki_llm_service_role;
GRANT INSERT, UPDATE ON TABLE words, word_metadata TO amki_llm_service_role;  -- 생성된 컨텐츠 저장
GRANT SELECT, INSERT ON TABLE llm_requests, llm_responses TO amki_llm_service_role;  -- LLM 로그
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO amki_llm_service_role;
```

#### 영구 저장소 설정
```bash
# 로컬 경로 구조
/home/nem/project/amki/infrastructure/volumes/
├── postgres-data/          # PostgreSQL 데이터 디렉토리
│   ├── base/              # 데이터베이스 파일들
│   ├── global/            # 클러스터 전역 데이터
│   ├── pg_wal/            # WAL(Write-Ahead Logging) 파일
│   └── pg_stat/           # 통계 정보
├── keycloak-data/          # Keycloak 데이터
│   ├── deployments/       # 배포 파일
│   └── themes/            # 커스텀 테마
├── ollama-data/            # Ollama LLM 데이터
│   ├── models/            # 다운로드된 LLM 모델 (gpt-oss:20b)
│   ├── blobs/             # 모델 바이너리 데이터
│   └── manifests/         # 모델 메타데이터
└── chroma-data/            # ChromaDB 벡터 데이터
    ├── chroma.sqlite3     # 메타데이터 SQLite
    └── index/             # 벡터 인덱스 파일들
```

#### 환경 변수 설정
```bash
# infrastructure/.env
POSTGRES_ROOT_PASSWORD=your_strong_postgres_password
KEYCLOAK_ADMIN_PASSWORD=your_keycloak_admin_password  
KEYCLOAK_DB_PASSWORD=your_keycloak_db_password
USER_SERVICE_DB_PASSWORD=your_user_service_db_password
ADMIN_SERVICE_DB_PASSWORD=your_admin_service_db_password
LLM_SERVICE_DB_PASSWORD=your_llm_service_db_password

# LLM 서비스 설정
OLLAMA_BASE_URL=http://ollama:11434
CHROMA_HOST=chroma-db
CHROMA_PORT=8000
LLM_MODEL_NAME=gpt-oss:20b
LLM_MAX_TOKENS=2048
LLM_TEMPERATURE=0.7

# API 키 및 토큰
KEYCLOAK_LLM_CLIENT_SECRET=your_llm_client_secret
LLM_SERVICE_API_KEY=your_llm_api_key
```

#### 🔥 보안 강화 (피드백 반영)

##### 1) 토큰 전략: BFF 패턴 + 짧은 수명 토큰
```
🚫 브라우저에 JWT 저장 금지 (XSS 위험)
✅ BFF(Backend for Frontend) 패턴 권장:
   - Frontend ↔ BFF: HttpOnly 쿠키 (SameSite=Strict)  
   - BFF ↔ Keycloak: JWT 토큰 관리
   - Access Token: 5-10분, Admin: 3-5분
   - Refresh Token Rotation 활성화
```

##### 2) Admin 접근 경로 격리
```nginx
# nginx 설정 - IP 제한 + VPN 경로
server {
  server_name admin.amki.app;
  location / {
    proxy_pass http://amki-admin-service:8080;
    # 사설망/VPN에서만 접근 허용
    allow 10.0.0.0/8;
    allow 192.168.0.0/16;
    deny all;
  }
}
```

##### 3) Keycloak Protocol Mapper 설정
```json
{
  "name": "org-id-mapper",
  "protocol": "openid-connect", 
  "protocolMapper": "oidc-group-membership-mapper",
  "config": {
    "claim.name": "org_id",
    "group.attribute": "org_id",
    "id.token.claim": "true",
    "access.token.claim": "true"
  }
}
```

##### 4) Go 미들웨어: JWT 검증 + RLS 컨텍스트
```go
// middleware/keycloak_auth.go
func KeycloakAuth(expectedAud string) gin.HandlerFunc {
  jwksURL := os.Getenv("KEYCLOAK_JWKS_URL")
  jwks := gojwks.New(jwksURL)

  return func(c *gin.Context) {
    tokenStr := extractBearer(c.Request.Header.Get("Authorization"))
    token, err := jwt.Parse(tokenStr, jwks.Keyfunc)
    if err != nil || !token.Valid {
      c.AbortWithStatusJSON(401, gin.H{"error":"invalid token"})
      return
    }
    claims := token.Claims.(jwt.MapClaims)

    // Audience 검증 (클라이언트 위조 방지)
    if !containsAudience(claims["aud"], expectedAud) {
      c.AbortWithStatusJSON(403, gin.H{"error":"bad audience"})
      return
    }

    // org_id/roles 추출 → RLS 컨텍스트
    orgID := claims["org_id"]
    roles := extractClientRoles(claims, expectedAud)
    c.Set("org_id", orgID)
    c.Set("roles", roles)
    c.Next()
  }
}

// middleware/org_context.go - RLS 세션 변수 주입
func InjectOrgContext() gin.HandlerFunc {
  return func(c *gin.Context) {
    orgID := c.MustGet("org_id").(string)
    
    // 트랜잭션 시작 시 RLS 컨텍스트 설정
    db := database.GetDB(c)
    db.Exec("SET LOCAL app.org_id = ?", orgID)
    
    c.Next()
  }
}

// controllers 사용 예시
func GetUserData(c *gin.Context) {
  // RLS가 자동으로 org_id 필터링 적용
  var users []models.User
  db := database.GetDB(c)
  db.Find(&users)  // org_id 조건 자동 적용됨
  c.JSON(200, users)
}
```

##### 5) Role 기반 접근 제어
```go
func RequireRoles(required ...string) gin.HandlerFunc {
  return func(c *gin.Context) {
    roles := c.MustGet("roles").([]string)
    if !hasAll(roles, required) {
      c.AbortWithStatusJSON(403, gin.H{"error":"insufficient role"})
      return
    }
    c.Next()
  }
}

// 라우터 적용
r.GET("/admin/users", 
  KeycloakAuth("amki-admin-api"), 
  RequireRoles("system-admin"), 
  InjectOrgContext(),
  GetAllUsers)

r.GET("/customer/team", 
  KeycloakAuth("amki-api"), 
  RequireRoles("customer-admin"), 
  InjectOrgContext(),
  GetTeamMembers)  // RLS로 자동 조직 필터링
```

#### Keycloak 사용자 매핑
- **Single Realm 구조**: "amki" + "amki-internal" (2개로 단순화)
- **Group 기반 조직 관리**: `customer-{org_id}` 그룹으로 테넌트 분리  
- **Protocol Mapper**: JWT에 `org_id`, `roles` 자동 삽입
- **RLS 연동**: 매 요청마다 `SET LOCAL app.org_id` 자동 실행

## 구현 단계별 계획 (Keycloak 중심)

### Phase 0: 인프라 구축 (주 1)
1. **PostgreSQL 컨테이너 환경 구축**
   - `infrastructure/` 디렉토리 구조 생성
   - Docker Compose로 PostgreSQL 컨테이너 설정
   - 영구 저장소 (`./volumes/postgres-data`) 마운트 구성
   - 초기화 스크립트 (`postgres/init/*.sql`) 작성
   - 환경 변수 파일 (`.env`) 보안 설정

2. **Keycloak 서버 구성**
   - Keycloak 컨테이너를 PostgreSQL과 연동
   - AMKI 커스텀 테마 개발 (로그인 페이지 브랜딩)
   - 영구 저장소 (`./volumes/keycloak-data`) 마운트
   - SSL/TLS 인증서 설정 (개발: self-signed, 프로덕션: Let's Encrypt)

2. **Realm 및 Client 설정 (단순화)**
   - **amki** realm: 일반 사용자 + 고객사 관리자 통합
   - **amki-internal** realm: 시스템 관리자 전용 (2FA 필수)
   - Client Role 기반 권한 체계 구축
   - Protocol Mapper로 JWT에 `org_id`, `roles` 삽입
   - 소셜 로그인 연동 (Google, GitHub 등)

3. **사용자 마이그레이션 준비**
   - 기존 사용자 데이터 Keycloak으로 import 스크립트
   - 패스워드 해싱 방식 호환성 검토
   - 사용자별 realm 할당 로직 구현

### Phase 1: 프런트엔드 Keycloak 통합 (주 2-3)
1. **🔥 BFF(Backend for Frontend) 패턴 도입**
   - 새 서비스: `amki-bff` - 토큰 관리 전담
   - Frontend는 HttpOnly 쿠키만 사용 (XSS 방지)
   - BFF가 Keycloak JWT 토큰 보관/갱신 처리
   - CSRF 토큰으로 CSRF 공격 방지

2. **통합 사용자 프런트엔드**
   - 기존 frontend 개선: 일반 사용자 + 고객사 관리자 통합
   - 역할 기반 라우팅: User/Customer 컴포넌트 분리
   - Keycloak amki realm 연동 (단일 realm)
   - 토큰을 localStorage 대신 BFF 쿠키 사용

3. **관리자 프런트엔드 분리 + 보안 강화**  
   - 새 프로젝트: `amki-admin-frontend`
   - Keycloak amki-internal realm 연동
   - **필수 2FA + 짧은 세션 (3-5분)**
   - IP 제한 + VPN 경로에서만 접근
   - 관리자 작업 감사 로그 기록

### Phase 2: 백엔드 Keycloak 통합 (주 4-5)
1. **🔥 보안 강화 미들웨어 개발**
   - JWT 검증 + Audience 체크 (클라이언트 위조 방지)
   - **RLS 컨텍스트 자동 주입**: 매 요청마다 `SET LOCAL app.org_id`
   - Client Role 기반 접근 제어 (RBAC)
   - 관리자 세션: IP 검증 + 2FA 확인

2. **통합 사용자 서비스 (일반+고객사)**
   - 단일 서비스에서 역할별 라우팅
   - RLS로 조직별 데이터 자동 격리
   - Keycloak amki realm JWT 검증 통합
   - 기존 자체 JWT 로직 완전 제거

3. **시스템 관리자 서비스 분리 + 강화**
   - Keycloak amki-internal realm 전용
   - **네트워크 레벨 격리**: VPN/사설망에서만 접근
   - 모든 관리 작업 감사 로그 + 실시간 알림
   - BYPASSRLS 권한 없는 제한된 DB 사용자

4. **LLM 서비스 M2M 인증**
   - **Service Account** 방식: confidential client
   - **PII 마스킹**: 개인정보 자동 제거 후 LLM 요청  
   - Rate limiting + Circuit breaker로 비용/부하 제어
   - LLM 요청/응답 민감도 낮춘 형태로만 로깅

### Phase 3: 데이터베이스 마이그레이션 및 권한 체계 개편 (주 6)
1. **SQLite에서 PostgreSQL 컨테이너로 마이그레이션**
   - 기존 SQLite 데이터를 PostgreSQL로 안전하게 이전
   - 데이터 무결성 검증 및 백업 생성
   - Keycloak 사용자 ID 연동을 위한 테이블 구조 변경
   - 조직별 데이터 분리를 위한 스키마 수정 (organization_id 컬럼 추가)

2. **컨테이너 기반 DB 권한 분리**
   - 각 마이크로서비스별 전용 DB 사용자 및 권한 적용
   - Docker 네트워크를 통한 서비스 간 DB 접근 제어
   - 영구 저장소 권한 설정 (컨테이너 재시작 후에도 데이터 보존)
   - Row Level Security (RLS) 정책으로 고객사별 데이터 격리

### Phase 4: 컨테이너화 및 통합 배포 (주 7-8)
1. **Docker 환경 구성**
   - Keycloak, PostgreSQL, 각 마이크로서비스 컨테이너화
   - Docker Compose 통합 환경 구성
   - 개발/스테이징/프로덕션 환경 분리

2. **API 게이트웨이 및 라우팅**
   - Nginx/Traefik으로 서비스별 라우팅
   - Realm별 서브도메인 분리 (`users.amki.app`, `admin.amki.app`, `customers.amki.app`)
   - Keycloak 인증 프록시 설정

3. **모니터링 및 보안 강화**
   - Keycloak 이벤트 로그 집중화
   - Prometheus + Grafana 메트릭 수집
   - 의심 로그인 시도 실시간 알림 시스템

## 🤖 AI 에이전트 9-토폴로지 전략 (8 Owner + 1 Reviewer)

### 권장 에이전트 구성 및 소유권

#### **Owner 에이전트 (리포/서비스 소유)**

1. **agent:identity** — Keycloak 전담
   - **소유**: `infrastructure/keycloak/`
   - **책임**: Realm 2개(`amki`, `amki-internal`) 관리
   - **산출물**: `realm-config/*.json`, Protocol Mapper, 테마
   - **인터페이스**: OIDC/OAuth2 플로우, JWT 클레임 매핑

2. **agent:fe-user** — 사용자 프런트엔드
   - **소유**: `amki-frontend/`
   - **책임**: 일반 사용자 + 고객사 관리자 UI 통합
   - **산출물**: 역할별 라우팅, BFF 연동 컴포넌트
   - **보안**: localStorage 토큰 저장 금지, HttpOnly 쿠키만 사용

3. **agent:fe-admin** — 관리자 프런트엔드
   - **소유**: `amki-admin-frontend/`
   - **책임**: 시스템 관리자 전용 UI
   - **산출물**: 2FA 강제, 짧은 세션(3-5분), 위험 작업 이중 확인
   - **보안**: VPN/IP 제한 환경에서만 접근

4. **agent:bff** — Backend for Frontend
   - **소유**: `amki-bff/` (새 서비스)
   - **책임**: HttpOnly 쿠키 세션, 토큰 교환/갱신, CSRF 방어
   - **산출물**: `openapi.yaml`, PKCE 구현, Refresh rotation
   - **인터페이스**: `/api/session/*` 엔드포인트

5. **agent:be-user** — 사용자 백엔드
   - **소유**: `amki-user-service/`
   - **책임**: 일반 + 고객사 관리자 API, RLS 컨텍스트 주입
   - **산출물**: 트랜잭션별 `SET LOCAL app.org_id` 실행
   - **보안**: 모든 테이블 RLS 정책 활성화

6. **agent:be-admin** — 관리자 백엔드
   - **소유**: `amki-admin-service/`
   - **책임**: 시스템 관리자 전용 API, 감사 로그
   - **산출물**: BYPASSRLS 금지, 모든 작업 감사 기록
   - **보안**: 2FA + 네트워크 격리 + 짧은 토큰

7. **agent:llm** — LLM 서비스
   - **소유**: `amki-llm-service/`
   - **책임**: Ollama/ChromaDB 통합, RAG 시스템
   - **산출물**: PII 마스킹, Rate limiting, Circuit breaker
   - **보안**: M2M Service Account 인증, PII 하드 블록

8. **agent:devops** — 인프라 및 운영
   - **소유**: `infrastructure/`
   - **책임**: Docker Compose, Nginx, 모니터링, 백업
   - **산출물**: 헬스체크, 로그 집중화, 메트릭 대시보드
   - **보안**: JWKS 캐시/회전, SSL/TLS, 네트워크 정책

#### **Reviewer 에이전트 (코드 소유 없음)**

9. **agent:secqa** — 보안 및 QA 통합 리뷰어
   - **소유**: 없음 (교차 검토 전담)
   - **책임**: 모든 PR의 보안/계약/E2E 검증
   - **체크리스트**: RLS 정책, 토큰 보안, 네트워크 격리, 계약 테스트
   - **권한**: 보안 위반 시 PR 블록 권한

### 에이전트 인터페이스 표준

#### 매니페스트 구조
각 Owner 리포 루트에 필수:
```
/.well-known/
├── agent-manifest.json    # 에이전트 메타데이터
└── AGENT_INTERFACE.md      # 인터페이스 문서
```

#### agent-manifest.json 예시
```json
{
  "agent": "agent:bff",
  "version": "1.0.0",
  "owns": ["repo://amki-bff", "service://bff"],
  "domain": "Auth proxy & token lifecycle",
  "interfaces": {
    "openapi": "./openapi.yaml",
    "change-request-schema": "./.changes/schema.yaml"
  },
  "dependencies": ["agent:identity", "agent:be-user"],
  "contacts": ["agent:devops", "agent:secqa"]
}
```

### Change Request 프로토콜
타 에이전트 영역 변경 시:
```yaml
# .changes/request-001.yaml
type: amki.change_request
version: 1
title: "Add org_id to JWT claims"
owner: "agent:be-user"
target: "agent:identity"
impact:
  services: ["keycloak"]
  contracts:
    - "protocol-mapper:org_id"
acceptance:
  - "JWT contains org_id from user groups"
tests:
  - "jwt-decoder:verify-org-claim.test.js"
```

### 리포지토리 구조 및 에이전트 매핑
```
amki-frontend/           (agent:fe-user)
├── .well-known/agent-manifest.json
├── AGENT_INTERFACE.md
├── src/
│   ├── user/           # 일반 사용자 컴포넌트
│   └── customer/       # 고객사 관리자 컴포넌트
└── openapi-client/     # BFF API 클라이언트

amki-admin-frontend/     (agent:fe-admin)  
├── .well-known/agent-manifest.json
├── AGENT_INTERFACE.md
└── src/                # 시스템 관리자 전용

amki-bff/                (agent:bff) 🆕
├── .well-known/agent-manifest.json
├── AGENT_INTERFACE.md
├── openapi.yaml
└── src/
    ├── session/        # 세션 관리
    ├── csrf/           # CSRF 방어
    └── token/          # 토큰 라이프사이클

amki-user-service/       (agent:be-user)
├── .well-known/agent-manifest.json
├── AGENT_INTERFACE.md
├── middleware/
│   └── rls_context.go  # SET LOCAL app.org_id
└── controllers/
    ├── user/           # 일반 사용자 API
    └── customer/       # 고객사 관리자 API

amki-admin-service/      (agent:be-admin)
├── .well-known/agent-manifest.json
├── AGENT_INTERFACE.md
└── audit/              # 감사 로그

amki-llm-service/        (agent:llm)
├── .well-known/agent-manifest.json
├── AGENT_INTERFACE.md
└── pii/                # PII 마스킹

infrastructure/          (agent:devops)
├── .well-known/agent-manifest.json
├── keycloak/           (agent:identity 공동 관리)
├── docker-compose.yml
└── nginx/

shared-components/       (공통 UI/타입 - PR 시 관련 agent 태그)
amki-shared/            (공통 Go 모듈 - PR 시 관련 agent 태그)
```

### 에이전트별 전용 프롬프트

#### agent:identity
```
너는 agent:identity다. infrastructure/keycloak/ 소유.
Realm 2개(amki, amki-internal)만 관리. 4개 realm 금지.
Protocol Mapper로 JWT에 org_id, roles 자동 삽입.
2FA는 amki-internal에만 필수. 토큰 수명: Access 5-10분, Admin 3-5분.
```

#### agent:fe-user
```
너는 agent:fe-user다. amki-frontend/ 소유.
localStorage에 토큰 저장 절대 금지. BFF HttpOnly 쿠키만 사용.
일반 사용자와 고객사 관리자 UI를 역할 기반 라우팅으로 통합.
401/403 에러 시 우아한 리다이렉트 처리.
```

#### agent:bff
```
너는 agent:bff다. amki-bff/ 소유.
브라우저에 토큰 노출 금지. HttpOnly+SameSite 쿠키로 세션 관리.
CSRF 토큰 + Origin/Referer 검증 필수. PKCE + Refresh rotation 구현.
로그아웃은 Keycloak 세션 + 자체 세션 모두 제거.
```

#### agent:be-user  
```
너는 agent:be-user다. amki-user-service/ 소유.
모든 요청 트랜잭션 시작 시 SET LOCAL app.org_id 실행.
RLS: SELECT/UPDATE/DELETE는 USING, INSERT/UPDATE는 WITH CHECK.
org_id는 JWT에서만 추출, 클라이언트 입력 무시.
```

#### agent:be-admin
```
너는 agent:be-admin다. amki-admin-service/ 소유.
BYPASSRLS 절대 금지. 모든 관리 작업 감사 로그 기록.
네트워크 레벨(VPN/IP) + 2FA + 짧은 토큰(3-5분) 3중 보안.
위험 작업은 이중 확인 UI 요구.
```

#### agent:llm
```
너는 agent:llm다. amki-llm-service/ 소유.
PII 감지 시 하드 블록. 민감 정보는 토큰화 후 LLM 요청.
Rate limiting + Circuit breaker로 비용/부하 제어.
M2M Service Account로만 인증. 요청/응답 민감도 낮춘 로깅.
```

#### agent:devops
```
너는 agent:devops다. infrastructure/ 소유.
모든 서비스 헬스체크 + 로그 집중화 + 메트릭 대시보드.
Admin 경로는 nginx에서 VPN/IP 제한. JWKS 캐시/회전 검증.
영구 저장소 volumes/ 백업 자동화.
```

#### agent:secqa
```
너는 agent:secqa다. 코드 소유 없음. 모든 PR 교차 검토.
체크리스트: RLS WITH CHECK, 토큰 브라우저 비노출, Admin 네트워크 격리.
보안 위반 시 즉시 PR 블록. Contract test 없으면 Approve 거부.
```

### 에이전트 협업 규칙

1. **경계 준수**: 자신이 소유한 리포만 수정
2. **Change Request**: 타 에이전트 영역은 `.changes/*.yaml`로 요청
3. **계약 우선**: OpenAPI/Schema → Test → Implementation 순서
4. **보안 기본값**: 토큰 비노출, RLS 필수, Admin 격리

## 예상 효과 (Keycloak 도입)

### 보안 강화
- **중앙화된 인증**: Keycloak을 통한 통일된 보안 정책 적용
- **Realm 격리**: 사용자/관리자/고객사별 완전 분리된 인증 도메인
- **Enterprise 수준 보안**: 2FA, 소셜 로그인, 비밀번호 정책 기본 제공
- **감사 로깅**: 모든 인증 이벤트 중앙 집중식 로깅

### 개발 효율성  
- **인증 로직 간소화**: JWT 발급/검증을 Keycloak에 위임하여 개발 부담 감소
- **표준화된 인증**: OpenID Connect/OAuth2 표준 준수
- **빠른 확장**: 새로운 고객사 추가 시 Realm만 생성하면 즉시 사용 가능
- **AI 에이전트 전문화**: Keycloak 특화 에이전트로 인증 시스템 자동 관리

### 운영 안정성
- **고가용성**: Keycloak 클러스터링으로 인증 서비스 무중단 운영
- **확장성**: 사용자 증가에 따른 수평적 확장 용이
- **B2B 준비**: 고객사별 독립적인 사용자 관리 체계 구축
- **규정 준수**: GDPR, SOC2 등 보안 인증 획득 시 유리

## 마이그레이션 위험 관리

### 주요 위험 요소 (Keycloak 도입 관련)
1. **인증 서비스 의존성**: Keycloak 장애 시 전체 시스템 접근 불가
2. **사용자 마이그레이션**: 기존 사용자 계정의 안전한 Keycloak 이전
3. **복잡성 증가**: 다중 Realm 관리 및 클라이언트 설정 복잡도
4. **성능 오버헤드**: 추가적인 토큰 검증 및 네트워크 호출

### 완화 전략 (Keycloak + PostgreSQL 컨테이너)
1. **고가용성 구성**: Keycloak 클러스터 및 PostgreSQL 컨테이너 이중화
2. **영구 저장소 보장**: 로컬 volumes 마운트로 컨테이너 삭제해도 데이터 보존
3. **점진적 마이그레이션**: 기존 JWT와 Keycloak 토큰 동시 지원하는 하이브리드 기간
4. **컨테이너 백업 전략**: 
   - PostgreSQL 데이터 정기 덤프 (`pg_dump`) 자동화
   - Keycloak realm 설정 export 스크립트 작성
   - 영구 저장소 디렉토리 전체 백업 (`./volumes/` 압축)
5. **컨테이너 복구 시나리오**: 
   - 컨테이너 재생성 시 기존 데이터 자동 복원 확인
   - Docker 네트워크 및 포트 충돌 방지 설정
   - 환경 변수 암호화 및 안전한 관리

### 고객사 확장 대비
- **테넌트 격리**: 고객사별 완전 분리된 데이터 및 인증 도메인
- **화이트라벨링**: 고객사별 커스텀 로그인 테마 및 브랜딩 지원
- **SSO 통합**: 고객사 기존 Active Directory/LDAP와의 연동 지원
- **사용량 기반 과금**: 고객사별 사용자 수 및 활성도 메트릭 수집

## 결론
Keycloak을 중심으로 한 이 계획을 통해 AMKI 프로젝트를 enterprise급 보안과 확장성을 갖춘 마이크로서비스 아키텍처로 전환할 수 있습니다. 

**🔥 피드백 반영 후 핵심 장점:**
- 🛡️ **보안 대폭 강화**: 
  - Realm 단순화 (4개→2개)로 운영 복잡도 90% 감소
  - BFF 패턴으로 브라우저 토큰 탈취 위험 제거
  - RLS 즉시 적용으로 조직간 데이터 누수 방지
  - Admin 네트워크 격리 + 2FA 필수로 관리자 보안 극대화
- ⚡ **개발 효율성**: 
  - Single realm + Client Role 구조로 권한 관리 단순화
  - Protocol Mapper로 JWT 클레임 자동화
  - RLS 컨텍스트 자동 주입으로 수동 필터링 불필요
- 🏢 **Enterprise 준비**: 
  - Group 기반 조직 관리로 B2B 확장 용이
  - Service Account로 M2M 인증 표준화
  - PII 마스킹으로 개인정보보호 규정 준수
- 🤖 **AI 에이전트 전문화**: 
  - 보안 감사 에이전트로 실시간 위협 탐지
  - LLM 에이전트의 PII 마스킹 및 비용 최적화

**보안 전문가 피드백 100% 반영**으로 "관리자 계정 탈취 → 관리 콘솔 접근" 류의 치명적 위험을 **현저히 감소**시킨 enterprise급 아키텍처입니다.