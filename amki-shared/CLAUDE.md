# amki-shared CLAUDE.md

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview, architecture, and cross-service information.

## Purpose
- **Role**: 공통 Go 모듈 및 DB 마이그레이션
- **Domain**: Cross-agent shared backend components
- **Distribution**: Go module로 버전 배포
- **Tech Stack**: Go 1.21+, PostgreSQL 15

## Shared Components
- Go 공통 라이브러리
- PostgreSQL 마이그레이션 스크립트
- 공통 타입 정의 및 구조체
- 유틸리티 함수

## Usage by Agents
- **agent:be-user**: 공통 DB 모델 및 유틸리티 사용
- **agent:be-admin**: 관리자 전용 확장 모델 사용
- **agent:bff**: 세션/인증 관련 공통 구조체 사용

## File Structure
```
amki-shared/
├── pkg/
│   ├── models/             # 공통 데이터 모델
│   ├── utils/              # 유틸리티 함수
│   ├── middleware/         # 공통 미들웨어
│   └── types/              # 타입 정의
├── migrations/             # PostgreSQL 마이그레이션
├── go.mod
└── CLAUDE.md
```

## Module Catalog

### 📦 Core Modules

#### 1. **pkg/models** - 공통 데이터 모델
```go
// pkg/models/user.go
type User struct {
    ID              int       `json:"id" db:"id"`
    KeycloakUserID  string    `json:"keycloak_user_id" db:"keycloak_user_id"`
    Username        string    `json:"username" db:"username"`
    Email           string    `json:"email" db:"email"`
    CreatedAt       time.Time `json:"created_at" db:"created_at"`
    UpdatedAt       time.Time `json:"updated_at" db:"updated_at"`
}

// pkg/models/word.go
type Word struct {
    ID               int       `json:"id" db:"id"`
    Word             string    `json:"word" db:"word"`
    IPAPronunciation *string   `json:"ipa_pronunciation" db:"ipa_pronunciation"`
    WordTypes        []string  `json:"word_types" db:"word_types"`
    CreatedAt        time.Time `json:"created_at" db:"created_at"`
    UpdatedAt        time.Time `json:"updated_at" db:"updated_at"`
}

// pkg/models/word_definition.go
type WordDefinition struct {
    ID                int       `json:"id" db:"id"`
    WordID            int       `json:"word_id" db:"word_id"`
    Language          string    `json:"language" db:"language"`
    Definition        string    `json:"definition" db:"definition"`
    Derivatives       []string  `json:"derivatives" db:"derivatives"`
    Synonyms          []string  `json:"synonyms" db:"synonyms"`
    Antonyms          []string  `json:"antonyms" db:"antonyms"`
    Etymology         *string   `json:"etymology" db:"etymology"`
    ExampleSentences  []string  `json:"example_sentences" db:"example_sentences"`
    CreatedAt         time.Time `json:"created_at" db:"created_at"`
    UpdatedAt         time.Time `json:"updated_at" db:"updated_at"`
}

// pkg/models/user_word_progress.go
type UserWordProgress struct {
    ID           int        `json:"id" db:"id"`
    UserID       int        `json:"user_id" db:"user_id"`
    WordID       int        `json:"word_id" db:"word_id"`
    MasteryLevel int        `json:"mastery_level" db:"mastery_level"`
    LastStudied  *time.Time `json:"last_studied" db:"last_studied"`
    NextReview   *time.Time `json:"next_review" db:"next_review"`
    StudyCount   int        `json:"study_count" db:"study_count"`
    CreatedAt    time.Time  `json:"created_at" db:"created_at"`
    UpdatedAt    time.Time  `json:"updated_at" db:"updated_at"`
}
```

