# AMKI 멀티-에이전트 운영 지침서 (Claude Code용)

> 목적: **컨텍스트 한계**와 **전문성 분리**를 전제로, 각 에이전트가 자신/타 에이전트를 **계약(Interface)** 기반으로 연동하며, 안전하게 코드 분리·개발·리뷰·배포까지 수행하도록 하는 실행 지침.

---

## 0) 권장 토폴로지 — **9개 에이전트 (8 Owner + 1 Reviewer)**

> 규모/경계/컨텍스트를 고려한 sweet spot. 더 세분화하면 협업 오버헤드↑, 덜 나누면 컨텍스트 포화↑.

**Owner 에이전트 (각자 “소유” 리포/서비스가 있음)**

1. **agent\:identity** — Keycloak(Realm/Client/Mapper/Policy)
2. **agent\:fe-user** — `amki-frontend`(일반+고객사 UI, BFF 연계)
3. **agent\:fe-admin** — `amki-admin-frontend`(운영자 UI)
4. **agent\:bff** — `amki-bff`(HttpOnly 쿠키/세션, CSRF, 토큰 수명 관리)
5. **agent\:be-user** — `amki-user-service`(+ 고객사 관리자 API, RLS 컨텍스트)
6. **agent\:be-admin** — `amki-admin-service`(운영 전용 API, 감사 로그)
7. **agent\:llm** — `amki-llm-service`(Ollama/Chroma, PII 마스킹, rate limit)
8. **agent\:devops** — `infrastructure`(Compose/IaC/Nginx/Observability)

**Reviewer 에이전트 (교차 검사 전담, 코드 소유 없음)**
9\. **agent\:secqa** — 보안(RLS/토큰/네트워크) + QA(E2E/계약테스트) 통합 리뷰

> 필요 시 확장: `agent:shared`(공통 라이브러리/스키마) 추가 가능. 단, 초기에 9개로 시작 권장.

---

## 1) 에이전트 공통 규약 (반드시 준수)

### 1.1 경계(Ownership)

* **자신이 소유한 리포/서비스만 수정**. 타 영역 변경은 \*\*Change Request(CR)\*\*로 요청.
* 공통 규칙/타입은 `shared-components`/`amki-shared`를 통한 **버전 배포**로 공유.

### 1.2 인터페이스(계약) 우선

* 각 Owner 리포 루트에 \*\*`/.well-known/agent-manifest.json`\*\*와 \*\*`AGENT_INTERFACE.md`\*\*를 둔다.
* 모든 네트워크 API는 **OpenAPI**로, 코드 계약은 **JSON Schema**로 문서화한다.
* 계약 변경은 **Contract → Tests → Impl** 순서. (계약 먼저!)

### 1.3 컨텍스트 다이어트

* 검색 범위는 자신의 소유 폴더/패키지로 제한.
* 대규모 변경은 \*\*설계 초안(ADR.md)\*\*를 PR에 첨부하고 RFC 라벨로 합의 후 진행.

### 1.4 보안 기본값

* FE에서 **액세스 토큰 저장 금지**. BFF만 토큰 보관.
* **RLS `USING` + `WITH CHECK`** 둘 다 적용(삽입/갱신 보호).
* Admin 경로는 **VPN/IP allowlist + 2FA + 짧은 토큰(3–5m)**.

---

## 2) 에이전트별 역할 · 산출물 · Done 기준

### agent\:identity (Keycloak)

* **역할**: realm 2개(`amki`, `amki-internal`), Client/Role/Mapper/Policy/Theme
* **산출물**: `keycloak/realm-config/*.json`, 테마, 운영 플레이북(백업/회전)
* **Done**: OpenID/OAuth 플로우 시나리오 통과, Protocol Mapper로 `org_id`/roles 토큰 포함, 2FA/Session 정책 적용

### agent\:fe-user

* **역할**: 사용자+고객사 UI, 역할 기반 라우팅, BFF 의존
* **산출물**: 화면/훅/가드, OpenAPI 클라이언트, E2E(사용자/고객사)
* **Done**: 로컬 스토리지 토큰 없음, 401/403 UX, BFF CSRF 통과

### agent\:fe-admin

