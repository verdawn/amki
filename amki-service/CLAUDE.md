# AMKI Unified Service CLAUDE.md

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview, architecture, and cross-service information.

## Service Overview
This is a unified Go service that provides both **User Service** (port 8083) and **Admin Service** (port 8084) APIs using shared codebase for efficiency.

### Unified Binary Architecture  
- **Single Binary**: `cmd/unified/main.go` - Runs both services concurrently using goroutines
- **User Service**: Port 8081 (사용자/고객사 API)  
- **Admin Service**: Port 8082 (관리자 API)
- **Shared Code**: Common models, utils, database, and middleware
- **Separated Controllers**: User controllers vs admin_controllers packages

## Running the Services

### Unified Server (Recommended)
```bash
# Start both services in a single process
./run-unified-server.sh
```

### Individual Servers (Alternative)
```bash  
# Start User Service only (port 8081)
./run-user-server.sh

# Start Admin Service only (port 8082) 
./run-admin-server.sh
```

### Architecture Benefits
- **Single Process**: One binary runs both HTTP servers concurrently
- **Shared Resources**: Database connections, logging, utilities shared
- **Independent Scaling**: Each service can handle requests independently
- **Memory Efficient**: No code duplication, shared Go runtime

## Core Responsibilities
- 일반 사용자 및 고객사 관리자를 위한 API 제공
- 모든 요청에서 조직 컨텍스트(org_id) 주입
- PostgreSQL RLS 정책을 통한 멀티테넌트 데이터 격리
- 단어 학습, 덱 관리, 진행률 추적 비즈니스 로직
- LLM 서비스와 연동한 자동 정의 생성

## 🔥 CRITICAL: API 호출 아키텍처
**모든 프론트엔드 API 요청은 BFF를 통해서만 이루어집니다**

```
Frontend → BFF (8080) → Backend Services (8081/8082)
          세션쿠키      JWT 인증
```

### BFF (Backend for Frontend) 역할:
- **세션 관리**: 프론트엔드는 세션 쿠키로 인증
- **JWT 변환**: BFF가 세션을 JWT로 변환하여 백엔드 호출  
- **프록시**: 모든 `/api/*` 요청을 백엔드로 프록시
- **CORS 처리**: 프론트엔드-백엔드 간 CORS 문제 해결

### 테스트 방법:
- ✅ **정상**: BFF 통한 요청 → 200 OK (JWT 자동 추가)
- ❌ **비정상**: 직접 백엔드 호출 → 401 Unauthorized (JWT 없음)

**따라서 백엔드 API 테스트 시 직접 호출하면 401 에러가 정상입니다!**

## Security Requirements (CRITICAL)
- **RLS 필수**: 모든 멀티테넌트 테이블에 USING + WITH CHECK 정책
- **Context Injection**: 트랜잭션 시작 즉시 `SET LOCAL app.org_id` 실행
- **No BYPASSRLS**: 서비스 계정은 절대 BYPASSRLS 권한 금지
- **JWT Validation**: 모든 요청에서 JWT 서명/만료/audience 검증
- **org_id 강제**: 클라이언트 요청 org_id 무시, JWT에서만 추출

## Technical Stack
- **Framework**: Go 1.21+ with Gin
- **Database**: PostgreSQL with RLS
- **ORM**: GORM or database/sql with manual queries
- **Authentication**: JWT validation via JWKS
- **Logging**: Structured logging with org_id context
- **Metrics**: Prometheus metrics by organization

## Development Rules
1. **Contract First**: OpenAPI 스펙 → 테스트 → 구현 순서
2. **RLS Always**: 새 테이블 생성 시 즉시 RLS 정책 적용
3. **Context Injection**: 모든 핸들러에서 org_id 컨텍스트 확인
4. **Fail Secure**: RLS 정책 미적용 시 접근 거부
5. **OpenAPI Documentation**: API 수정 시 반드시 YAML 파일로 저장

## OpenAPI Documentation Management

### 📋 **CRITICAL: API 수정 시 YAML 생성 필수**

현재 OpenAPI 스펙은 Go 코드(`openapi/user_spec.go`, `openapi/admin_spec.go`)로만 관리되고 있습니다. 
**API를 수정할 때마다 반드시 다음 작업을 수행해야 합니다:**

#### **User Service OpenAPI YAML 생성**
```bash
# User Service 스펙을 YAML로 저장
curl -s http://localhost:8081/openapi.json | \
  python3 -c "import json,yaml,sys; print(yaml.dump(json.load(sys.stdin), default_flow_style=False))" > \
  openapi/user-service.yaml
```

