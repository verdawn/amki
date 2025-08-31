# AMKI - 영어 단어 학습 플랫폼 마스터 문서

## 📋 프로젝트 개요

AMKI는 한국인을 위한 영어 단어 학습 웹 애플리케이션으로, Anki에서 영감을 받은 spaced repetition 기반 플래시카드 시스템입니다.

### 🎯 핵심 기능
- **자동 단어 정의 생성**: Local LLM을 활용한 한국어/영어 이중 모드 정의
- **개인화 학습**: 사용자별 단어 덱과 진도 관리
- **Spaced Repetition**: 망각곡선 기반 복습 시스템
- **관리자 도구**: 단어 DB 관리 및 사용자 분석 기능
- **마이크로서비스 아키텍처**: 확장 가능한 서비스 분리 구조

---

## 🏗️ 시스템 아키텍처

### 현재 상태 (마이크로서비스 전환 42% 완료)

```mermaid
graph TB
    subgraph "프론트엔드 계층"
        UF[사용자 프론트엔드<br/>React + TypeScript]
        AF[관리자 프론트엔드<br/>React + TypeScript]
    end
    
    subgraph "API 게이트웨이 & BFF"
        BFF[AMKI BFF<br/>Go + Gin<br/>세션 관리 & 프록시]
    end
    
    subgraph "마이크로서비스"
        US[User Service<br/>Go + Gin<br/>사용자 API]
        AS[Admin Service<br/>Go + Gin<br/>관리자 API]
        LS[LLM Service<br/>Go + Gin<br/>AI 처리]
    end
    
    subgraph "인프라스트럭처"
        KC[Keycloak<br/>인증 서버]
        PG[PostgreSQL<br/>메인 DB]
        OL[Ollama<br/>Local LLM]
    end
    
    subgraph "레거시 시스템 (단계적 폐기)"
        LB[Backend Legacy<br/>Go + SQLite3]
        LF[Frontend Legacy<br/>React]
    end

    UF --> BFF
    AF --> BFF
    BFF --> US
    BFF --> AS
    BFF --> LS
    BFF --> KC
    US --> PG
    AS --> PG
    LS --> OL
    LS --> PG
```

### 기술 스택

| 계층 | 기술 | 용도 |
|------|------|------|
| **프론트엔드** | React 18 + TypeScript + TailwindCSS + Vite | 사용자/관리자 UI |
| **BFF** | Go + Gin + Session Store | API 게이트웨이, 세션 관리 |
| **마이크로서비스** | Go + Gin + PostgreSQL | 도메인별 API 서비스 |
| **인증** | Keycloak + Custom Theme | 통합 인증 관리 |
| **데이터베이스** | PostgreSQL 15 + Row Level Security | 메인 데이터 저장소 |
| **AI** | Ollama + gpt-oss:20b | 로컬 LLM 처리 |
| **인프라** | Docker Compose + Nginx | 컨테이너 오케스트레이션 |

---

## 🎬 시작하기

### 개발 환경 요구사항
- Go 1.21+
- Node.js 18+ & npm
- PostgreSQL 15+
- Docker & Docker Compose
- Ollama with gpt-oss:20b model

### 전체 시스템 실행

1. **인프라 서비스 시작**:
   ```bash
   cd infrastructure
   docker-compose up -d
   ```

2. **마이크로서비스 시작**:
   ```bash
   # 사용자 서비스
   cd amki-user-service
   export DATABASE_URL="host=localhost port=5433 user=amki_user_service dbname=amki_main password=amki_user_service_2025 sslmode=disable TimeZone=Asia/Seoul"
   go run cmd/server/main.go

   # 관리자 서비스
   cd amki-admin-service
   export DATABASE_URL="host=localhost port=5433 user=amki_admin_service dbname=amki_main password=amki_admin_service_2025 sslmode=disable TimeZone=Asia/Seoul"
   go run cmd/server/main.go

   # LLM 서비스
   cd amki-llm-service
   go run cmd/server/main.go

   # BFF 서비스
   cd amki-bff
   go run cmd/server/main.go
   ```

3. **프론트엔드 시작**:
   ```bash
   # 관리자 프론트엔드
   cd amki-admin-frontend
   npm run dev
   
   # 사용자 프론트엔드 (향후 구현 예정)
   ```

