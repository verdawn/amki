#!/bin/bash

# AMKI PostgreSQL Database Backup Script
# Usage: ./postgresql_backup.sh [quick|full]

set -e  # Exit on any error

# Configuration
DB_HOST="localhost"
DB_PORT="5433"
DB_NAME="amki_main"
DB_USER="postgres"
DB_PASSWORD="amki_postgres_dev_2025"

BACKUP_DIR="/home/nem/project/amki/backups"
LOG_DIR="/home/nem/project/amki/logs"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Create directories
mkdir -p "$BACKUP_DIR" "$LOG_DIR"

# Logging function
log() {
    echo -e "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_DIR/backup.log"
}

# Function to test database connection
test_connection() {
    log "${BLUE}🔌 Testing database connection...${NC}"
    
    if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1;" >/dev/null 2>&1; then
        log "${GREEN}✅ Database connection successful${NC}"
        return 0
    else
        log "${RED}❌ Database connection failed${NC}"
        return 1
    fi
}

# Function to get database statistics
show_stats() {
    log "\n${BLUE}📊 Database Statistics:${NC}"
    
    # Database size
    DB_SIZE=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "SELECT pg_size_pretty(pg_database_size('$DB_NAME'));")
    log "   💾 Database size: $(echo $DB_SIZE | xargs)"
    
    # Table statistics
    tables=("users" "words" "word_definitions" "user_word_progress" "study_sessions")
    for table in "${tables[@]}"; do
        count=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -t -c "SELECT COUNT(*) FROM $table;" 2>/dev/null | xargs)
        if [ $? -eq 0 ] && [ -n "$count" ]; then
            log "   📋 $table: $count records"
        else
            log "   ❌ $table: Error reading or table not found"
        fi
    done
}

# Function to create SQL dump backup
create_sql_backup() {
    local backup_file="$BACKUP_DIR/amki_full_${TIMESTAMP}.sql"
    
    log "${BLUE}📋 Creating SQL dump backup...${NC}"
    
    if PGPASSWORD="$DB_PASSWORD" pg_dump \
        -h "$DB_HOST" \
        -p "$DB_PORT" \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        --no-password \
        --clean \
        --create \
        --if-exists \
        --verbose \
        > "$backup_file" 2>> "$LOG_DIR/backup.log"; then
        
        # Compress the backup
        gzip "$backup_file"
        backup_file="${backup_file}.gz"
        
        # Get file size
        local size=$(du -h "$backup_file" | cut -f1)
        log "${GREEN}✅ SQL backup created: $(basename $backup_file) ($size)${NC}"
        echo "$backup_file"
        return 0
    else
        log "${RED}❌ Failed to create SQL backup${NC}"
        rm -f "$backup_file" 2>/dev/null
        return 1
    fi
}

# Function to create binary backup
create_binary_backup() {
    local backup_file="$BACKUP_DIR/amki_binary_${TIMESTAMP}.backup"
    
    log "${BLUE}💾 Creating binary backup...${NC}"
    
    if PGPASSWORD="$DB_PASSWORD" pg_dump \
        -h "$DB_HOST" \
        -p "$DB_PORT" \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        --no-password \
        --format=custom \
        --compress=9 \
        --verbose \
        --file="$backup_file" \
        2>> "$LOG_DIR/backup.log"; then
        
        # Get file size
        local size=$(du -h "$backup_file" | cut -f1)
        log "${GREEN}✅ Binary backup created: $(basename $backup_file) ($size)${NC}"
        echo "$backup_file"
        return 0
    else
        log "${RED}❌ Failed to create binary backup${NC}"
        rm -f "$backup_file" 2>/dev/null
        return 1
    fi
}

