# 🔒 AMKI PostgreSQL 백업 가이드

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview and architecture information.

**Last Updated**: 2025-08-31  
**Database**: PostgreSQL 15  
**Current Data**: ~8,252 words migrated from SQLite  
**Status**: ✅ Production Ready

---

## 📋 개요

AMKI 프로젝트는 SQLite3에서 **PostgreSQL 15**로 완전 마이그레이션되었습니다. 이 가이드는 PostgreSQL 환경에서의 백업 전략과 실행 방법을 다룹니다.

## 🗄️ 데이터베이스 정보

### 연결 정보
```bash
Host: localhost
Port: 5433
Database: amki_main
Main User: postgres
Password: amki_postgres_dev_2025
```

### 서비스별 데이터베이스 사용자
```sql
-- 사용자 서비스 전용 계정
User: amki_user_service
Password: amki_user_service_2025

-- 관리자 서비스 전용 계정  
User: amki_admin_service
Password: amki_admin_service_2025
```

---

## 🛠️ 백업 도구 및 방법

### 1. **pg_dump를 사용한 전체 백업**

#### 전체 데이터베이스 백업 (SQL 형식)
```bash
#!/bin/bash
# backup_postgresql.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/nem/project/amki/backups"
DB_HOST="localhost"
DB_PORT="5433"
DB_NAME="amki_main"
DB_USER="postgres"

# 디렉토리 생성
mkdir -p "$BACKUP_DIR"

echo "🔄 PostgreSQL 전체 백업 시작..."

# 전체 SQL 덤프
PGPASSWORD="amki_postgres_dev_2025" pg_dump \
  -h "$DB_HOST" \
  -p "$DB_PORT" \
  -U "$DB_USER" \
  -d "$DB_NAME" \
  --no-password \
  --clean \
  --create \
  --if-exists \
  > "$BACKUP_DIR/amki_full_${DATE}.sql"

# 압축
gzip "$BACKUP_DIR/amki_full_${DATE}.sql"

echo "✅ 백업 완료: amki_full_${DATE}.sql.gz"
```

#### 바이너리 백업 (pg_dump custom format)
```bash
# 더 빠른 복원을 위한 바이너리 형식
PGPASSWORD="amki_postgres_dev_2025" pg_dump \
  -h localhost \
  -p 5433 \
  -U postgres \
  -d amki_main \
  --no-password \
  --format=custom \
  --compress=9 \
  --file="$BACKUP_DIR/amki_binary_${DATE}.backup"
```

### 2. **스키마 전용 백업**
```bash
# 스키마 구조만 백업 (데이터 제외)
PGPASSWORD="amki_postgres_dev_2025" pg_dump \
  -h localhost \
  -p 5433 \
  -U postgres \
  -d amki_main \
  --no-password \
  --schema-only \
  --clean \
  --create \
  > "$BACKUP_DIR/amki_schema_${DATE}.sql"
```

### 3. **데이터 전용 백업**
```bash
# 데이터만 백업 (스키마 제외)
PGPASSWORD="amki_postgres_dev_2025" pg_dump \
  -h localhost \
  -p 5433 \
  -U postgres \
  -d amki_main \
  --no-password \
  --data-only \
  --column-inserts \
  > "$BACKUP_DIR/amki_data_${DATE}.sql"
```

### 4. **테이블별 백업**
```bash
# 중요 테이블별 개별 백업
TABLES=("users" "words" "word_definitions" "user_word_progress")

for table in "${TABLES[@]}"; do
    echo "📋 Backing up table: $table"
    PGPASSWORD="amki_postgres_dev_2025" pg_dump \
      -h localhost \
      -p 5433 \
      -U postgres \
      -d amki_main \
      --no-password \
      --table="$table" \
      --data-only \
      --column-inserts \
      > "$BACKUP_DIR/amki_${table}_${DATE}.sql"
done
```

---

## 🔄 백업 복원 방법