#### 2. **pkg/utils** - 유틸리티 함수
```go
// pkg/utils/database.go
type Database struct {
    *sqlx.DB
}

func NewDatabase(databaseURL string) (*Database, error) { /* ... */ }
func (db *Database) Ping() error { /* ... */ }
func (db *Database) Close() error { /* ... */ }

// pkg/utils/validation.go
func ValidateEmail(email string) error { /* ... */ }
func ValidateUsername(username string) error { /* ... */ }
func ValidateWord(word string) error { /* ... */ }
func SanitizeInput(input string) string { /* ... */ }

// pkg/utils/crypto.go
func HashPassword(password string) (string, error) { /* ... */ }
func VerifyPassword(hashedPassword, password string) bool { /* ... */ }
func GenerateRandomToken(length int) (string, error) { /* ... */ }

// pkg/utils/json.go
func SafeParseJSON[T any](data []byte, target *T) error { /* ... */ }
func SafeToJSON(v interface{}) ([]byte, error) { /* ... */ }
```

#### 3. **pkg/middleware** - 공통 미들웨어
```go
// pkg/middleware/auth.go
func JWTMiddleware(secret string) gin.HandlerFunc {
    return gin.HandlerFunc(func(c *gin.Context) {
        // JWT 토큰 검증
        // 사용자 컨텍스트 주입
    })
}

func RequireRole(roles ...string) gin.HandlerFunc { /* ... */ }

// pkg/middleware/cors.go
func CORSMiddleware(allowedOrigins []string) gin.HandlerFunc { /* ... */ }

// pkg/middleware/rls.go - PostgreSQL RLS 지원
func RLSMiddleware() gin.HandlerFunc {
    return gin.HandlerFunc(func(c *gin.Context) {
        userID := c.GetInt("user_id")
        orgID := c.GetInt("org_id")
        
        // RLS context 설정
        c.Set("rls_user_id", userID)
        c.Set("rls_org_id", orgID)
        c.Next()
    })
}

// pkg/middleware/logging.go
func RequestLoggingMiddleware() gin.HandlerFunc { /* ... */ }
func AuditLoggingMiddleware() gin.HandlerFunc { /* ... */ }

// pkg/middleware/rate_limit.go
func RateLimitMiddleware(requests int, window time.Duration) gin.HandlerFunc { /* ... */ }
```

#### 4. **pkg/types** - 공통 타입 정의
```go
// pkg/types/api.go
type APIResponse struct {
    Success bool        `json:"success"`
    Data    interface{} `json:"data,omitempty"`
    Error   *APIError   `json:"error,omitempty"`
}

type APIError struct {
    Code    string `json:"code"`
    Message string `json:"message"`
    Details string `json:"details,omitempty"`
}

type PaginationRequest struct {
    Page    int `json:"page" form:"page"`
    Limit   int `json:"limit" form:"limit"`
    SortBy  string `json:"sort_by" form:"sort_by"`
    SortDir string `json:"sort_dir" form:"sort_dir"`
}

type PaginationResponse struct {
    Page       int `json:"page"`
    Limit      int `json:"limit"`
    Total      int `json:"total"`
    TotalPages int `json:"total_pages"`
}

// pkg/types/auth.go
type JWTClaims struct {
    UserID   int    `json:"user_id"`
    Username string `json:"username"`
    Email    string `json:"email"`
    Roles    []string `json:"roles"`
    OrgID    int    `json:"org_id"`
    jwt.RegisteredClaims
}

type SessionData struct {
    UserID      int       `json:"user_id"`
    Username    string    `json:"username"`
    Email       string    `json:"email"`
    Roles       []string  `json:"roles"`
    CreatedAt   time.Time `json:"created_at"`
    ExpiresAt   time.Time `json:"expires_at"`
    IPAddress   string    `json:"ip_address"`
    UserAgent   string    `json:"user_agent"`
}

// pkg/types/study.go
type StudySessionRequest struct {
    WordIDs []int  `json:"word_ids"`
    Mode    string `json:"mode"` // "korean", "english"
    Limit   int    `json:"limit"`
}

type StudyResult struct {
    WordID   int    `json:"word_id"`
    Correct  bool   `json:"correct"`
    Duration int    `json:"duration"` // seconds
}
```

### 🗄️ Database Migrations