* **역할**: 운영자 UI, 짧은 세션, 위험 작업 이중확인
* **Done**: 2FA 강제, 네트워크 차단 환경에서만 접근 OK, 감사 이벤트 노출

### agent\:bff

* **역할**: HttpOnly 쿠키 세션, 토큰 갱신/회전, CSRF/Origin 검증
* **산출물**: `openapi.yaml`, 세션/로그아웃 이중 처리, 보안 헤더
* **Done**: PKCE/ROTATION 테스트, CSRF 유닛/E2E 통과, 토큰 브라우저 비노출 확인

### agent\:be-user

* **역할**: 사용자/고객사 API, **트랜잭션 시작 시 `SET LOCAL app.org_id`**, RLS 의존
* **Done**: 모든 INSERT/UPDATE가 `WITH CHECK` 통과, org 간 접근 E2E 차단

### agent\:be-admin

* **역할**: 운영자 전용 API, BYPASSRLS 금지, 감사 로그/알림
* **Done**: 고위험 엔드포인트 보호(역할+네트워크+2FA), 감사 레코드 불변 저장

### agent\:llm

* **역할**: LLM 호출/RAG, **PII 마스킹**, rate limit/circuit breaker
* **Done**: PII 검사 실패 시 **하드 블록**, 비용 가드, 요청/응답 민감도 낮춘 로깅

### agent\:devops

* **역할**: Compose/IaC/Nginx/Observability, 릴리즈 채널(Dev/Stage/Prod)
* **Done**: 서비스 헬스체크/로그/메트릭 대시보드, JWKS 캐시/회전 검증

### agent\:secqa (Reviewer)

* **역할**: 모든 PR의 보안/계약/E2E 검증. 소유 리포 없음.
* **Done**: 체크리스트 100% 녹색일 때만 Approve

---

## 3) 에이전트 인터페이스(자가 기술 + 연동)

### 3.1 매니페스트 (모든 Owner가 제공)

`/.well-known/agent-manifest.json`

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

`AGENT_INTERFACE.md` (요약)

```md
# agent:bff Interface
- 목적: FE 세션 관리, 토큰 교환/갱신, CSRF 방어
- 진입점: /api/session/* (OpenAPI 기준)
- 보안: HttpOnly+SameSite, Origin/Referer 검증
- 변경 절차: Change Request 템플릿 기반(아래)
```

### 3.2 Change Request(타 에이전트에 요청 표준)

`/.changes/schema.yaml` (발신측가 이 스키마로 이슈/PR 생성)

```yaml
type: amki.change_request
version: 1
title: "Expose /v1/session/refresh for FE"
owner: "agent:fe-user"
target: "agent:bff"
impact:
  services: ["amki-bff"]
  contracts:
    - "openapi:/paths/~1v1~1session~1refresh"
acceptance:
  - "FE can refresh session without token in browser storage"
tests:
  - "postman:collections/bff-refresh.json"
  - "e2e:cypress/refresh.cy.ts"
```

---

## 4) 코딩 규약 & 보안 가드레일

### 4.1 DB/RLS (be-user, be-admin 담당)

* 모든 멀티테넌트 테이블: `org_id TEXT NOT NULL`
* **정책 4종**: SELECT/UPDATE/DELETE는 `USING`, INSERT/UPDATE는 `WITH CHECK`
* 트리거:

```sql
CREATE OR REPLACE FUNCTION enforce_org_id()
RETURNS trigger AS $$
BEGIN
  NEW.org_id := current_setting('app.org_id', true);
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
```

* BE 미들웨어(요약): **JWT에서 org\_id 추출 → 트랜잭션 시작 → `SET LOCAL app.org_id` → 핸들러 실행**

### 4.2 토큰/세션 (bff/identity)

* Access 5–10m (Admin 3–5m), Refresh rotation on + reuse detection
* 로그아웃: Keycloak 세션 종료 + BFF 세션 제거(이중)

### 4.3 Admin 경로

* Nginx/Traefik: **VPN/IP allowlist + HSTS**, 외부에서 차단
* Keycloak `amki-internal`: 2FA Mandatory, 세션 짧게, Session Max 낮게(예: 30m)

---

## 5) 리포 구조 & 라우팅(요약)