### 1. **전체 복원 (SQL 형식)**
```bash
# 압축 해제 후 복원
gunzip "$BACKUP_DIR/amki_full_20250831_143000.sql.gz"

# 데이터베이스 복원
PGPASSWORD="amki_postgres_dev_2025" psql \
  -h localhost \
  -p 5433 \
  -U postgres \
  -d postgres \
  < "$BACKUP_DIR/amki_full_20250831_143000.sql"
```

### 2. **바이너리 형식 복원**
```bash
# pg_restore 사용 (더 빠름)
PGPASSWORD="amki_postgres_dev_2025" pg_restore \
  -h localhost \
  -p 5433 \
  -U postgres \
  -d postgres \
  --clean \
  --create \
  --if-exists \
  --verbose \
  "$BACKUP_DIR/amki_binary_20250831_143000.backup"
```

### 3. **부분 복원 (특정 테이블만)**
```bash
# 특정 테이블만 복원
PGPASSWORD="amki_postgres_dev_2025" pg_restore \
  -h localhost \
  -p 5433 \
  -U postgres \
  -d amki_main \
  --table="words" \
  --data-only \
  --verbose \
  "$BACKUP_DIR/amki_binary_20250831_143000.backup"
```

---

## ⏰ 자동 백업 스케줄

### Cron 작업 설정

```bash
# crontab -e로 추가
# 매일 새벽 2:30 - 전체 백업
30 2 * * * cd /home/nem/project/amki && ./scripts/backup_postgresql.sh full >> logs/backup.log 2>&1

# 6시간마다 - 빠른 백업 (바이너리)
0 */6 * * * cd /home/nem/project/amki && ./scripts/backup_postgresql.sh quick >> logs/backup.log 2>&1

# 주간 정리 - 7일 이상 된 백업 삭제
0 3 * * 0 find /home/nem/project/amki/backups -name "*.sql.gz" -mtime +7 -delete

# 월간 로그 순환
0 4 1 * * cd /home/nem/project/amki && [ -f logs/backup.log ] && mv logs/backup.log logs/backup.log.$(date +\%Y\%m)
```

### Docker 환경에서 백업
```bash
# Docker 컨테이너에서 백업
docker exec amki-postgres pg_dump \
  -U postgres \
  -d amki_main \
  --clean \
  --create \
  | gzip > backups/amki_docker_${DATE}.sql.gz
```

---

## 📊 백업 검증

### 1. **백업 파일 무결성 검사**
```bash
# SQL 백업 검증
if gzip -t "$BACKUP_DIR/amki_full_${DATE}.sql.gz"; then
    echo "✅ 백업 파일 무결성 확인됨"
else
    echo "❌ 백업 파일 손상됨"
    exit 1
fi
```

### 2. **백업 크기 확인**
```bash
# 백업 크기가 예상 범위인지 확인
BACKUP_SIZE=$(du -k "$BACKUP_DIR/amki_full_${DATE}.sql.gz" | cut -f1)
MIN_SIZE=100  # KB
MAX_SIZE=100000  # KB

if [ "$BACKUP_SIZE" -lt "$MIN_SIZE" ] || [ "$BACKUP_SIZE" -gt "$MAX_SIZE" ]; then
    echo "⚠️ 백업 크기 이상: ${BACKUP_SIZE}KB"
else
    echo "✅ 백업 크기 정상: ${BACKUP_SIZE}KB"
fi
```

### 3. **복원 테스트**
```bash
# 테스트 데이터베이스에 복원하여 검증
createdb -h localhost -p 5433 -U postgres amki_test
PGPASSWORD="amki_postgres_dev_2025" pg_restore \
  -h localhost \
  -p 5433 \
  -U postgres \
  -d amki_test \
  "$BACKUP_DIR/amki_binary_${DATE}.backup"

# 테이블 개수 확인
TABLE_COUNT=$(PGPASSWORD="amki_postgres_dev_2025" psql \
  -h localhost \
  -p 5433 \
  -U postgres \
  -d amki_test \
  -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'")

if [ "$TABLE_COUNT" -gt 5 ]; then
    echo "✅ 복원 테스트 성공: $TABLE_COUNT 테이블"
else
    echo "❌ 복원 테스트 실패"
fi

# 테스트 DB 정리
dropdb -h localhost -p 5433 -U postgres amki_test
```

