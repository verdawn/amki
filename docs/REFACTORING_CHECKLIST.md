# 리팩토링 체크리스트 - 2025년 8월

**생성일**: 2025-08-25  
**기반 문서**: [CODE_REVIEW_REFACTORING_2025.md](./CODE_REVIEW_REFACTORING_2025.md)  

## 📋 체크리스트 사용법

- [ ] 작업 전 해당 브랜치 생성 권장
- [ ] 각 항목 완료 후 테스트 실행
- [ ] 변경사항 커밋 전 수동 테스트 수행
- [ ] 문서 업데이트도 함께 진행

---

## 🔴 최우선순위 작업

### 1. 하드코딩된 IP 주소 교체 (23+ 파일)

#### 1.1 API 서비스 중앙화 확인
- [ ] `frontend/src/services/api.ts` 현재 상태 확인
- [ ] 중앙화된 API 베이스 URL 설정 확인
- [ ] 환경변수 설정 확인 (.env, vite.config.ts)

#### 1.2 컴포넌트별 IP 주소 교체

**인증 관련**
- [ ] `frontend/src/components/Login.tsx:47` 
  - `http://192.168.0.202:8081/auth/` → API 서비스 사용
- [ ] `frontend/src/components/AdminLogin.tsx`
  - `http://192.168.0.202:8081/admin/auth/login` → API 서비스 사용
- [ ] `frontend/src/components/ProfileSettings.tsx` (2곳)
  - `/api/profile`, `/api/change-password` → API 서비스 사용

**사용자 컴포넌트**
- [ ] `frontend/src/components/WelcomePage.tsx:47`
  - `/api/analytics/learning` → API 서비스 사용
- [ ] `frontend/src/components/FlashcardStudy.tsx` (3곳)
  - `/api/words?study=true&limit=20` → API 서비스 사용
  - `/api/words/{id}/schedule-preview` → API 서비스 사용
  - `/api/words/{id}/progress` → API 서비스 사용

**관리자 컴포넌트**
- [ ] `frontend/src/components/AdminDashboard.tsx` (15곳)
  - `/admin/api/users` → API 서비스 사용
  - `/admin/api/words` → API 서비스 사용
  - `/admin/api/decks` → API 서비스 사용
  - 기타 모든 admin API 엔드포인트
- [ ] `frontend/src/components/admin/WordImportModal.tsx`
  - `/admin/api/words/batch-import` → API 서비스 사용
- [ ] `frontend/src/components/admin/WordExportModal.tsx` (2곳)
  - `/admin/api/words/count`, `/admin/api/words/export` → API 서비스 사용
- [ ] `frontend/src/components/admin/WordSuggestions.tsx`
  - `/admin/api/words/check-existence` → API 서비스 사용

#### 1.3 테스트 및 검증
- [ ] 로컬 개발 환경에서 모든 API 호출 정상 작동 확인
- [ ] 네트워크 탭에서 올바른 URL로 요청되는지 확인
- [ ] 에러 처리가 올바르게 작동하는지 확인

### 2. 미사용/레거시 컴포넌트 제거

#### 2.1 미사용 컴포넌트 확인 및 제거
- [ ] `frontend/src/components/FlashcardStudy.tsx` 삭제
  - Dashboard.tsx에서 EnhancedFlashcardStudy만 사용하는지 재확인
  - import 문 정리
- [ ] `frontend/src/components/CategoryLearning.tsx` 삭제
  - 라우팅에서 사용되지 않는지 재확인
  - 관련 import 문 정리
- [ ] `frontend/src/components/AdminDashboard.tsx` 삭제
  - AdminDashboardNew만 사용하는지 재확인
  - AdminApp.tsx에서 import 확인

#### 2.2 백업 파일 정리
- [ ] `frontend/src/components/admin/WordDetailModal.tsx.backup` 삭제
- [ ] 기타 *.backup 파일들 확인 및 삭제

#### 2.3 import 문 정리
- [ ] 삭제된 컴포넌트를 import하는 파일들 확인
- [ ] TypeScript 에러 없이 빌드되는지 확인

### 3. 즉시 테스트 실행
- [ ] `npm run build` 성공 확인
- [ ] `npm run type-check` 통과 확인  
- [ ] 백엔드 서버 연결 테스트
- [ ] 기본 기능들 수동 테스트

---

## 🟡 중순위 작업 (단기)

### 4. API 호출 패턴 표준화

#### 4.1 중앙화된 API 서비스 개선
- [ ] `frontend/src/services/api.ts` 기능 확장
- [ ] 공통 에러 처리 로직 추가
- [ ] 요청/응답 인터셉터 추가 검토
- [ ] 타입 안전성 개선