### 접속 정보
- **관리자 화면**: http://localhost:5174
- **Keycloak 관리**: http://localhost:8080/auth/admin (admin/admin123)
- **PostgreSQL**: localhost:5433 (postgres/amki_postgres_dev_2025)

---

## 📊 데이터베이스 스키마

### 핵심 테이블

```sql
-- 사용자 관리
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    keycloak_user_id VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 단어 정보
CREATE TABLE words (
    id SERIAL PRIMARY KEY,
    word VARCHAR(100) UNIQUE NOT NULL,
    ipa_pronunciation TEXT,
    word_types TEXT[],
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 단어 정의 (다국가어 지원)
CREATE TABLE word_definitions (
    id SERIAL PRIMARY KEY,
    word_id INTEGER REFERENCES words(id),
    language VARCHAR(10) NOT NULL,
    definition TEXT NOT NULL,
    derivatives TEXT[],
    synonyms TEXT[],
    antonyms TEXT[],
    etymology TEXT,
    example_sentences TEXT[]
);

-- 학습 진도 추적
CREATE TABLE user_word_progress (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    word_id INTEGER REFERENCES words(id),
    mastery_level INTEGER DEFAULT 0,
    last_studied TIMESTAMP,
    next_review TIMESTAMP,
    study_count INTEGER DEFAULT 0
);

-- 학습 세션 기록
CREATE TABLE study_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    words_studied INTEGER DEFAULT 0,
    correct_answers INTEGER DEFAULT 0
);
```

### RLS (Row Level Security) 정책
- **사용자별 데이터 격리**: 각 사용자는 자신의 학습 진도만 접근 가능
- **관리자 권한**: 관리자는 모든 단어 데이터에 읽기/쓰기 권한
- **공유 단어 DB**: 모든 사용자가 단어 정의를 공유하되, 학습 진도는 개별 관리

---

## 🔧 서비스별 상세 가이드

### 1. AMKI BFF (Backend for Frontend)
- **역할**: API 게이트웨이, 세션 관리, Keycloak 통합
- **포트**: 8082
- **문서**: [amki-bff/CLAUDE.md](amki-bff/CLAUDE.md)

### 2. User Service
- **역할**: 사용자 학습 기능, 단어 조회, 진도 관리
- **포트**: 8083
- **문서**: [amki-user-service/CLAUDE.md](amki-user-service/CLAUDE.md)

### 3. Admin Service
- **역할**: 관리자 기능, 단어 관리, 사용자 분석
- **포트**: 8084
- **문서**: [amki-admin-service/CLAUDE.md](amki-admin-service/CLAUDE.md)

### 4. LLM Service
- **역할**: AI 기반 단어 정의 생성, 번역
- **포트**: 8085
- **문서**: [amki-llm-service/CLAUDE.md](amki-llm-service/CLAUDE.md)

### 5. Infrastructure
- **역할**: PostgreSQL, Keycloak, Docker 설정
- **문서**: [infrastructure/CLAUDE.md](infrastructure/CLAUDE.md)

---

## 🚀 개발 워크플로우

### 1. 개발 단계
- 코드 변경사항 구현
- 문법 및 로직 검증
- 관련 문서 업데이트

### 2. 테스트 단계 (필수)
```bash
# 서비스 상태 확인
ps aux | grep -E "(go run|npm run dev)"

# API 헬스체크
curl http://localhost:8082/health  # BFF
curl http://localhost:8083/health  # User Service
curl http://localhost:8084/health  # Admin Service
curl http://localhost:8085/health  # LLM Service

# 프론트엔드 확인
curl http://localhost:5174  # Admin Frontend
```

### 3. 커밋 단계
```bash
git add .
git status
git commit -m "feat: 설명적인 커밋 메시지"
```

---

## 📈 마이그레이션 진행 상황

### 완료된 작업 ✅
- [x] PostgreSQL 데이터베이스 마이그레이션 (8,252 단어)
- [x] Keycloak 인증 시스템 구축
- [x] BFF 서비스 구현 (세션 관리)
- [x] Admin Service 분리
- [x] User Service 분리  
- [x] LLM Service 분리
- [x] Admin Frontend 분리
- [x] Docker 컨테이너화

### 진행 중인 작업 🚧
- [ ] 사용자 프론트엔드 분리 및 BFF 연동
- [ ] Nginx API 게이트웨이 설정
- [ ] 모니터링 및 로깅 시스템
- [ ] 레거시 시스템 완전 제거

