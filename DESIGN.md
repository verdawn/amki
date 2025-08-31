# AMKI 시스템 설계 문서

## 프로젝트 개요

망각 곡선 기반의 영어 단어 학습 웹 애플리케이션으로, Anki를 벤치마킹한 spaced repetition 플래시카드 시스템입니다.

## 현재 아키텍처 (마이크로서비스 42% 완료)

### 기술 스택
- **Frontend**: React + TypeScript + TailwindCSS + Vite (분리된 Admin/User UI)
- **Backend**: Go + Gin (마이크로서비스 아키텍처)
- **Database**: PostgreSQL 15 + Row Level Security (SQLite3에서 마이그레이션 완료)
- **Authentication**: Keycloak + Custom Theme
- **API Gateway**: BFF (Backend for Frontend) 패턴
- **AI**: Local LLM (gpt-oss:20b) via Ollama
- **Infrastructure**: Docker Compose + Nginx

### 서비스 구조

```mermaid
graph TB
    subgraph "프론트엔드"
        AF[Admin Frontend<br/>:5174]
        UF[User Frontend<br/>TBD]
    end
    
    subgraph "API Gateway"
        BFF[AMKI BFF<br/>:8082<br/>세션 관리 & 프록시]
    end
    
    subgraph "마이크로서비스"
        US[User Service<br/>:8083]
        AS[Admin Service<br/>:8084]
        LS[LLM Service<br/>:8085]
    end
    
    subgraph "인프라"
        KC[Keycloak<br/>:8080]
        PG[PostgreSQL<br/>:5433]
        OL[Ollama<br/>:11434]
    end
    
    AF --> BFF
    UF --> BFF
    BFF --> US
    BFF --> AS
    BFF --> LS
    BFF --> KC
    US --> PG
    AS --> PG
    LS --> OL
    LS --> PG
```

## 핵심 기능

### 자동 단어 정의 생성
- gpt-oss:20b 모델을 통한 한국어/영어 이중 모드 정의 자동 생성
- 파생어, 동의어/반의어, 어원 정보 포함
- LLM Service에서 Ollama API 연동

### 플래시카드 시스템
- **앞면**: 영어 단어
- **뒷면**: 모드별 선택 가능
  - 한글 모드: 한국어 뜻 + 추가 정보
  - 영어 모드: 영어 정의 + 추가 정보
  - 공통: synonyms, antonyms, etymology

### 사용자 관리
- **인증**: Keycloak 기반 통합 인증
- **권한**: 일반 사용자 vs 관리자 역할 분리
- **데이터 격리**: PostgreSQL RLS로 사용자별 학습 데이터 분리
- **공유 단어 DB**: 모든 사용자가 단어 정의 공유, 학습 진도만 개별 관리

### 학습 알고리즘
- **Spaced Repetition**: 망각곡선 기반 복습 일정
- **성숙도 관리**: 사용자별 단어 숙련도 추적
- **진도 통계**: 학습 세션별 성과 기록

## 데이터 모델

### 핵심 테이블
- `users`: 사용자 정보 (Keycloak 연동)
- `words`: 공유 단어 정보
- `word_definitions`: 다국어 정의 (한국어/영어)
- `user_word_progress`: 사용자별 학습 진도
- `study_sessions`: 학습 세션 기록

### 보안 정책
- **RLS**: 사용자는 자신의 진도만 접근
- **관리자 권한**: 모든 단어 데이터 읽기/쓰기
- **JWT 토큰**: Keycloak 발급, 서비스간 인증
- **세션 관리**: BFF에서 보안 쿠키 관리

## 마이그레이션 현황

### 완료 ✅
- PostgreSQL 마이그레이션 (8,252 단어)
- Keycloak 인증 시스템
- 4개 마이크로서비스 분리
- Admin Frontend 분리
- Docker 컨테이너화

### 진행 중 🚧
- User Frontend 분리
- Nginx API Gateway
- 레거시 시스템 완전 제거

### 향후 계획 📋
- 프로덕션 배포
- 모니터링 시스템
- 성능 최적화
- 고급 학습 알고리즘

## 개발 환경

### LLM 모델 설정
모델 로드는 `/home/nem/project/gptoss/smart_rag_complete.py` 참고:
- Ollama를 통한 gpt-oss:20b 모델 실행
- 로컬 GPU 활용
- OpenAI 호환 API 엔드포인트

### 실행 순서
1. Infrastructure 시작 (PostgreSQL, Keycloak)
2. 마이크로서비스 시작 (User, Admin, LLM, BFF)
3. Frontend 시작 (Admin UI)
4. Ollama LLM 모델 실행

자세한 실행 가이드는 [MASTER_DOCUMENTATION.md](MASTER_DOCUMENTATION.md) 참조.