# Function to create schema-only backup
create_schema_backup() {
    local backup_file="$BACKUP_DIR/amki_schema_${TIMESTAMP}.sql"
    
    log "${CYAN}🏗️  Creating schema-only backup...${NC}"
    
    if PGPASSWORD="$DB_PASSWORD" pg_dump \
        -h "$DB_HOST" \
        -p "$DB_PORT" \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        --no-password \
        --schema-only \
        --clean \
        --create \
        --if-exists \
        > "$backup_file" 2>> "$LOG_DIR/backup.log"; then
        
        local size=$(du -h "$backup_file" | cut -f1)
        log "${GREEN}✅ Schema backup created: $(basename $backup_file) ($size)${NC}"
        return 0
    else
        log "${RED}❌ Failed to create schema backup${NC}"
        rm -f "$backup_file" 2>/dev/null
        return 1
    fi
}

# Function to verify backup integrity
verify_backup() {
    local backup_file="$1"
    local backup_type="$2"
    
    log "${BLUE}🔍 Verifying backup integrity...${NC}"
    
    if [ ! -f "$backup_file" ]; then
        log "${RED}❌ Backup file not found: $backup_file${NC}"
        return 1
    fi
    
    case "$backup_type" in
        "binary")
            # Test binary backup by listing its contents
            if PGPASSWORD="$DB_PASSWORD" pg_restore --list "$backup_file" >/dev/null 2>&1; then
                log "${GREEN}✅ Binary backup integrity verified${NC}"
                return 0
            else
                log "${RED}❌ Binary backup integrity check failed${NC}"
                return 1
            fi
            ;;
        "sql")
            # Test SQL backup by checking if it's a valid gzip file and has content
            if file "$backup_file" | grep -q "gzip compressed"; then
                if [ $(zcat "$backup_file" | wc -l) -gt 10 ]; then
                    log "${GREEN}✅ SQL backup integrity verified${NC}"
                    return 0
                else
                    log "${RED}❌ SQL backup appears to be empty${NC}"
                    return 1
                fi
            else
                log "${RED}❌ SQL backup is not properly compressed${NC}"
                return 1
            fi
            ;;
        *)
            log "${YELLOW}⚠️  Unknown backup type, skipping verification${NC}"
            return 0
            ;;
    esac
}

# Function to clean old backups
clean_old_backups() {
    log "\n${YELLOW}🧹 Cleaning old backups (keeping last 7 days)...${NC}"
    
    # Find and remove backups older than 7 days
    local removed_count=0
    
    # Clean SQL backups
    find "$BACKUP_DIR" -name "amki_full_*.sql.gz" -mtime +7 -type f | while read file; do
        rm -f "$file" && log "${YELLOW}🗑️  Removed old backup: $(basename $file)${NC}"
        ((removed_count++))
    done
    
    # Clean binary backups
    find "$BACKUP_DIR" -name "amki_binary_*.backup" -mtime +7 -type f | while read file; do
        rm -f "$file" && log "${YELLOW}🗑️  Removed old backup: $(basename $file)${NC}"
        ((removed_count++))
    done
    
    # Clean schema backups
    find "$BACKUP_DIR" -name "amki_schema_*.sql" -mtime +7 -type f | while read file; do
        rm -f "$file" && log "${YELLOW}🗑️  Removed old backup: $(basename $file)${NC}"
        ((removed_count++))
    done
    
    if [ $removed_count -eq 0 ]; then
        log "${GREEN}✅ No old backups to remove${NC}"
    fi
}

# Function to send notification (can be extended for Slack/Discord)
send_notification() {
    local status="$1"
    local message="$2"
    
    if [ "$status" = "success" ]; then
        log "${GREEN}📧 Backup completed successfully${NC}"
    else
        log "${RED}📧 Backup failed: $message${NC}"
        # Future: Add webhook notification here
        # curl -X POST -H 'Content-type: application/json' \
        #   --data "{\"text\":\"❌ AMKI PostgreSQL 백업 실패: $message\"}" \
        #   $WEBHOOK_URL
    fi
}

