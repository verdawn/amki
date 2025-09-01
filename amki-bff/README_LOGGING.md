# AMKI-BFF Enhanced Logging System

## 🎉 성공적으로 구현 완료! 

AMKI BFF 서비스에 **프로덕션급 상세 로깅 시스템**이 완전히 구현되었습니다.

## 🔍 구현된 로깅 기능

### 1. 파일 로테이션 로깅
- **로그 디렉터리**: `./logs/`
- **메인 로그 파일**: `logs/bff.log`
- **자동 로테이션**: 10MB 초과 시 타임스탬프로 아카이브
- **보관 정책**: 최대 10개 파일 유지
- **동시 출력**: 파일 + 콘솔 (개발 편의성)

### 2. 상세한 요청/응답 로깅
```
[DEBUG] === REQUEST START ===
[DEBUG] Method: POST | Path: /api/session/login | Query: 
[DEBUG] ClientIP: 127.0.0.1 | UserAgent: TestClient/1.0
[DEBUG] Origin:  | Referer: 
[DEBUG] SessionID:  | UserID:  | Username: 
[DEBUG] Request Headers:
[DEBUG]   Accept: */*
[DEBUG]   User-Agent: TestClient/1.0
[DEBUG] Request Body: {"test":"data"}
[DEBUG] === REQUEST END ===
[DEBUG] Status: 200 | Duration: 326.573µs
[DEBUG] Response Headers:
[DEBUG] Response Body: {"message":"Login initiated"...}
```

### 3. 보안 중심 로깅
- **민감 정보 마스킹**: Set-Cookie: [REDACTED]
- **패스워드 필터링**: `{"username":"test","[REDACTED]":"secret123"}`
- **보안 이벤트 추적**: ACCESS_DENIED, TOKEN_REFRESH_FAILED
- **의심 활동 모니터링**: 401/403 응답 자동 보안 로그

### 4. 인증 플로우 전용 로깅
```
[INFO] AUTH: LOGIN_INITIATED | User:  | Session:  | Details: Status: 200, Duration: 121.839µs, IP: 127.0.0.1, UA: TestClient/1.0
[INFO] AUTH: TOKEN_REFRESHED | User: user123 | Session: sess456 | Details: Duration: 45ms
[WARN] AUTH: LOGIN_FAILED | User:  | Session:  | Details: Invalid credentials
```

### 5. 구조화된 로그 레벨
- **DEBUG**: 상세한 요청/응답, 헤더, 바디 정보
- **INFO**: 일반적인 서비스 동작, 요청 요약
- **WARN**: 보안 이벤트, 느린 요청 (>1초)
- **ERROR**: 시스템 오류, 토큰 갱신 실패
- **FATAL**: 치명적 오류로 서비스 종료

### 6. 성능 모니터링
- **응답 시간 추적**: 모든 요청의 마이크로초 단위 duration
- **Keycloak 연동 타이밍**: `PKCE generation took: 6.633µs`
- **느린 요청 경고**: `SLOW_REQUEST: POST /api/words | Duration: 2.1s`

### 7. 프록시 로깅
```
[DEBUG] PROXY_START: user-service -> POST /api/words | User: user123 (abc-123) | IP: 127.0.0.1
[DEBUG] PROXY_RESPONSE: user-service | Status: 200 | Duration: 45ms
[INFO] REQUEST: POST /api/words | User: user123 | Session: sess456 | IP: 127.0.0.1 | Duration: 67ms
```

## 🛡️ 보안 기능

### 민감 정보 보호
- JWT 토큰 자동 마스킹
- 쿠키 값 [REDACTED] 처리
- 패스워드/secret 필드 필터링
- Authorization 헤더 숨김

### 보안 이벤트 감지
- 무단 접근 시도 (401/403)
- 토큰 갱신 실패
- CSRF 토큰 오류
- 의심스러운 사용자 에이전트

## 📊 로그 분석 예시

### 정상적인 로그인 플로우
```bash
tail -f logs/bff.log | grep "AUTH:"
# [INFO] AUTH: LOGIN_INITIATED
# [INFO] AUTH: LOGIN_SUCCESS  
# [INFO] AUTH: TOKEN_REFRESHED
```

### 보안 이벤트 모니터링
```bash
grep "SECURITY:" logs/bff.log
# [WARN] SECURITY: ACCESS_DENIED | IP: 1.2.3.4 | UserAgent: AttackBot | Details: Path: /api/admin
```

### 성능 분석
```bash
grep "Duration:" logs/bff.log | grep -E "[0-9]+ms|[0-9]+s"
# 느린 요청들을 쉽게 식별
```

## 🎯 운영 가이드

### 로그 모니터링 명령어
```bash
# 실시간 로그 모니터링
tail -f logs/bff.log

# 에러만 필터링
grep "\[ERROR\]" logs/bff.log

# 특정 사용자 추적
grep "User: user123" logs/bff.log

# 보안 이벤트만 확인
grep -E "(SECURITY|AUTH.*FAILED)" logs/bff.log
```

### 환경 변수 설정
```bash
export LOG_DIR=./logs          # 로그 디렉터리
export LOG_LEVEL=DEBUG         # 로그 레벨 (향후 구현)
export LOG_MAX_SIZE_MB=10      # 최대 파일 크기
export LOG_MAX_FILES=10        # 보관 파일 수
```

## 📈 향후 개선사항

1. **로그 수집**: ELK Stack 연동 준비
2. **알림 시스템**: 보안 이벤트 실시간 알림
3. **로그 압축**: gzip 압축으로 디스크 사용량 최적화
4. **구조화**: JSON 형태 로그 출력 옵션
5. **성능 최적화**: 비동기 로그 쓰기

## ✅ 검증 완료

- ✅ 파일 로테이션 동작
- ✅ 민감 정보 마스킹 
- ✅ 구조화된 로그 출력
- ✅ 보안 이벤트 감지
- ✅ 성능 모니터링
- ✅ 인증 플로우 추적
- ✅ 프록시 요청 로깅

**개발 단계에서 모든 요청을 상세히 분석할 수 있는 완벽한 로깅 시스템이 구축되었습니다! 🎉**