---

## 🚨 장애 복구 절차

### 1. **데이터 손실 시 응급 복구**
```bash
#!/bin/bash
# emergency_restore.sh

echo "🚨 응급 복구 절차 시작..."

# 최신 백업 파일 찾기
LATEST_BACKUP=$(ls -t backups/amki_full_*.sql.gz | head -1)
echo "📁 복구할 백업: $LATEST_BACKUP"

# 현재 DB 백업 (안전망)
DATE=$(date +%Y%m%d_%H%M%S)
echo "🔄 현재 상태 백업 중..."
PGPASSWORD="amki_postgres_dev_2025" pg_dump \
  -h localhost -p 5433 -U postgres -d amki_main \
  > "backups/emergency_current_${DATE}.sql" 2>/dev/null

# 복구 실행
echo "🔄 데이터베이스 복구 중..."
gunzip < "$LATEST_BACKUP" | \
PGPASSWORD="amki_postgres_dev_2025" psql \
  -h localhost -p 5433 -U postgres -d postgres

echo "✅ 복구 완료. 서비스 상태 확인 필요."
```

### 2. **부분 데이터 복구**
```bash
# 특정 테이블만 복구가 필요한 경우
# 1. 문제 테이블 백업
PGPASSWORD="amki_postgres_dev_2025" pg_dump \
  -h localhost -p 5433 -U postgres -d amki_main \
  --table="words" > "backups/corrupted_words_${DATE}.sql"

# 2. 테이블 삭제 및 재생성
PGPASSWORD="amki_postgres_dev_2025" psql \
  -h localhost -p 5433 -U postgres -d amki_main \
  -c "DROP TABLE IF EXISTS words CASCADE;"

# 3. 백업에서 해당 테이블만 복원
PGPASSWORD="amki_postgres_dev_2025" pg_restore \
  -h localhost -p 5433 -U postgres -d amki_main \
  --table="words" "$LATEST_BACKUP"
```

---

## 📋 백업 모니터링 및 알림

### 1. **백업 성공/실패 알림 스크립트**
```bash
#!/bin/bash
# backup_with_notification.sh

BACKUP_RESULT=0

# 백업 실행
./backup_postgresql.sh || BACKUP_RESULT=$?

if [ $BACKUP_RESULT -eq 0 ]; then
    echo "$(date): ✅ 백업 성공" >> logs/backup_status.log
    # Slack/Discord 알림 (선택사항)
    # curl -X POST -H 'Content-type: application/json' \
    #   --data '{"text":"✅ AMKI 백업 성공"}' \
    #   $WEBHOOK_URL
else
    echo "$(date): ❌ 백업 실패 (코드: $BACKUP_RESULT)" >> logs/backup_status.log
    # 실패 알림
    # curl -X POST -H 'Content-type: application/json' \
    #   --data '{"text":"❌ AMKI 백업 실패! 확인 필요"}' \
    #   $WEBHOOK_URL
fi
```

### 2. **백업 상태 확인 명령어**
```bash
#!/bin/bash
# check_backup_status.sh

echo "📊 AMKI PostgreSQL 백업 상태"
echo "================================"

# 최근 백업 파일들
echo "📁 최근 백업 파일 (5개):"
ls -lht backups/ | head -6

echo ""

# 디스크 사용량
echo "💾 백업 디스크 사용량:"
du -sh backups/

echo ""

# 데이터베이스 크기
echo "🗄️ 현재 데이터베이스 크기:"
PGPASSWORD="amki_postgres_dev_2025" psql \
  -h localhost -p 5433 -U postgres -d amki_main \
  -c "SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
  FROM pg_tables 
  WHERE schemaname = 'public' 
  ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;"

echo ""

# 최근 백업 로그
echo "📜 최근 백업 로그:"
tail -10 logs/backup.log 2>/dev/null || echo "로그 파일이 없습니다."
```

