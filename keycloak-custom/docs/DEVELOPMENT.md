# AMKI Keycloak 커스터마이제이션 개발 가이드

## 개요

AMKI Keycloak 커스터마이제이션은 Keycloakify를 사용한 프론트엔드 테마와 Java SPI를 통한 백엔드 확장으로 구성됩니다.

## 프로젝트 구조

```
keycloak-custom/
├── theme/                 # Keycloakify React 테마
│   ├── src/
│   │   ├── login/        # 로그인 테마
│   │   ├── account/      # 계정 테마
│   │   └── i18n.ts       # 국제화
│   ├── package.json
│   └── vite.config.ts
├── spi/                   # Keycloak SPI
│   ├── src/main/java/
│   │   └── com/amki/keycloak/spi/
│   └── pom.xml
├── docker/               # Docker 설정
│   ├── Dockerfile.keycloak
│   ├── Dockerfile.theme
│   ├── Dockerfile.spi
│   └── docker-compose.yml
├── scripts/              # 빌드/배포 스크립트
│   ├── build.sh
│   └── dev.sh
└── docs/                 # 문서
```

## 개발 환경 설정

### 필수 요구사항

- Node.js 18+
- npm 9+
- Java 17+
- Maven 3.9+
- Docker & Docker Compose

### 빠른 시작

1. **전체 빌드**:
   ```bash
   ./scripts/build.sh
   ```

2. **개발 환경 시작**:
   ```bash
   ./scripts/dev.sh
   ```

3. **Keycloak 접속**:
   - URL: http://localhost:8080/auth
   - Admin: admin / admin123

## 테마 개발

### 개발 서버 실행

```bash
cd theme
npm install
npm run dev
```

### 테마 빌드

```bash
npm run build-keycloak-theme
```

### 커스터마이징 포인트

1. **로그인 페이지**: `src/login/pages/Login.tsx`
2. **템플릿**: `src/login/Template.tsx`
3. **스타일**: `src/login/login.css`
4. **국제화**: `src/i18n.ts`

## SPI 개발

### SPI 빌드

```bash
cd spi
mvn clean package
```

### 테스트 실행

```bash
mvn test
```

### 새 SPI 추가

1. Provider 인터페이스 구현
2. ProviderFactory 구현
3. `META-INF/services/` 에 등록

## Docker 배포

### 개발 환경

```bash
cd docker
docker-compose up -d
```

### 프로덕션 빌드

```bash
docker build -t amki/keycloak-custom:prod -f docker/Dockerfile.keycloak .
```

## 환경 변수

| 변수 | 설명 | 기본값 |
|------|------|--------|
| `KC_DB_URL` | 데이터베이스 URL | `jdbc:postgresql://postgres:5432/keycloak` |
| `KC_DB_USERNAME` | DB 사용자명 | `keycloak` |
| `KC_DB_PASSWORD` | DB 비밀번호 | `keycloak_password` |
| `KEYCLOAK_ADMIN` | 관리자 사용자명 | `admin` |
| `KEYCLOAK_ADMIN_PASSWORD` | 관리자 비밀번호 | `admin123` |

## 주요 기능

### 커스텀 테마

- **AMKI 브랜딩**: 로고, 색상, 폰트
- **반응형 디자인**: 모바일/데스크톱 최적화
- **다국어 지원**: 한국어/영어
- **애니메이션**: 부드러운 사용자 경험

### 커스텀 SPI

- **이벤트 리스너**: 로그인/로그아웃 추적
- **AMKI 서비스 연동**: 사용자 이벤트 알림
- **확장 가능**: 새 SPI 쉽게 추가

## 문제 해결

### 일반적인 문제

1. **테마가 적용되지 않음**:
   - 테마 빌드 확인: `npm run build-keycloak-theme`
   - Docker 볼륨 확인
   - Keycloak 재시작

2. **SPI가 로드되지 않음**:
   - JAR 파일 위치 확인: `/opt/keycloak/providers/`
   - 서비스 파일 확인: `META-INF/services/`
   - Keycloak 로그 확인

3. **데이터베이스 연결 오류**:
   - PostgreSQL 컨테이너 상태 확인
   - 환경 변수 확인
   - 네트워크 설정 확인

### 로그 확인

```bash
./scripts/dev.sh logs
```

### 완전 초기화

```bash
./scripts/dev.sh clean
```

## 기여하기

1. 기능 브랜치 생성
2. 변경사항 커밋
3. 테스트 실행
4. Pull Request 생성

## 참고 자료

- [Keycloakify 문서](https://docs.keycloakify.dev/)
- [Keycloak SPI 문서](https://www.keycloak.org/docs/latest/server_development/)
- [AMKI 프로젝트 문서](../../../README.md)