#### 4.2 관리자 컴포넌트 API 패턴 통일
- [ ] 모든 admin 컴포넌트에서 동일한 API 호출 패턴 사용
- [ ] 에러 처리 방식 통일
- [ ] 로딩 상태 관리 통일

### 5. GORM 쿼리 최적화 검토

#### 5.1 N+1 쿼리 문제 확인
- [ ] `controllers/word_controller.go`의 Preload 사용 검토
- [ ] 자주 사용되는 쿼리 패턴 분석
- [ ] 불필요한 JOIN 제거

#### 5.2 인덱스 최적화
- [ ] 자주 사용되는 WHERE 절 컬럼 인덱스 확인
- [ ] 복합 인덱스 필요성 검토
- [ ] 쿼리 성능 측정 도구 도입 검토

### 6. TypeScript 설정 강화

#### 6.1 tsconfig.json 개선
- [ ] `strict: true` 설정 추가
- [ ] `noImplicitReturns: true` 추가
- [ ] `noImplicitAny: true` 확인
- [ ] `noUnusedLocals: true` 추가

#### 6.2 타입 정의 개선
- [ ] any 타입 사용 최소화
- [ ] 컴포넌트 Props 타입 완전성 확인
- [ ] API 응답 타입 정의 완성

---

## 🟢 저순위 작업 (장기)

### 7. 코드 문서화 개선

#### 7.1 JSDoc 주석 추가
- [ ] 복잡한 함수들에 JSDoc 주석
- [ ] API 서비스 함수들 문서화
- [ ] 유틸리티 함수들 문서화
- [ ] 커스텀 훅들 문서화

#### 7.2 README 개선
- [ ] 개발자 온보딩 가이드 추가
- [ ] 트러블슈팅 섹션 추가
- [ ] API 문서 링크 정리

### 8. 스타일링 개선

#### 8.1 CSS 모듈화 검토
- [ ] 인라인 스타일을 CSS 모듈로 이동 검토
- [ ] TailwindCSS 사용 일관성 확인
- [ ] 커스텀 CSS 클래스 정리

#### 8.2 반응형 디자인 점검
- [ ] 모바일 브레이크포인트 일관성 확인
- [ ] 접근성(a11y) 개선사항 확인

### 9. 번들 최적화

#### 9.1 의존성 분석
- [ ] `npm run build` 번들 분석
- [ ] 미사용 chart.js 기능 확인
- [ ] 트리 쉐이킹 최적화 확인

#### 9.2 코드 분할
- [ ] 라우트 기반 코드 분할 검토
- [ ] 지연 로딩 적용 가능한 컴포넌트 확인

---

## ✅ 완료 후 최종 검증

### 전체 테스트 체크리스트
- [ ] 프론트엔드 빌드 성공 (`npm run build`)
- [ ] 타입 체크 통과 (`npm run type-check`)
- [ ] 린트 통과 (`npm run lint`)
- [ ] 백엔드 서버 정상 실행
- [ ] 사용자 로그인/회원가입 테스트
- [ ] 단어 관리 기능 테스트
- [ ] 덱 관리 기능 테스트
- [ ] 학습 기능 테스트
- [ ] 관리자 기능 테스트

### 문서 업데이트
- [ ] README.md 업데이트 필요사항 반영
- [ ] CLAUDE.md 개발 가이드 업데이트
- [ ] 변경사항 CHANGELOG 작성

### 커밋 및 배포
- [ ] 변경사항 커밋
- [ ] 태그 생성 (semantic versioning)
- [ ] 배포 전 최종 테스트

---

## 📝 참고사항

### 작업 순서 권장사항
1. **하드코딩된 IP 주소 교체 (1-3번)** → 즉시 테스트
2. **미사용 컴포넌트 제거 (2번)** → 빌드 테스트  
3. **중순위 작업들 (4-6번)** → 단계적 진행
4. **저순위 작업들 (7-9번)** → 여유가 있을 때

### 주의사항
- 각 단계마다 테스트 실행 필수
- 변경사항이 클 경우 브랜치 분리 권장
- 백업을 위해 주요 변경 전 커밋 생성

### 도움이 되는 명령어
```bash
# 타입 체크
npm run type-check

# 린트 체크  
npm run lint

# 빌드 테스트
npm run build

# 하드코딩된 IP 검색
grep -r "192.168.0.202" frontend/src/

# 미사용 import 찾기
npm run lint -- --fix
```