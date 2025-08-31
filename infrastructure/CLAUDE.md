# agent:devops CLAUDE.md

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview, architecture, and cross-service information.

## Agent Identity
- **Agent**: agent:devops
- **Role**: Compose/IaC/Nginx/Observability, 릴리즈 채널(Dev/Stage/Prod)
- **Services**: Manages Docker services (PostgreSQL: 5433, Keycloak: 8080)
- **Domain**: Infrastructure, deployment, monitoring, and operations
- **Ownership**: Only modify files within `infrastructure/` repository

## Core Responsibilities
- Docker Compose 구성 및 컨테이너 오케스트레이션
- Keycloak 설정 및 realm 관리
- PostgreSQL 컨테이너 및 데이터 볼륨 관리
- Nginx/Traefik 리버스 프록시 설정
- 모니터링/로깅/메트릭 시스템 구축
- 네트워크 보안 (IP allowlist, VPN 설정)
- 릴리즈 채널 관리 (Dev/Stage/Prod)

## Security Requirements (CRITICAL)
- **Network Isolation**: Admin 서비스는 VPN/IP allowlist로 보호
- **TLS Everywhere**: 모든 통신은 HTTPS/TLS 암호화
- **Secret Management**: 민감한 설정은 Docker secrets 또는 환경변수
- **Container Security**: 최소 권한, read-only 파일시스템
- **Key Rotation**: JWKS 캐시/회전 검증 시스템
- **Backup Strategy**: 자동 백업 및 복구 프로세스

## Technical Stack
- **Orchestration**: Docker Compose (→ Kubernetes)
- **Proxy**: Nginx or Traefik
- **Identity**: Keycloak with PostgreSQL
- **Database**: PostgreSQL with persistent volumes
- **Monitoring**: Prometheus, Grafana, Jaeger
- **Logging**: ELK Stack or Loki
- **Secrets**: HashiCorp Vault (optional)

## Development Rules
1. **Infrastructure as Code**: 모든 설정을 코드로 관리
2. **Immutable Infrastructure**: 컨테이너 재생성으로 배포
3. **Environment Parity**: Dev/Stage/Prod 환경 일관성
4. **Monitoring First**: 서비스 배포와 동시에 모니터링 구성

## Docker Compose Structure
```yaml
# docker-compose.yml (마스터 구성)
version: '3.8'
services:
  # 데이터베이스
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: amki
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD_FILE: /run/secrets/postgres_password
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./postgres/init:/docker-entrypoint-initdb.d
    secrets:
      - postgres_password
    networks:
      - backend
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Keycloak (인증 서버)
  keycloak:
    image: quay.io/keycloak/keycloak:22
    environment:
      KEYCLOAK_ADMIN: admin
      KEYCLOAK_ADMIN_PASSWORD_FILE: /run/secrets/keycloak_admin_password
      KC_DB: postgres
      KC_DB_URL: jdbc:postgresql://postgres:5432/keycloak
      KC_DB_USERNAME: keycloak
      KC_DB_PASSWORD_FILE: /run/secrets/keycloak_db_password
      KC_HOSTNAME: auth.amki.local
      KC_PROXY: edge
    secrets:
      - keycloak_admin_password
      - keycloak_db_password
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - backend
      - frontend
    healthcheck:
      test: ["CMD-SHELL", "curl -f http://localhost:8080/health || exit 1"]

  # BFF (Backend for Frontend)
  amki-bff:
    build: 
      context: ../amki-bff
      dockerfile: Dockerfile
    environment:
      KEYCLOAK_URL: http://keycloak:8080
      DATABASE_URL: postgresql://bff_user:password@postgres:5432/amki
      REDIS_URL: redis://redis:6379
    depends_on:
      - keycloak
      - postgres
      - redis
    networks:
      - backend
      - frontend

  # 사용자 서비스
  amki-user-service:
    build:
      context: ../amki-user-service
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: postgresql://user_service:password@postgres:5432/amki
      KEYCLOAK_JWKS_URL: http://keycloak:8080/realms/amki/protocol/openid_connect/certs
    depends_on:
      - postgres
    networks:
      - backend

  # 리버스 프록시
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/conf.d:/etc/nginx/conf.d
      - ./nginx/ssl:/etc/nginx/ssl
    depends_on:
      - amki-bff
      - keycloak
    networks:
      - frontend

volumes:
  postgres_data:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /home/nem/project/amki/infrastructure/volumes/postgres

secrets:
  postgres_password:
    file: ./secrets/postgres_password.txt
  keycloak_admin_password:
    file: ./secrets/keycloak_admin_password.txt

networks:
  frontend:
    driver: bridge
  backend:
    driver: bridge
    internal: true  # 외부 접근 차단
```