### 향후 계획 📋
- [ ] 프로덕션 배포 파이프라인
- [ ] 성능 최적화 및 캐싱
- [ ] 고급 학습 알고리즘 (A/B 테스트)
- [ ] 모바일 반응형 개선

**전체 진행률: 42% 완료**

---

## 🛠️ 도구 및 유틸리티

### 데이터 관리 도구
- **Word Import**: `tools/import_words.py` - CSV에서 단어 데이터 일괄 import
- **Data Migration**: `tools/sqlite_to_postgres.py` - SQLite → PostgreSQL 마이그레이션
- **Quality Check**: `tools/data_quality_checker.py` - 데이터 품질 검증

### 백업 시스템
```bash
# 전체 백업
./tools/backup.sh

# 빠른 백업
./tools/backup.sh quick

# 백업 복원
./tools/restore_backup.sh /path/to/backup.sql
```

자동 백업 일정:
- 매일 02:30 - 전체 백업
- 6시간마다 - 빠른 백업
- 일요일 03:00 - 유지보수 작업

---

## 🔒 보안 및 인증

### Keycloak 설정
- **Realm**: amki-realm
- **클라이언트**: amki-frontend, amki-admin, amki-bff
- **사용자 연합**: 향후 소셜 로그인 지원 예정

### 보안 기능
- **JWT 토큰**: Keycloak 발급, 서비스간 인증
- **Session 관리**: BFF에서 세션 쿠키 관리
- **CSRF 보호**: SameSite 쿠키 정책
- **RLS**: PostgreSQL Row Level Security로 데이터 격리

---

## 📚 추가 문서

### 개발 가이드
- [개발 로드맵](docs/DEVELOPMENT_ROADMAP.md)
- [코드 리뷰 체크리스트](docs/CODE_REVIEW_REFACTORING_2025.md)
- [리팩토링 계획 (완료)](docs/archived/REFACTORING_PLAN_COMPLETED.md)
- [테스트 체크리스트](docs/TESTING_CHECKLIST.md)

### 운영 가이드
- [PostgreSQL 백업 가이드](docs/POSTGRESQL_BACKUP_GUIDE.md)
- [데이터 품질 도구](docs/DATA_QUALITY_TOOLS.md)

### 분석 및 설계
- [단어 관리 시스템 분석](docs/WORD_MANAGEMENT_ANALYSIS.md)
- [기능 테스트 리포트](docs/FUNCTIONALITY_TEST_REPORT.md)
- [마이크로서비스 전략](MICROSERVICES_STRATEGY.md)
- [마이그레이션 체크리스트](MIGRATION_CHECKLIST.md)

---

## 🆘 문제 해결

### 자주 발생하는 문제

**1. 데이터베이스 연결 오류**
```bash
# PostgreSQL 컨테이너 상태 확인
docker-compose ps

# 데이터베이스 연결 테스트
PGPASSWORD=amki_postgres_dev_2025 psql -h localhost -p 5433 -U postgres -d amki_main
```

**2. Keycloak 인증 실패**
```bash
# Keycloak 로그 확인
docker-compose logs keycloak

# 토큰 검증
curl -X POST http://localhost:8080/auth/realms/amki-realm/protocol/openid-connect/token \
  -d "grant_type=client_credentials" \
  -d "client_id=amki-bff" \
  -d "client_secret=YOUR_SECRET"
```

**3. 프론트엔드 빌드 오류**
```bash
# 캐시 정리
rm -rf node_modules/.vite
npm ci

# 개발 서버 재시작
npm run dev
```

---

## 👥 기여하기

1. 기능 브랜치 생성: `git checkout -b feature/new-feature`
2. 변경사항 커밋: `git commit -m 'feat: 새 기능 추가'`
3. 테스트 실행 및 검증
4. Pull Request 생성

### 커밋 메시지 규칙
- `feat:` 새로운 기능
- `fix:` 버그 수정
- `docs:` 문서 변경
- `refactor:` 리팩토링
- `test:` 테스트 추가/수정
- `chore:` 빌드/도구 변경

---

**Last Updated**: 2025-08-31
**Current Version**: v2.0 (Microservices Architecture)
**Migration Status**: 42% Complete