# agent:fe-admin CLAUDE.md

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview, architecture, and cross-service information.

## Agent Identity
- **Agent**: agent:fe-admin
- **Role**: 운영자 UI, 짧은 세션, 위험 작업 이중확인
- **Domain**: Administrative frontend for system operators
- **Ownership**: Only modify files within `amki-admin-frontend/` repository
- **Dependencies**: BFF (8082), Admin Service (8084), Keycloak (8080)

## Core Responsibilities
- 시스템 운영자 전용 관리 화면 개발
- 위험 작업에 대한 이중 확인 프로세스 구현
- 짧은 세션 타임아웃 처리
- 감사 이벤트 로그 표시
- 시스템 모니터링 대시보드

## Security Requirements (CRITICAL)
- **2FA 강제**: 모든 관리자 로그인에 2단계 인증 필수
- **네트워크 제한**: VPN/IP allowlist 환경에서만 접근 허용
- **짧은 세션**: 3-5분 토큰 수명, 아이들 타임아웃 엄격
- **이중 확인**: 위험 작업(삭제, 권한 변경 등) 재확인 프로세스
- **감사 로그**: 모든 관리 작업 감사 이벤트 기록

## Technical Stack
- **Framework**: React 18+ with TypeScript
- **Styling**: TailwindCSS (관리자용 테마)
- **Build**: Vite
- **State Management**: React Context (세션 관리 중심)
- **Routing**: React Router with admin guards
- **Security**: 2FA components, session timeout handlers

## Environment Variables
```bash
VITE_ADMIN_API_URL=http://localhost:8082/admin  # BFF admin proxy (port 8082)
VITE_SESSION_TIMEOUT=300000  # 5분
VITE_IDLE_WARNING=240000     # 4분
VITE_2FA_REQUIRED=true
VITE_ENVIRONMENT=production
```

## Component Architecture

### 🏗️ Application Structure
```
src/
├── components/
│   ├── auth/          # 인증 관련 컴포넌트
│   │   ├── LoginForm.tsx
│   │   ├── TwoFactorAuth.tsx
│   │   └── SessionTimeout.tsx
│   ├── dashboard/     # 대시보드 컴포넌트
│   │   ├── SystemMetrics.tsx
│   │   ├── UserActivity.tsx
│   │   └── AuditLog.tsx
│   ├── words/         # 단어 관리 컴포넌트
│   │   ├── WordList.tsx
│   │   ├── WordEditor.tsx
│   │   ├── BulkActions.tsx
│   │   └── WordStats.tsx
│   └── common/        # 공통 컴포넌트
│       ├── Layout.tsx
│       ├── Modal.tsx
│       └── ConfirmDialog.tsx
├── services/          # API 서비스
│   ├── api.ts         # BFF API 클라이언트
│   ├── auth.ts        # 인증 서비스
│   └── websocket.ts   # 실시간 업데이트
├── hooks/             # Custom React hooks
│   ├── useAuth.ts
│   ├── useSessionTimeout.ts
│   └── useAuditLog.ts
├── contexts/          # React 컨텍스트
│   ├── AuthContext.tsx
│   └── ThemeContext.tsx
├── types/             # TypeScript 타입 정의
│   ├── auth.ts
│   ├── word.ts
│   └── audit.ts
└── utils/             # 유틸리티 함수
    ├── validation.ts
    ├── formatters.ts
    └── security.ts
```

### 🔒 Security Implementation

#### 1. Authentication Flow
```typescript
// AuthContext.tsx - 세션 관리
interface AuthState {
  isAuthenticated: boolean;
  user: AdminUser | null;
  sessionExpiresAt: number;
  twoFactorRequired: boolean;
}

// 세션 타임아웃 처리
useEffect(() => {
  const checkSession = () => {
    if (Date.now() > sessionExpiresAt) {
      logout();
      navigate('/login');
    }
  };
  const interval = setInterval(checkSession, 30000);
  return () => clearInterval(interval);
}, [sessionExpiresAt]);
```