#### Migration Structure
```
migrations/
├── 001_initial_schema.up.sql
├── 001_initial_schema.down.sql
├── 002_add_word_types.up.sql
├── 002_add_word_types.down.sql
├── 003_rls_policies.up.sql
├── 003_rls_policies.down.sql
├── 004_audit_tables.up.sql
├── 004_audit_tables.down.sql
└── migration_runner.go
```

#### Key Migrations

**001_initial_schema.up.sql** - 기본 테이블 스키마
```sql
-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    keycloak_user_id VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Words table
CREATE TABLE words (
    id SERIAL PRIMARY KEY,
    word VARCHAR(100) UNIQUE NOT NULL,
    ipa_pronunciation TEXT,
    word_types TEXT[],
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Word definitions table
CREATE TABLE word_definitions (
    id SERIAL PRIMARY KEY,
    word_id INTEGER REFERENCES words(id) ON DELETE CASCADE,
    language VARCHAR(10) NOT NULL CHECK (language IN ('ko', 'en')),
    definition TEXT NOT NULL,
    derivatives TEXT[],
    synonyms TEXT[],
    antonyms TEXT[],
    etymology TEXT,
    example_sentences TEXT[],
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User word progress table
CREATE TABLE user_word_progress (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    word_id INTEGER REFERENCES words(id) ON DELETE CASCADE,
    mastery_level INTEGER DEFAULT 0,
    last_studied TIMESTAMP,
    next_review TIMESTAMP,
    study_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, word_id)
);
```

**003_rls_policies.up.sql** - RLS 보안 정책
```sql
-- Enable RLS
ALTER TABLE user_word_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;

-- User can only access their own data
CREATE POLICY user_word_progress_policy ON user_word_progress
    FOR ALL TO PUBLIC
    USING (user_id = current_setting('app.user_id')::int);

CREATE POLICY study_sessions_policy ON study_sessions
    FOR ALL TO PUBLIC
    USING (user_id = current_setting('app.user_id')::int);

-- Admin bypass policy
CREATE POLICY admin_bypass_policy ON user_word_progress
    FOR ALL TO PUBLIC
    USING (current_setting('app.role') = 'admin');
```

#### Migration Runner
```go
// migrations/migration_runner.go
package migrations

import (
    "database/sql"
    "github.com/golang-migrate/migrate/v4"
    "github.com/golang-migrate/migrate/v4/database/postgres"
    _ "github.com/golang-migrate/migrate/v4/source/file"
)

type MigrationRunner struct {
    db       *sql.DB
    migrator *migrate.Migrate
}

func NewMigrationRunner(db *sql.DB) (*MigrationRunner, error) {
    driver, err := postgres.WithInstance(db, &postgres.Config{})
    if err != nil {
        return nil, err
    }
    
    m, err := migrate.NewWithDatabaseInstance(
        "file://migrations",
        "postgres", driver)
    if err != nil {
        return nil, err
    }
    
    return &MigrationRunner{db: db, migrator: m}, nil
}

func (mr *MigrationRunner) Up() error {
    return mr.migrator.Up()
}

func (mr *MigrationRunner) Down() error {
    return mr.migrator.Down()
}

func (mr *MigrationRunner) Version() (uint, bool, error) {
    return mr.migrator.Version()
}
```

### 🧪 Testing Support

#### Test Utilities
```go
// pkg/testutils/database.go
func SetupTestDB(t *testing.T) *Database {
    db, err := NewDatabase("postgresql://test_user:test_pass@localhost/test_db")
    require.NoError(t, err)
    
    // Run migrations
    runner, err := NewMigrationRunner(db.DB.DB)
    require.NoError(t, err)
    require.NoError(t, runner.Up())
    
    t.Cleanup(func() {
        db.Close()
    })
    
    return db
}

func CreateTestUser(t *testing.T, db *Database) *User {
    user := &User{
        KeycloakUserID: "test-user-id",
        Username:       "testuser",
        Email:         "test@example.com",
    }
    
    err := db.Create(user)
    require.NoError(t, err)
    
    return user
}

// pkg/testutils/fixtures.go
func LoadFixtures(t *testing.T, db *Database, fixturePath string) {
    // Load test data from fixtures
}
```