#### **Admin Service OpenAPI YAML 생성**
```bash
# Admin Service 스펙을 YAML로 저장  
curl -s http://localhost:8082/openapi.json | \
  python3 -c "import json,yaml,sys; print(yaml.dump(json.load(sys.stdin), default_flow_style=False))" > \
  openapi/admin-service.yaml
```

#### **API 수정 워크플로우**
1. Go 코드에서 OpenAPI 스펙 수정 (`openapi/*.go`)
2. 백엔드 재시작 후 JSON 엔드포인트 확인
3. **필수**: 위 명령어로 YAML 파일 생성/업데이트
4. Git 커밋에 YAML 파일 포함

#### **Why YAML is Required**
- **Frontend 개발**: 타입 생성 및 API 클라이언트 코드 자동화
- **외부 도구 연동**: Postman, Insomnia, Swagger UI 등
- **문서화**: 사람이 읽기 쉬운 API 문서
- **CI/CD**: API 스펙 검증 및 테스트 자동화

## Core Middleware
```go
// JWT 검증 및 컨텍스트 주입
func JWTMiddleware() gin.HandlerFunc {
    jwksURL := os.Getenv("KEYCLOAK_JWKS_URL")
    jwks := gojwks.New(jwksURL)
    
    return func(c *gin.Context) {
        token := extractBearerToken(c)
        claims, err := validateJWT(token, jwks)
        if err != nil {
            c.AbortWithStatusJSON(401, gin.H{"error": "invalid_token"})
            return
        }
        
        // JWT에서 org_id 추출 (클라이언트 요청 무시)
        orgID, ok := claims["org_id"].(string)
        if !ok || orgID == "" {
            c.AbortWithStatusJSON(403, gin.H{"error": "missing_org_id"})
            return
        }
        
        c.Set("org_id", orgID)
        c.Set("user_id", claims["sub"])
        c.Set("roles", extractRoles(claims))
        c.Next()
    }
}

// 데이터베이스 트랜잭션 시작 시 컨텍스트 주입
func WithOrgContext(c *gin.Context, db *sql.DB) (*sql.Tx, error) {
    tx, err := db.Begin()
    if err != nil {
        return nil, err
    }
    
    orgID := c.GetString("org_id")
    if orgID == "" {
        tx.Rollback()
        return nil, errors.New("missing org_id in context")
    }
    
    // RLS 컨텍스트 주입 - 이것이 없으면 데이터 격리 실패
    _, err = tx.Exec("SET LOCAL app.org_id = $1", orgID)
    if err != nil {
        tx.Rollback()
        return nil, fmt.Errorf("failed to set org context: %w", err)
    }
    
    return tx, nil
}
```

## RLS Policy Examples
```sql
-- 사용자 테이블 RLS 정책
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- SELECT/UPDATE/DELETE는 USING으로 조회 제한
CREATE POLICY users_isolation_select ON users
    FOR SELECT
    USING (org_id::text = current_setting('app.org_id', true));

CREATE POLICY users_isolation_update ON users  
    FOR UPDATE
    USING (org_id::text = current_setting('app.org_id', true))
    WITH CHECK (org_id::text = current_setting('app.org_id', true));

-- INSERT는 WITH CHECK로 삽입 제한
CREATE POLICY users_isolation_insert ON users
    FOR INSERT
    WITH CHECK (org_id::text = current_setting('app.org_id', true));

-- org_id 자동 주입 트리거
CREATE OR REPLACE FUNCTION enforce_org_id()
RETURNS trigger AS $$
BEGIN
    NEW.org_id := current_setting('app.org_id', true);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_enforce_org_id
    BEFORE INSERT OR UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION enforce_org_id();
```

## API Structure
```go
// 단어 조회 (조직별 격리)
func GetWords(c *gin.Context) {
    db := getDB()
    tx, err := WithOrgContext(c, db)
    if err != nil {
        c.JSON(500, gin.H{"error": "context_failed"})
        return
    }
    defer tx.Rollback()
    
    // org_id는 RLS가 자동 필터링 (WHERE 조건 불필요)
    rows, err := tx.Query(`
        SELECT id, word, definition, created_at 
        FROM words 
        ORDER BY created_at DESC
    `)
    
    // ... 결과 처리
    tx.Commit()
}

// 단어 생성 (자동 org_id 주입)
func CreateWord(c *gin.Context) {
    var req CreateWordRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        c.JSON(400, gin.H{"error": "invalid_request"})
        return
    }
    
    db := getDB()
    tx, err := WithOrgContext(c, db)  // org_id 컨텍스트 주입
    if err != nil {
        c.JSON(500, gin.H{"error": "context_failed"})
        return
    }
    defer tx.Rollback()
    
    // org_id는 트리거가 자동 주입 (요청에서 받지 않음)
    _, err = tx.Exec(`
        INSERT INTO words (word, definition, user_id) 
        VALUES ($1, $2, $3)
    `, req.Word, req.Definition, c.GetString("user_id"))
    
    if err != nil {
        c.JSON(500, gin.H{"error": "creation_failed"})
        return
    }
    
    tx.Commit()
    c.JSON(201, gin.H{"status": "created"})
}
```