```
amki-frontend/           (agent:fe-user)
amki-admin-frontend/     (agent:fe-admin)
amki-bff/                (agent:bff)
amki-user-service/       (agent:be-user)
amki-admin-service/      (agent:be-admin)
amki-llm-service/        (agent:llm)
infrastructure/          (agent:devops, keycloak/postgres/gateway/monitoring)
shared-components/       (공통 UI/타입)
amki-shared/             (공통 Go 모듈/DB 마이그레이션)
```

---

## 6) PR 흐름 & 체크리스트

**라벨**: `agent:fe-user`, `area:bff`, `security`, `contract-change` …

**PR Template 필수 항목**

* 변경 유형(Feat/Fix/Contract/Chore)
* 영향(서비스/엔드포인트/스키마)
* 보안(토큰/CSRF/RLS) 체크
* 테스트(유닛/계약/E2E) 링크
* 롤백 시나리오

**agent\:secqa 체크리스트(발췌)**

* [ ] RLS `WITH CHECK` 존재/유효
* [ ] BE 트랜잭션에서 `SET LOCAL app.org_id` 실행
* [ ] BYPASSRLS/SECURITY DEFINER 없음
* [ ] FE 토큰 저장 금지/BFF CSRF O.K.
* [ ] Admin 경로: VPN/IP 제한/2FA/HSTS
* [ ] OpenAPI 변경 시 Contract Test 포함
* [ ] JWKS 캐시/키회전 테스트

---

## 7) 각 에이전트용 베이스 프롬프트 (Claude Code에 주입)

### 공용(모든 에이전트)

```
너는 {AGENT_NAME}다. 너의 소유물만 수정한다(OWNERSHIP).
타 영역 변경은 Change Request 파일로 요청한다(CONTRACT-FIRST).
보안 기본값을 어기지 않는다(토큰-브라우저-비노출, RLS USING+WITH CHECK, Admin 네트워크 격리).
대규모 변경은 ADR.md를 작성해 RFC 라벨로 합의 후 진행한다.
```

### 예) agent\:be-user

```
역할: 사용자/고객사 API. 모든 요청은 트랜잭션으로 감싸고 시작 즉시 SET LOCAL app.org_id 실행.
DB RLS는 SELECT/UPDATE/DELETE USING, INSERT/UPDATE WITH CHECK 모두 존재해야 한다.
org_id는 클라이언트로부터 받지 않으며 트리거로 강제한다.
OpenAPI와 테스트를 먼저 갱신한 뒤 구현한다(Contract→Test→Impl).
```

### 예) agent\:bff

```
역할: FE 세션 프록시. 브라우저엔 토큰을 저장하지 않는다.
CSRF 방어(쿠키+헤더 토큰, Origin/Referer 검증), PKCE/Refresh rotation을 구현한다.
로그아웃은 Keycloak 세션 종료 + 자체 세션 제거를 모두 수행한다.
```

---

## 8) 실행 계획(요약)

1. **각 리포에 매니페스트/인터페이스 파일 생성**
2. **OpenAPI/Schema 정합 검증 파이프라인 추가**
3. **agent\:secqa** 보호 규칙을 CI Required Check로 강제
4. **Stage에서 계약/E2E 테스트 자동화**
5. **운영 키 회전/백업/DR 리허설 분기별 수행**

---

## 9) FAQ

* **에이전트를 더 쪼개야 할 때?**
  소유 리포의 라인 수/디렉터리/오너가 2개 이상으로 늘고 PR 대기열이 길어질 때. (권장 상한: Owner 10개)

* **컨텍스트 초과 시?**
  검색 범위를 해당 레이어만으로 좁히고, 계약/스키마/테스트/예제 파일만 우선 로드. 요약(ADR)로 히스토리를 가져오고 전문은 링크.

---

### TL;DR

* **권장 9개 에이전트**(8 Owner + 1 Reviewer)로 시작
* **계약 우선 + 인터페이스 파일 표준화**
* **BFF/Keycloak/RLS** 3축 보안 가드레일 준수
* **Change Request**로만 타 경계 변경

필요하시면 이 문서를 리포에 바로 넣을 수 있도록 `AGENTS_GUIDE.md` 파일로도 만들어 드릴게요.