# Main backup function
main() {
    local mode="${1:-full}"
    
    log "${BLUE}🔄 Starting AMKI PostgreSQL backup...${NC}"
    log "   🎯 Mode: $mode"
    log "   📅 Timestamp: $TIMESTAMP"
    log "   🏠 Host: $DB_HOST:$DB_PORT"
    log "   🗄️  Database: $DB_NAME"
    
    # Test database connection
    if ! test_connection; then
        send_notification "error" "Database connection failed"
        exit 1
    fi
    
    # Show database statistics
    show_stats
    
    # Perform backup based on mode
    local backup_success=0
    local binary_file=""
    local sql_file=""
    
    case "$mode" in
        "full")
            log "\n${BLUE}🔄 Creating full backup (SQL + Binary + Schema)...${NC}"
            
            # Create SQL backup
            sql_file=$(create_sql_backup)
            if [ $? -eq 0 ]; then
                verify_backup "$sql_file" "sql"
            else
                backup_success=1
            fi
            
            # Create binary backup
            binary_file=$(create_binary_backup)
            if [ $? -eq 0 ]; then
                verify_backup "$binary_file" "binary"
            else
                backup_success=1
            fi
            
            # Create schema backup
            create_schema_backup
            ;;
            
        "quick")
            log "\n${BLUE}⚡ Creating quick backup (Binary only)...${NC}"
            
            binary_file=$(create_binary_backup)
            if [ $? -eq 0 ]; then
                verify_backup "$binary_file" "binary"
            else
                backup_success=1
            fi
            ;;
            
        "sql")
            log "\n${BLUE}📋 Creating SQL backup only...${NC}"
            
            sql_file=$(create_sql_backup)
            if [ $? -eq 0 ]; then
                verify_backup "$sql_file" "sql"
            else
                backup_success=1
            fi
            ;;
            
        *)
            log "${RED}❌ Invalid backup mode: $mode${NC}"
            log "${YELLOW}Usage: $0 [full|quick|sql]${NC}"
            exit 1
            ;;
    esac
    
    # Clean old backups
    clean_old_backups
    
    # Show final status
    if [ $backup_success -eq 0 ]; then
        local total_size=$(du -sh "$BACKUP_DIR" | cut -f1)
        log "\n${GREEN}🎉 PostgreSQL backup completed successfully!${NC}"
        log "${BLUE}📁 Backup location: $BACKUP_DIR${NC}"
        log "${BLUE}📊 Total backup size: $total_size${NC}"
        send_notification "success"
    else
        log "\n${RED}❌ Backup completed with errors${NC}"
        send_notification "error" "Some backup operations failed"
        exit 1
    fi
}

# Check prerequisites
check_prerequisites() {
    local missing_tools=()
    
    # Check if pg_dump is installed
    if ! command -v pg_dump &> /dev/null; then
        missing_tools+=("postgresql-client")
    fi
    
    # Check if psql is installed
    if ! command -v psql &> /dev/null; then
        missing_tools+=("postgresql-client")
    fi
    
    if [ ${#missing_tools[@]} -gt 0 ]; then
        log "${RED}❌ Missing required tools: ${missing_tools[*]}${NC}"
        log "${YELLOW}Install with: sudo apt install postgresql-client${NC}"
        exit 1
    fi
}

# Show usage information
show_usage() {
    echo "AMKI PostgreSQL Backup Script"
    echo ""
    echo "Usage: $0 [MODE]"
    echo ""
    echo "Modes:"
    echo "  full  - Complete backup (SQL dump + Binary + Schema) [default]"
    echo "  quick - Quick binary backup only"
    echo "  sql   - SQL dump backup only"
    echo ""
    echo "Examples:"
    echo "  $0          # Full backup"
    echo "  $0 full     # Full backup"
    echo "  $0 quick    # Quick backup"
    echo "  $0 sql      # SQL dump only"
    echo ""
}

# Handle command line arguments
if [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
    show_usage
    exit 0
fi

# Check prerequisites and run main function
check_prerequisites
main "$@"