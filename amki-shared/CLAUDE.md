# amki-shared CLAUDE.md

## Purpose
- **Role**: 공통 Go 모듈 및 DB 마이그레이션
- **Domain**: Cross-agent shared backend components
- **Distribution**: Go module로 버전 배포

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

## Change Process
1. 변경 요청은 Change Request로 제출
2. 관련 backend 에이전트 모두 승인 필요
3. 버전 업데이트 후 배포