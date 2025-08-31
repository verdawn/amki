# AMKI Keycloak Customization

Keycloak 커스터마이제이션을 위한 디렉토리입니다.

## 구조

```
keycloak-custom/
├── theme/                 # Keycloakify 프론트엔드 테마
├── spi/                   # Keycloak SPI (Service Provider Interface)
├── docker/               # Docker 관련 설정
├── scripts/              # 빌드 및 배포 스크립트
└── docs/                 # 문서
```

## 개발 환경

- Keycloakify: React 기반 테마 개발
- Keycloak SPI: Java 기반 백엔드 확장
- Docker: 컨테이너 기반 배포