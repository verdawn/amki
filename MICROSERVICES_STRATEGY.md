# AMKI 마이크로서비스 아키텍처 & 멀티-에이전트 운영 전략

> **📋 Master Documentation**: See [MASTER_DOCUMENTATION.md](MASTER_DOCUMENTATION.md) for complete AMKI project overview and current implementation status.

## 📋 개요

AMKI는 단일 코드베이스(monolith)에서 **마이크로서비스 아키텍처**로 전환하여 보안성, 확장성, 장애 격리를 강화했습니다. 

**현재 마이그레이션 진행률: 42%** ✅

---

## 🏗️ 현재 아키텍처 구조

### 마이크로서비스 분할 현황

```mermaid
graph TB
    subgraph "프론트엔드 계층"
        AF[Admin Frontend<br/>React + TS]
        UF[User Frontend<br/>TBD]
    end
    
    subgraph "API Gateway"
        BFF[BFF Service<br/>8082<br/>Session Management]
    end
    
    subgraph "마이크로서비스"
        US[User Service<br/>8083]
        AS[Admin Service<br/>8084]
        LS[LLM Service<br/>8085]
    end
    
    subgraph "인프라"
        KC[Keycloak<br/>8080]
        PG[PostgreSQL<br/>5433]
    end
    
    AF --> BFF
    UF --> BFF
    BFF --> US
    BFF --> AS
    BFF --> LS
    BFF --> KC
    US --> PG
    AS --> PG
    LS --> PG
```

---

## 🤖 멀티-에이전트 운영 구조

### 현재 운영 중인 Agent들

| Agent | 담당 서비스 | 포트 | 역할 | 상태 |
|-------|-------------|------|------|------|
| **agent:bff** | amki-bff | 8082 | HttpOnly 쿠키 세션, 토큰 프록시 | ✅ 운영중 |
| **agent:be-user** | amki-user-service | 8083 | 사용자 API, RLS 관리 | ✅ 운영중 |
| **agent:be-admin** | amki-admin-service | 8084 | 관리자 API, 감사 로그 | ✅ 운영중 |
| **agent:llm** | amki-llm-service | 8085 | LLM 처리, PII 마스킹 | ✅ 운영중 |
| **agent:fe-admin** | amki-admin-frontend | 5174 | 관리자 UI | ✅ 운영중 |
| **agent:devops** | infrastructure | - | Docker, PostgreSQL, Keycloak | ✅ 운영중 |
| **agent:shared-fe** | shared-components | - | 공통 UI 컴포넌트 | ✅ 운영중 |
| **agent:shared-be** | amki-shared | - | 공통 Go 모듈, 마이그레이션 | ✅ 운영중 |

### 향후 추가 예정 Agent

| Agent | 담당 서비스 | 상태 |
|-------|-------------|------|
| **agent:fe-user** | amki-user-frontend | 🚧 계획중 |
| **agent:nginx** | API Gateway (Nginx) | 🚧 계획중 |

---

## 🔒 보안 강화 사항

### 서비스 간 격리
- **네트워크 분리**: 관리자/사용자 API 완전 분리
- **데이터베이스 RLS**: PostgreSQL Row Level Security 적용
- **인증 분리**: Keycloak 중앙 집중식 인증
- **세션 관리**: BFF에서 HttpOnly 쿠키 관리

### 권한 관리
- **RBAC**: 역할 기반 접근 제어
- **최소 권한 원칙**: 필요한 권한만 부여
- **감사 로그**: 모든 관리 작업 추적
- **IP 제한**: VPN/allowlist 기반 관리자 접근

---

## 📊 마이그레이션 진행 현황

### ✅ 완료된 작업
- [x] PostgreSQL 마이그레이션 (8,252 단어)
- [x] Keycloak 인증 시스템 구축
- [x] 4개 마이크로서비스 분리 (BFF, User, Admin, LLM)
- [x] Admin Frontend 분리
- [x] Docker 컨테이너화
- [x] 공유 모듈/컴포넌트 분리

### 🚧 진행 중인 작업
- [ ] User Frontend 분리 및 BFF 연동
- [ ] Nginx API Gateway 설정
- [ ] 모니터링 및 로깅 시스템
- [ ] 레거시 시스템 완전 제거

### 📋 향후 계획
- [ ] 프로덕션 배포 파이프라인
- [ ] 성능 최적화 및 캐싱
- [ ] 고급 학습 알고리즘 A/B 테스트
- [ ] 모바일 반응형 개선

---

## 🚀 배포 전략

### 컨테이너화
모든 서비스는 독립적인 Docker 컨테이너로 배포:

```yaml
# docker-compose.yml 구조
services:
  postgresql:      # 메인 데이터베이스
  keycloak:       # 인증 서버
  amki-bff:       # API Gateway
  user-service:   # 사용자 API
  admin-service:  # 관리자 API
  llm-service:    # LLM 처리
  admin-frontend: # 관리자 UI
```

### 장애 격리
- 개별 서비스 장애가 전체 시스템에 영향을 주지 않음
- 서비스별 독립적인 스케일링 가능
- 롤링 업데이트로 무중단 배포

---

## 🛠️ 개발 워크플로우

### Agent별 작업 영역
1. **명확한 경계**: 각 Agent는 자신의 서비스만 수정
2. **Interface 계약**: API 스펙을 통한 서비스 간 통신
3. **교차 검증**: 다른 Agent의 코드 리뷰 참여
4. **통합 테스트**: E2E 테스트를 통한 전체 시스템 검증

### 협업 프로세스
1. **RFC 작성**: 주요 변경사항은 Request for Comments
2. **Impact 분석**: 다른 서비스에 미치는 영향 검토
3. **단계적 배포**: 개발 → 스테이징 → 프로덕션
4. **모니터링**: 배포 후 메트릭 및 로그 확인

---

## 📈 성과 및 이점

### 개발 효율성
- **병렬 개발**: 여러 Agent가 동시에 다른 서비스 작업
- **컨텍스트 집중**: 각 Agent는 자신의 도메인에만 집중
- **전문화**: 서비스별 최적화된 기술 스택 활용

### 운영 안정성
- **장애 격리**: 한 서비스 장애가 전체에 미치는 영향 최소화
- **독립 배포**: 전체 재배포 없이 개별 서비스 업데이트
- **스케일링**: 트래픽에 따른 서비스별 확장/축소

### 보안 강화
- **공격 표면 축소**: 서비스 분리로 보안 위험 격리
- **권한 분리**: 최소 권한 원칙 적용
- **감사 추적**: 모든 작업에 대한 완전한 로그

---

## 🔗 관련 문서

- **[Master Documentation](MASTER_DOCUMENTATION.md)** - 전체 프로젝트 현황
- **[Migration Checklist](MIGRATION_CHECKLIST.md)** - 마이그레이션 진행 상황
- **각 서비스별 CLAUDE.md** - Agent별 상세 가이드

---

## 📞 문의 및 기여

마이크로서비스 아키텍처 및 멀티-에이전트 운영에 대한 제안이나 문의사항은 프로젝트 이슈 트래커를 통해 등록해 주세요.

**현재 시스템은 안정적으로 운영 중이며, 단계적 마이그레이션을 통해 더욱 견고한 아키텍처로 발전하고 있습니다.**