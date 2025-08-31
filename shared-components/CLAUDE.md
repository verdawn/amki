# shared-components CLAUDE.md

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview, architecture, and cross-service information.

## Purpose
- **Role**: 공통 UI 컴포넌트 라이브러리
- **Domain**: Cross-agent shared frontend components
- **Distribution**: NPM package로 버전 배포
- **Tech Stack**: React 18 + TypeScript + TailwindCSS

## Shared Components
- React UI 컴포넌트
- TypeScript 타입 정의
- TailwindCSS 스타일 가이드
- 공통 유틸리티 함수

## Usage by Agents
- **agent:fe-user**: 사용자 UI 컴포넌트 consumption
- **agent:fe-admin**: 관리자 UI 컴포넌트 consumption
- **Versioning**: semver로 breaking changes 관리

## File Structure
```
shared-components/
├── src/
│   ├── components/         # 공통 컴포넌트
│   ├── types/              # TypeScript 타입
│   ├── utils/              # 유틸리티 함수
│   └── styles/             # TailwindCSS 설정
├── package.json
└── CLAUDE.md
```

## Component Catalog

### 🎨 UI Components

#### Layout Components
- **`Layout`** - 기본 페이지 레이아웃 (헤더, 사이드바, 컨텐츠 영역)
- **`Header`** - 네비게이션 헤더 (사용자/관리자 버전)
- **`Sidebar`** - 사이드 네비게이션 메뉴
- **`Footer`** - 페이지 푸터

#### Form Components  
- **`Input`** - 텍스트 입력 필드 (validation 포함)
- **`Select`** - 드롭다운 선택 컴포넌트
- **`Checkbox`** - 체크박스 (단일/그룹)
- **`RadioGroup`** - 라디오 버튼 그룹
- **`TextArea`** - 멀티라인 텍스트 입력
- **`SearchInput`** - 검색 전용 입력 필드

#### Data Display Components
- **`Table`** - 데이터 테이블 (정렬, 페이징, 필터링)
- **`Card`** - 카드 레이아웃 컴포넌트
- **`Badge`** - 상태 표시 배지
- **`Progress`** - 진행률 표시
- **`Stats`** - 통계 정보 표시
- **`DataList`** - 키-값 데이터 리스트

#### Interactive Components
- **`Button`** - 버튼 (primary, secondary, danger 등)
- **`Modal`** - 모달 다이얼로그
- **`Tooltip`** - 툴팁
- **`Dropdown`** - 드롭다운 메뉴
- **`Tabs`** - 탭 컴포넌트
- **`Accordion`** - 아코디언 접기/펴기

#### Feedback Components
- **`Alert`** - 알림 메시지 (success, warning, error, info)
- **`Toast`** - 토스트 알림
- **`Loading`** - 로딩 스피너/스켈레톤
- **`ErrorBoundary`** - 에러 경계 컴포넌트
- **`EmptyState`** - 빈 상태 표시

### 🔧 Utility Functions

#### Validation
```typescript
// src/utils/validation.ts
export const validateEmail = (email: string): boolean => { /* ... */ }
export const validatePassword = (password: string): ValidationResult => { /* ... */ }
export const validateWord = (word: string): boolean => { /* ... */ }
```

#### Formatting
```typescript  
// src/utils/formatters.ts
export const formatDate = (date: Date, format?: string): string => { /* ... */ }
export const formatNumber = (num: number): string => { /* ... */ }
export const truncateText = (text: string, length: number): string => { /* ... */ }
```

#### API Helpers
```typescript
// src/utils/api.ts
export const createApiClient = (baseURL: string) => { /* ... */ }
export const handleApiError = (error: unknown): string => { /* ... */ }
export const debounce = <T extends (...args: any[]) => any>(
  func: T, 
  delay: number
): T => { /* ... */ }
```

### 📘 TypeScript Types

#### Core Types
```typescript
// src/types/common.ts
export interface BaseEntity {
  id: number;
  created_at: string;
  updated_at: string;
}

export interface User extends BaseEntity {
  username: string;
  email: string;
  keycloak_user_id: string;
}

export interface Word extends BaseEntity {
  word: string;
  ipa_pronunciation?: string;
  word_types: string[];
}

export interface WordDefinition extends BaseEntity {
  word_id: number;
  language: 'ko' | 'en';
  definition: string;
  derivatives?: string[];
  synonyms?: string[];
  antonyms?: string[];
  etymology?: string;
  example_sentences?: string[];
}
```

#### Component Props Types
```typescript
// src/types/components.ts
export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}

export interface TableColumn<T> {
  key: keyof T;
  label: string;
  sortable?: boolean;
  render?: (value: any, row: T) => React.ReactNode;
}

export interface TableProps<T> {
  data: T[];
  columns: TableColumn<T>[];
  loading?: boolean;
  pagination?: boolean;
  onSort?: (key: keyof T, direction: 'asc' | 'desc') => void;
}
```

### 🎨 TailwindCSS Theme

