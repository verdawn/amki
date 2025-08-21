# AMKI Frontend Refactoring Plan

## 현재 상태 분석
- **총 TypeScript 파일**: 11개
- **가장 큰 파일**: AdminDashboard.tsx (1,627줄)
- **useState 사용량**: 77개
- **API 호출**: 31개 (모두 하드코딩된 URL)
- **코드 중복**: 높음 (특히 API 호출, 상태 관리)

## 🚨 긴급 리팩토링 항목 (High Priority)

### 1. **거대한 컴포넌트 분해**
**문제**: AdminDashboard.tsx가 1,627줄로 너무 큼
**해결책**:
```
AdminDashboard.tsx → 
├── AdminDashboard.tsx (메인 컨테이너)
├── UserManagement.tsx
├── WordManagement.tsx 
├── DeckManagement.tsx
├── BulkActions.tsx
├── WordEditForm.tsx
├── DeckCreateForm.tsx
└── StatusBadges.tsx
```

### 2. **API 서비스 레이어 구축**
**문제**: 31개의 하드코딩된 API URL, 중복된 fetch 로직
**해결책**:
```typescript
// src/services/
├── api.ts (기본 API 클라이언트)
├── authService.ts
├── userService.ts  
├── wordService.ts
├── deckService.ts
└── adminService.ts

// 환경변수 설정
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://192.168.0.202:8081'
```

### 3. **전역 상태 관리 도입**
**문제**: 77개의 useState로 상태 관리가 복잡하고 prop drilling 발생
**해결책**:
- **Context API + useReducer** 또는 **Zustand** 사용
- 인증 상태, 메시지 상태, 로딩 상태 전역 관리

## 🔧 중간 우선순위 리팩토링

### 4. **공통 Hook 추상화**
**문제**: 반복되는 로직 (페이지네이션, 검색, 필터링)
**해결책**:
```typescript
// src/hooks/
├── useApi.ts (API 호출 + 로딩/에러 상태)
├── usePagination.ts
├── useSearch.ts
├── useSelection.ts (체크박스 선택)
├── useMessages.ts (success/error 메시지)
└── useDebounce.ts
```

### 5. **타입 정의 중앙화**
**문제**: 인터페이스가 각 컴포넌트에 중복 정의됨
**해결책**:
```typescript
// src/types/
├── index.ts (전체 export)
├── user.types.ts
├── word.types.ts  
├── deck.types.ts
├── admin.types.ts
└── api.types.ts
```

### 6. **UI 컴포넌트 라이브러리 구축**
**문제**: 반복되는 UI 패턴 (버튼, 폼, 모달)
**해결책**:
```typescript
// src/components/ui/
├── Button.tsx
├── Input.tsx
├── Modal.tsx
├── Badge.tsx
├── Pagination.tsx
├── SearchInput.tsx
└── LoadingSpinner.tsx
```

## 🎨 낮은 우선순위 개선사항

### 7. **스타일링 개선**
**문제**: 긴 Tailwind 클래스 체인
**해결책**:
- 공통 스타일을 CSS 변수나 Tailwind 컴포넌트로 추상화
- 다크모드 지원 추가

### 8. **성능 최적화**
**개선점**:
- React.memo로 불필요한 리렌더링 방지
- useMemo/useCallback 적절히 사용
- 이미지 최적화 및 lazy loading

### 9. **접근성 개선**
**개선점**:
- ARIA 레이블 추가
- 키보드 네비게이션 지원
- 색상 대비 개선

### 10. **테스트 추가**
**필요사항**:
- Unit tests (Jest + React Testing Library)
- Integration tests
- E2E tests (Playwright/Cypress)

## 📋 리팩토링 로드맵

### Phase 1 (완료) - 긴급 개선 ✅
1. ✅ AdminDashboard.tsx 분해 (AdminDashboardNew.tsx로 새 구조 생성)
2. ✅ API 서비스 레이어 구축 (wordService, userService 등)
3. ✅ 환경변수 설정
4. ✅ 공통 Hook 개발 (useApi, usePagination, useSelection, useMessages, useDebounce)
5. ✅ 타입 정의 중앙화 (types/index.ts)
6. ✅ UI 컴포넌트 라이브러리 구축 (Button, Modal, LoadingSpinner 등)

### Phase 2 (완료) - 단어 관리 개선 ✅
1. ✅ WordManagement 컴포넌트 모듈화
2. ✅ WordFilters 고급 필터링 기능
3. ✅ WordListItem 현대적 UI와 모니터링 데이터 표시
4. ✅ WordBulkActions 대량 작업 기능
5. ✅ WordDetailModal 상세 통계 표시
6. ✅ URL 상태 관리로 탭 지속성 구현
7. ✅ 정렬, 날짜 범위 필터링 기능

### Phase 3 (진행중) - 구조 개선
4. ⏳ 전역 상태 관리 도입 (Context API 활용)
5. ⏳ 성능 최적화 (React.memo, useMemo, useCallback)

### Phase 4 (예정) - 품질 개선
9. 🔄 LLM 처리 대기열 시각화
10. 📁 파일에서 단어 일괄 가져오기
11. 📊 단어 내보내기 기능
12. 🎯 스마트 단어 추천 시스템
13. 🧪 테스트 추가

## 🎯 기대 효과

### 코드 품질
- **가독성**: 1,627줄 → 200줄 이하 컴포넌트들로 분해
- **재사용성**: 공통 로직을 Hook과 서비스로 추상화
- **유지보수성**: 타입 안정성과 명확한 책임 분리

### 개발 효율성
- **DX 개선**: 타입 자동완성, 에러 방지
- **버그 감소**: 중앙화된 API 호출과 상태 관리
- **테스트 용이성**: 작은 단위로 분해된 컴포넌트

### 성능
- **번들 크기**: Tree shaking으로 불필요한 코드 제거
- **런타임**: 메모이제이션으로 불필요한 리렌더링 방지
- **UX**: 로딩 상태와 에러 처리 개선

## 📊 성공 지표
- [x] 1,000줄 이상 컴포넌트 0개 (AdminDashboardNew.tsx 180줄, WordManagement.tsx 387줄)
- [x] API URL 하드코딩 0개 (services 레이어로 추상화 완료)
- [x] 타입 에러 0개 (TypeScript 타입 정의 완료)
- [ ] 테스트 커버리지 80% 이상
- [ ] Lighthouse 성능 점수 90+ 

## 🛠 추천 도구
- **상태관리**: Zustand (가벼움) or Context API
- **API**: TanStack Query (캐싱) or 자체 구현
- **테스팅**: Vitest + React Testing Library
- **린팅**: ESLint + Prettier + TypeScript-ESLint
- **번들링**: Vite (이미 사용중) ✅

---

**주의사항**: 리팩토링은 점진적으로 진행하되, 기능 추가는 새로운 구조로만 개발하여 점차 마이그레이션하는 것을 권장합니다.