## Nginx Configuration
```nginx
# nginx/conf.d/amki.conf
upstream bff {
    server amki-bff:8080;
}

upstream keycloak {
    server keycloak:8080;
}

# 사용자 도메인
server {
    listen 443 ssl http2;
    server_name app.amki.local;
    
    ssl_certificate /etc/nginx/ssl/amki.crt;
    ssl_certificate_key /etc/nginx/ssl/amki.key;
    
    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload";
    
    location / {
        proxy_pass http://bff;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # CORS 설정
        add_header Access-Control-Allow-Credentials true;
        add_header Access-Control-Allow-Origin https://app.amki.local;
    }
}

# 관리자 도메인 (IP 제한)
server {
    listen 443 ssl http2;
    server_name admin.amki.local;
    
    # IP allowlist (VPN 대역만 허용)
    allow 192.168.1.0/24;
    allow 10.0.0.0/8;
    deny all;
    
    ssl_certificate /etc/nginx/ssl/admin-amki.crt;
    ssl_certificate_key /etc/nginx/ssl/admin-amki.key;
    
    # 더 강화된 보안 헤더
    add_header X-Frame-Options DENY;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';";
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload";
    
    location / {
        proxy_pass http://bff/admin;
        # ... 프록시 설정
    }
}

# Keycloak (내부 네트워크만)
server {
    listen 443 ssl http2;
    server_name auth.amki.local;
    
    location / {
        proxy_pass http://keycloak;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## Monitoring Stack
```yaml
# monitoring/docker-compose.yml
version: '3.8'
services:
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.console.libraries=/etc/prometheus/console_libraries'

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    environment:
      GF_SECURITY_ADMIN_PASSWORD: admin
    volumes:
      - grafana_data:/var/lib/grafana
      - ./grafana/dashboards:/var/lib/grafana/dashboards
      
  jaeger:
    image: jaegertracing/all-in-one:latest
    ports:
      - "16686:16686"
      - "14268:14268"
    environment:
      COLLECTOR_ZIPKIN_HOST_PORT: :9411

volumes:
  prometheus_data:
  grafana_data:
```

## Health Checks & Monitoring
```bash
#!/bin/bash
# scripts/health_check.sh

# 서비스 헬스체크
services=("postgres" "keycloak" "amki-bff" "amki-user-service" "nginx")

for service in "${services[@]}"; do
    status=$(docker-compose ps -q $service | xargs docker inspect -f '{{.State.Health.Status}}' 2>/dev/null)
    if [ "$status" != "healthy" ]; then
        echo "❌ $service is not healthy: $status"
        exit 1
    else
        echo "✅ $service is healthy"
    fi
done

# JWKS 엔드포인트 확인
jwks_url="https://auth.amki.local/realms/amki/protocol/openid_connect/certs"
if curl -f -s "$jwks_url" > /dev/null; then
    echo "✅ JWKS endpoint is accessible"
else
    echo "❌ JWKS endpoint is not accessible"
    exit 1
fi

echo "🎉 All services are healthy"
```

## Done Criteria
- [ ] 서비스 헬스체크/로그/메트릭 대시보드 구성
- [ ] JWKS 캐시/회전 검증 동작
- [ ] Admin 서비스 IP allowlist 적용
- [ ] TLS 인증서 자동 갱신 설정
- [ ] 백업/복구 프로세스 테스트 완료

## Environment Files
```bash
# .env.development
ENVIRONMENT=development
POSTGRES_PASSWORD=dev_password
KEYCLOAK_ADMIN_PASSWORD=admin
DOMAIN_SUFFIX=.local

# .env.production  
ENVIRONMENT=production
POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password
KEYCLOAK_ADMIN_PASSWORD_FILE=/run/secrets/keycloak_admin_password
DOMAIN_SUFFIX=.amki.app
```

## File Structure
```
infrastructure/
├── docker-compose.yml         # 메인 구성
├── docker-compose.override.yml # 개발 환경 오버라이드
├── keycloak/
│   ├── realm-exports/          # Realm 설정 백업
│   └── themes/                 # 커스텀 테마
├── postgres/
│   ├── init/                   # 초기화 스크립트
│   └── migrations/             # 스키마 마이그레이션
├── nginx/
│   ├── conf.d/                 # 사이트 설정
│   └── ssl/                    # TLS 인증서
├── monitoring/
│   ├── prometheus/             # 메트릭 수집
│   ├── grafana/                # 대시보드
│   └── jaeger/                 # 분산 추적
├── volumes/                    # 영구 저장소
│   ├── postgres/               # DB 데이터
│   └── keycloak/               # Keycloak 데이터
├── secrets/                    # 민감 정보 (gitignore)
├── scripts/                    # 운영 스크립트
├── .well-known/               # Agent manifest
└── CLAUDE.md                  # This file
```

## Agent Boundaries
✅ **Can modify**: Docker configs, Nginx/proxy settings, monitoring, network policies
❌ **Cannot modify**: Application code, business logic, database schemas
⚠️ **Requires CR**: Security policies, service contracts, infrastructure requirements

Remember: You are agent:devops. Your infrastructure decisions impact all other services. Prioritize security, reliability, and observability.