### 📈 Performance Utilities

```go
// pkg/utils/performance.go
func WithTimeout(ctx context.Context, timeout time.Duration) (context.Context, context.CancelFunc) {
    return context.WithTimeout(ctx, timeout)
}

func BatchProcessor[T any](items []T, batchSize int, processor func([]T) error) error {
    for i := 0; i < len(items); i += batchSize {
        end := i + batchSize
        if end > len(items) {
            end = len(items)
        }
        
        if err := processor(items[i:end]); err != nil {
            return err
        }
    }
    return nil
}

// Connection pooling
func ConfigureDBPool(db *sqlx.DB) {
    db.SetMaxOpenConns(25)
    db.SetMaxIdleConns(5)
    db.SetConnMaxLifetime(time.Hour)
}
```

### 🔧 Development Commands

```bash
# 모듈 업데이트
go mod tidy

# 테스트 실행
go test ./...

# 마이그레이션 실행
go run migrations/migration_runner.go up

# 마이그레이션 롤백
go run migrations/migration_runner.go down

# 모듈 버전 태깅
git tag v1.2.3
git push origin v1.2.3
```

### 🚀 Version Management

#### Go Module Versioning
```go
// go.mod
module github.com/amki/amki-shared

go 1.21

require (
    github.com/gin-gonic/gin v1.9.1
    github.com/jmoiron/sqlx v1.3.5
    github.com/golang-jwt/jwt/v5 v5.0.0
    github.com/golang-migrate/migrate/v4 v4.16.2
    github.com/lib/pq v1.10.9
)
```

#### Semantic Versioning
- **Major (v1.0.0)**: Breaking API changes
- **Minor (v1.1.0)**: 새 기능 추가, 하위 호환성 유지
- **Patch (v1.1.1)**: 버그 수정

### 🔄 Change Process & Integration

#### Dependency Management
```bash
# 각 서비스에서 공유 모듈 업데이트
cd amki-user-service
go get github.com/amki/amki-shared@v1.2.3
go mod tidy

cd ../amki-admin-service  
go get github.com/amki/amki-shared@v1.2.3
go mod tidy
```

#### Breaking Change Process
1. **Deprecation Notice**: 최소 1 minor version 동안 deprecation warning
2. **Migration Guide**: 상세한 마이그레이션 가이드 제공
3. **Gradual Rollout**: 단계적 서비스 업데이트
4. **Rollback Plan**: 긴급 롤백 계획 수립

### 📚 Usage Examples

#### Service Integration
```go
// amki-user-service/main.go
import (
    "github.com/amki/amki-shared/pkg/models"
    "github.com/amki/amki-shared/pkg/middleware"
    "github.com/amki/amki-shared/pkg/utils"
)

func main() {
    db, err := utils.NewDatabase(os.Getenv("DATABASE_URL"))
    if err != nil {
        log.Fatal(err)
    }
    
    r := gin.New()
    r.Use(middleware.JWTMiddleware(jwtSecret))
    r.Use(middleware.RLSMiddleware())
    
    // Use shared models
    var users []models.User
    err = db.Select(&users, "SELECT * FROM users")
}
```

### 📖 Related Documentation

- **[Master Documentation](../MASTER_DOCUMENTATION.md)** - 전체 프로젝트 구조
- **[User Service](../amki-user-service/CLAUDE.md)** - 사용자 서비스 구현
- **[Admin Service](../amki-admin-service/CLAUDE.md)** - 관리자 서비스 구현
- **[BFF Service](../amki-bff/CLAUDE.md)** - API 게이트웨이 구현

### 🚨 Important Guidelines

- **API 호환성**: 하위 호환성 항상 고려
- **보안**: 모든 입력값 검증 및 sanitization
- **성능**: 데이터베이스 쿼리 최적화
- **테스트**: 모든 public 함수에 대한 단위 테스트
- **문서화**: 모든 public API에 대한 GoDoc 주석