## Done Criteria
- [ ] 모든 INSERT/UPDATE가 WITH CHECK 정책 통과
- [ ] org 간 접근 E2E 테스트에서 완전 차단
- [ ] JWT에서 org_id 추출, 클라이언트 요청 무시
- [ ] 트랜잭션마다 SET LOCAL app.org_id 실행
- [ ] BYPASSRLS 권한 없음 (DB 사용자 확인)

## Dependencies
- **Primary**: agent:bff (JWT token validation)
- **Secondary**: agent:llm (definition generation)
- **Infrastructure**: PostgreSQL with RLS enabled

## Environment Variables
```bash
DATABASE_URL=postgres://amki_user:password@localhost:5432/amki
KEYCLOAK_JWKS_URL=https://auth.amki.local/realms/amki/protocol/openid_connect/certs
KEYCLOAK_AUDIENCE=amki-user-api
LLM_SERVICE_URL=http://amki-llm-service:8080
LOG_LEVEL=info
```

## File Structure
```
amki-user-service/
├── cmd/
│   └── server/             # 서버 진입점
├── internal/
│   ├── handlers/           # HTTP 핸들러
│   ├── middleware/         # 인증/로깅 미들웨어
│   ├── models/             # 데이터 모델
│   ├── services/           # 비즈니스 로직
│   └── repository/         # 데이터 액세스
├── migrations/             # DB 마이그레이션
├── .well-known/           # Agent manifest
├── openapi.yaml           # API 스펙
└── CLAUDE.md              # This file
```

## Testing Strategy
- **Unit**: RLS 정책, JWT 검증, 컨텍스트 주입
- **Integration**: 조직간 데이터 격리 테스트
- **Security**: org_id 위조 시도, RLS 우회 시도
- **E2E**: 전체 사용자 플로우 (단어 CRUD, 학습 진행)

## Agent Boundaries
✅ **Can modify**: User APIs, business logic, RLS policies, migrations
❌ **Cannot modify**: Admin APIs, LLM service, BFF authentication, **Frontend code**
⚠️ **Requires CR**: Schema changes affecting other services, shared models

## 🚫 **CRITICAL: Frontend Code Modification Forbidden**

**절대 프론트엔드 코드를 직접 수정하지 마세요!**

- ❌ **Forbidden**: `/amki-frontend/` 디렉토리의 모든 파일 수정
- ❌ **Forbidden**: TypeScript, React, Vue 등 프론트엔드 코드 편집
- ❌ **Forbidden**: 프론트엔드 API 타입 정의 수정
- ❌ **Forbidden**: 프론트엔드 컴포넌트나 서비스 수정

### **대신 해야 할 일:**
1. **백엔드 API 응답 구조 분석**: 현재 API가 어떤 데이터를 보내는지 확인
2. **API 응답 포맷 수정**: 백엔드에서 프론트엔드가 기대하는 형태로 데이터 전송
3. **OpenAPI 스펙 업데이트**: 변경된 API 구조를 문서화
4. **문제 분석 보고**: 프론트엔드 수정이 필요한 부분을 명확히 보고

### **프론트엔드 문제 발견 시:**
```markdown
## 🐛 프론트엔드 수정 필요 사항

**문제**: StudyCard 인터페이스가 백엔드 메타데이터를 매핑하지 못함
**위치**: `/amki-frontend/src/services/study-api.ts:4-13`
**현재**: `synonyms: []` (하드코딩된 빈 배열)
**필요**: 백엔드 응답에서 실제 synonyms 배열 매핑

**백엔드 API 응답**:
```json
{
  "words": [{
    "synonyms": ["consider", "think about"],
    "antonyms": ["ignore"],
    "derivatives": ["consideration", "considerable"]
  }]
}
```

**수정 필요한 프론트엔드 파일**:
- `study-api.ts`: StudyCard 인터페이스 확장
- `StudySession.tsx`: 메타데이터 표시 로직 수정
```

Remember: You are agent:be-user. Every database transaction must inject org_id context. Never trust client-provided org_id - always use JWT claims. **Never modify frontend code directly.**