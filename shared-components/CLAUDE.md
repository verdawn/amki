# shared-components CLAUDE.md

## Purpose
- **Role**: 공통 UI 컴포넌트 라이브러리
- **Domain**: Cross-agent shared frontend components
- **Distribution**: NPM package로 버전 배포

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

## Change Process
1. 변경 요청은 Change Request로 제출
2. 두 frontend 에이전트 모두 승인 필요
3. 버전 업데이트 후 배포