#### 2. Dangerous Action Confirmation
```typescript
// ConfirmDialog.tsx - 위험 작업 이중 확인
interface DangerousActionProps {
  action: 'delete' | 'bulk_delete' | 'user_disable' | 'permission_change';
  onConfirm: () => Promise<void>;
  requiresPassword?: boolean;
}

const confirmDangerousAction = async (action: DangerousActionProps) => {
  // 1. 비밀번호 재확인
  // 2. 작업 내용 명시
  // 3. 감사 로그 기록
  // 4. 실행
};
```

### 🎯 Key Features

#### 1. Word Management Dashboard
- **대량 작업**: 선택된 단어들에 대한 일괄 처리
- **실시간 통계**: 단어 추가/수정/삭제 현황
- **데이터 품질**: 중복/오류 단어 감지 및 정리
- **검색 & 필터**: 고급 검색 기능

#### 2. System Monitoring
- **서비스 상태**: 각 마이크로서비스 헬스체크
- **데이터베이스**: PostgreSQL 연결 상태 및 성능
- **사용자 활동**: 실시간 사용자 세션 모니터링
- **에러 추적**: 시스템 에러 로그 및 알림

#### 3. Audit & Security
- **감사 로그**: 모든 관리 작업 추적
- **세션 관리**: 활성 관리자 세션 모니터링
- **보안 이벤트**: 로그인 실패, 권한 변경 등 추적

### 🔧 Development Commands

```bash
# 개발 서버 시작
npm run dev

# 타입 체크
npm run type-check

# 테스트 실행
npm run test

# 빌드
npm run build

# 프로덕션 미리보기
npm run preview
```

### 🧪 Testing Strategy

#### Unit Tests
- 컴포넌트 렌더링 테스트
- 인증 플로우 테스트
- 폼 유효성 검사 테스트

#### Integration Tests
- BFF API 통신 테스트
- 세션 타임아웃 시나리오
- 위험 작업 확인 플로우

#### E2E Tests
- 관리자 로그인부터 작업 완료까지 전체 플로우
- 다중 세션 시나리오

### 🚀 Deployment

#### Development
```bash
# 로컬 개발 환경 (포트 5174)
npm run dev
```

#### Production
```bash
# 빌드 후 정적 파일 생성
npm run build

# Nginx 설정으로 서빙
# /etc/nginx/sites-available/amki-admin
```

### 📊 Performance Considerations

- **코드 스플리팅**: 라우트별 lazy loading
- **메모이제이션**: React.memo, useMemo 활용
- **가상화**: 대량 데이터 리스트 최적화
- **캐싱**: API 응답 캐싱 전략

### 🔗 Service Integration

#### BFF Integration
- **API Base URL**: `http://localhost:8082`
- **Session Cookies**: HttpOnly, Secure, SameSite
- **Error Handling**: BFF 에러 응답 표준화

#### Admin Service Integration
- **Audit Events**: 실시간 감사 로그 수신
- **Dangerous Operations**: 이중 확인 후 실행
- **Batch Operations**: 대량 작업 진행률 표시

### 🛡️ Security Checklist

- [ ] 모든 관리 작업에 재인증 요구
- [ ] 세션 타임아웃 정책 준수 (5분)
- [ ] 위험 작업 이중 확인 구현
- [ ] 감사 로그 완전성 보장
- [ ] CSRF 토큰 검증
- [ ] XSS 방지 조치
- [ ] 민감 정보 로깅 금지

### 📚 Related Documentation

- **[BFF Service](../amki-bff/CLAUDE.md)** - 세션 관리 및 프록시
- **[Admin Service](../amki-admin-service/CLAUDE.md)** - 관리 API 및 보안
- **[Infrastructure](../infrastructure/CLAUDE.md)** - Nginx 및 보안 설정

Remember: You are agent:fe-admin. Security is paramount - never compromise on authentication, authorization, or audit trail. Always reference master documentation for cross-service understanding.