#### Design System
```typescript
// src/styles/theme.ts
export const colors = {
  primary: {
    50: '#eff6ff',
    500: '#3b82f6',
    600: '#2563eb',
    700: '#1d4ed8',
    900: '#1e3a8a',
  },
  secondary: {
    500: '#6b7280',
    600: '#4b5563',
  },
  success: {
    500: '#10b981',
    600: '#059669',
  },
  warning: {
    500: '#f59e0b',
    600: '#d97706',
  },
  error: {
    500: '#ef4444',
    600: '#dc2626',
  }
}

export const spacing = {
  xs: '0.25rem',
  sm: '0.5rem',
  md: '1rem',
  lg: '1.5rem',
  xl: '2rem',
}
```

#### Component Styles
```css
/* src/styles/components.css */
@layer components {
  .btn {
    @apply inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2;
  }
  
  .btn-primary {
    @apply btn bg-primary-600 text-white hover:bg-primary-700 focus:ring-primary-500;
  }
  
  .btn-secondary {
    @apply btn bg-secondary-600 text-white hover:bg-secondary-700 focus:ring-secondary-500;
  }
}
```

### 📦 Package Management

#### Build & Distribution
```json
{
  "name": "@amki/shared-components",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "rollup -c rollup.config.js",
    "test": "vitest run",
    "test:watch": "vitest",
    "type-check": "tsc --noEmit",
    "storybook": "storybook dev -p 6006"
  },
  "peerDependencies": {
    "react": "^18.0.0",
    "react-dom": "^18.0.0"
  }
}
```

#### Development Commands
```bash
# 컴포넌트 빌드
npm run build

# 스토리북 실행 (컴포넌트 문서화)
npm run storybook

# 테스트 실행
npm test

# 타입 체크
npm run type-check

# 패키지 게시
npm publish
```

### 🧪 Testing

#### Component Tests
```typescript
// src/components/Button/Button.test.tsx
import { render, fireEvent, screen } from '@testing-library/react'
import { Button } from './Button'

describe('Button Component', () => {
  it('renders with correct text', () => {
    render(<Button>Click me</Button>)
    expect(screen.getByText('Click me')).toBeInTheDocument()
  })
  
  it('calls onClick when clicked', () => {
    const handleClick = vi.fn()
    render(<Button onClick={handleClick}>Click me</Button>)
    fireEvent.click(screen.getByText('Click me'))
    expect(handleClick).toHaveBeenCalledOnce()
  })
})
```

#### Storybook Documentation
```typescript
// src/components/Button/Button.stories.tsx
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from './Button'

const meta: Meta<typeof Button> = {
  title: 'Components/Button',
  component: Button,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['primary', 'secondary', 'danger', 'ghost'],
    },
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  args: {
    variant: 'primary',
    children: 'Primary Button',
  },
}
```

### 📚 Usage Guidelines

#### Installation
```bash
# Frontend 프로젝트에서
npm install @amki/shared-components
```

#### Import & Usage
```typescript
// 개별 컴포넌트 import (권장)
import { Button, Table, Modal } from '@amki/shared-components'

// 전체 라이브러리 import (비권장)
import * as SharedComponents from '@amki/shared-components'

// 사용 예시
const MyComponent = () => {
  return (
    <div>
      <Button variant="primary" onClick={handleClick}>
        저장
      </Button>
      <Table 
        data={users} 
        columns={userColumns}
        pagination={true}
      />
    </div>
  )
}
```

### 🔄 Change Process & Versioning

#### Semantic Versioning
- **Major (x.0.0)**: Breaking changes (컴포넌트 API 변경)
- **Minor (x.y.0)**: 새 컴포넌트 추가, 기능 개선
- **Patch (x.y.z)**: 버그 수정, 스타일 미세 조정

#### Change Request Process
1. **RFC (Request for Comments)** 작성
2. **Frontend 에이전트 리뷰** (agent:fe-user, agent:fe-admin)
3. **Breaking Change Impact 분석**
4. **구현 및 테스트**
5. **문서 업데이트** (Storybook, README)
6. **버전 발행 및 배포**

#### Backwards Compatibility
- **Deprecation Policy**: 최소 2 major versions 유지
- **Migration Guides**: Breaking changes 시 마이그레이션 가이드 제공
- **Codemods**: 자동 마이그레이션 도구 제공 (가능한 경우)

### 📖 Related Documentation

- **[Master Documentation](../MASTER_DOCUMENTATION.md)** - 전체 프로젝트 구조
- **[Admin Frontend](../amki-admin-frontend/CLAUDE.md)** - 관리자 UI 구현
- **[User Frontend](../amki-user-frontend/CLAUDE.md)** - 사용자 UI 구현 (향후)

### 🚨 Important Notes

- **UI 일관성**: 모든 프론트엔드에서 동일한 디자인 시스템 사용
- **접근성**: WCAG 2.1 AA 준수
- **성능**: Tree shaking 지원을 위한 ES modules 제공
- **타입 안전성**: 모든 컴포넌트 완전한 TypeScript 타입 정의