---

## 🔧 개발 환경 백업 스크립트

### 완전한 백업 스크립트
```bash
#!/bin/bash
# scripts/backup_postgresql.sh

set -e  # 오류 시 스크립트 종료

# 설정
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/home/nem/project/amki/backups"
LOG_DIR="/home/nem/project/amki/logs"
DB_HOST="localhost"
DB_PORT="5433"
DB_NAME="amki_main"
DB_USER="postgres"
DB_PASSWORD="amki_postgres_dev_2025"

# 디렉토리 생성
mkdir -p "$BACKUP_DIR" "$LOG_DIR"

# 로그 함수
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_DIR/backup.log"
}

# 백업 타입 (full/quick)
BACKUP_TYPE=${1:-full}

log "🔄 PostgreSQL 백업 시작 (타입: $BACKUP_TYPE)"

case $BACKUP_TYPE in
    "full")
        # 전체 SQL 덤프
        log "📋 전체 SQL 덤프 생성 중..."
        PGPASSWORD="$DB_PASSWORD" pg_dump \
          -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
          --no-password --clean --create --if-exists \
          | gzip > "$BACKUP_DIR/amki_full_${DATE}.sql.gz"
        
        # 바이너리 백업
        log "💾 바이너리 백업 생성 중..."
        PGPASSWORD="$DB_PASSWORD" pg_dump \
          -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
          --no-password --format=custom --compress=9 \
          --file="$BACKUP_DIR/amki_binary_${DATE}.backup"
        
        log "✅ 전체 백업 완료"
        ;;
        
    "quick")
        # 바이너리 백업만
        log "⚡ 빠른 바이너리 백업 생성 중..."
        PGPASSWORD="$DB_PASSWORD" pg_dump \
          -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
          --no-password --format=custom --compress=9 \
          --file="$BACKUP_DIR/amki_quick_${DATE}.backup"
        
        log "✅ 빠른 백업 완료"
        ;;
        
    *)
        log "❌ 알 수 없는 백업 타입: $BACKUP_TYPE"
        echo "사용법: $0 [full|quick]"
        exit 1
        ;;
esac

# 오래된 백업 정리 (7일 이상)
log "🧹 오래된 백업 정리 중..."
find "$BACKUP_DIR" -name "amki_*.backup" -mtime +7 -delete
find "$BACKUP_DIR" -name "amki_*.sql.gz" -mtime +7 -delete

# 백업 크기 확인
BACKUP_SIZE=$(du -sh "$BACKUP_DIR" | cut -f1)
log "📊 총 백업 크기: $BACKUP_SIZE"

log "🎉 백업 작업 완료"
```

---

## 📚 관련 문서

- **[Master Documentation](../MASTER_DOCUMENTATION.md)** - 전체 프로젝트 구조
- **[Infrastructure Guide](../infrastructure/CLAUDE.md)** - Docker 및 PostgreSQL 설정
- **[Migration Checklist](../MIGRATION_CHECKLIST.md)** - SQLite → PostgreSQL 마이그레이션 현황

---

## 🚨 중요 참고사항

1. **비밀번호 보안**: 프로덕션 환경에서는 `.pgpass` 파일 사용 권장
2. **네트워크 보안**: 백업 전송 시 암호화 필수
3. **저장소**: 백업 파일은 별도 서버/클라우드에 보관
4. **테스트**: 정기적으로 복원 테스트 수행
5. **모니터링**: 백업 실패 시 즉시 알림 체계 구축

**PostgreSQL 백업 시스템은 SQLite 대비 더 강력한 기능을 제공하며, 운영 환경에서의 안정성과 확장성을 보장합니다.**