#!/bin/bash

# AMKI PostgreSQL Database Restore Script
# Usage: ./postgresql_restore.sh [backup_file]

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
mkdir -p "$LOG_DIR"

# Logging function
log() {
    echo -e "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_DIR/restore.log"
}

# Function to test database connection
test_connection() {
    log "${BLUE}🔌 Testing database connection...${NC}"
    
    if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres -c "SELECT 1;" >/dev/null 2>&1; then
        log "${GREEN}✅ Database connection successful${NC}"
        return 0
    else
        log "${RED}❌ Database connection failed${NC}"
        return 1
    fi
}

# Function to backup current database before restore
backup_current_db() {
    log "${YELLOW}🔄 Creating safety backup of current database...${NC}"
    
    local safety_backup="$BACKUP_DIR/safety_backup_${TIMESTAMP}.backup"
    
    if PGPASSWORD="$DB_PASSWORD" pg_dump \
        -h "$DB_HOST" \
        -p "$DB_PORT" \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        --no-password \
        --format=custom \
        --compress=9 \
        --file="$safety_backup" \
        2>> "$LOG_DIR/restore.log"; then
        
        log "${GREEN}✅ Safety backup created: $(basename $safety_backup)${NC}"
        return 0
    else
        log "${YELLOW}⚠️  Could not create safety backup (database might not exist)${NC}"
        return 0  # Don't fail if database doesn't exist
    fi
}

# Function to detect backup type
detect_backup_type() {
    local backup_file="$1"
    
    if [ ! -f "$backup_file" ]; then
        log "${RED}❌ Backup file not found: $backup_file${NC}"
        return 1
    fi
    
    # Check file extension and content
    if [[ "$backup_file" == *.backup ]]; then
        echo "binary"
    elif [[ "$backup_file" == *.sql.gz ]]; then
        echo "sql_gz"
    elif [[ "$backup_file" == *.sql ]]; then
        echo "sql"
    else
        # Try to detect by content
        if file "$backup_file" | grep -q "PostgreSQL custom database dump"; then
            echo "binary"
        elif file "$backup_file" | grep -q "gzip compressed"; then
            echo "sql_gz"
        elif head -1 "$backup_file" | grep -q "PostgreSQL database dump"; then
            echo "sql"
        else
            echo "unknown"
        fi
    fi
}

# Function to restore from binary backup
restore_binary_backup() {
    local backup_file="$1"
    
    log "${BLUE}💾 Restoring from binary backup...${NC}"
    
    # Drop existing database connections
    PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres \
        -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DB_NAME';" \
        >/dev/null 2>&1 || true
    
    # Restore database
    if PGPASSWORD="$DB_PASSWORD" pg_restore \
        -h "$DB_HOST" \
        -p "$DB_PORT" \
        -U "$DB_USER" \
        -d postgres \
        --clean \
        --create \
        --if-exists \
        --verbose \
        "$backup_file" \
        2>> "$LOG_DIR/restore.log"; then
        
        log "${GREEN}✅ Binary backup restored successfully${NC}"
        return 0
    else
        log "${RED}❌ Failed to restore binary backup${NC}"
        return 1
    fi
}

# Function to restore from SQL backup
restore_sql_backup() {
    local backup_file="$1"
    local is_compressed="$2"
    
    log "${BLUE}📋 Restoring from SQL backup...${NC}"
    
    if [ "$is_compressed" = "true" ]; then
        if zcat "$backup_file" | PGPASSWORD="$DB_PASSWORD" psql \
            -h "$DB_HOST" \
            -p "$DB_PORT" \
            -U "$DB_USER" \
            -d postgres \
            2>> "$LOG_DIR/restore.log"; then
            
            log "${GREEN}✅ Compressed SQL backup restored successfully${NC}"
            return 0
        else
            log "${RED}❌ Failed to restore compressed SQL backup${NC}"
            return 1
        fi
    else
        if PGPASSWORD="$DB_PASSWORD" psql \
            -h "$DB_HOST" \
            -p "$DB_PORT" \
            -U "$DB_USER" \
            -d postgres \
            -f "$backup_file" \
            2>> "$LOG_DIR/restore.log"; then
            
            log "${GREEN}✅ SQL backup restored successfully${NC}"
            return 0
        else
            log "${RED}❌ Failed to restore SQL backup${NC}"
            return 1
        fi
    fi
}

# Function to verify restore
verify_restore() {
    log "${BLUE}🔍 Verifying database restore...${NC}"
    
    # Check if database exists and is accessible
    if ! PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1;" >/dev/null 2>&1; then
        log "${RED}❌ Database is not accessible after restore${NC}"
        return 1
    fi
    
    # Check main tables exist
    local tables=("users" "words" "word_definitions" "user_word_progress")
    local missing_tables=()
    
    for table in "${tables[@]}"; do
        if ! PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
            -c "SELECT 1 FROM information_schema.tables WHERE table_name='$table';" | grep -q 1; then
            missing_tables+=("$table")
        fi
    done
    
    if [ ${#missing_tables[@]} -gt 0 ]; then
        log "${YELLOW}⚠️  Missing tables after restore: ${missing_tables[*]}${NC}"
        log "${YELLOW}   This might be expected if restoring a partial backup${NC}"
    fi
    
    # Get record counts
    log "${CYAN}📊 Post-restore statistics:${NC}"
    for table in "${tables[@]}"; do
        count=$(PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
            -t -c "SELECT COUNT(*) FROM $table;" 2>/dev/null | xargs)
        if [ $? -eq 0 ] && [ -n "$count" ]; then
            log "   📋 $table: $count records"
        fi
    done
    
    log "${GREEN}✅ Database restore verification completed${NC}"
    return 0
}

# Function to list available backups
list_backups() {
    log "${BLUE}📁 Available backups in $BACKUP_DIR:${NC}"
    
    if [ ! -d "$BACKUP_DIR" ]; then
        log "${YELLOW}⚠️  Backup directory not found: $BACKUP_DIR${NC}"
        return 1
    fi
    
    local backup_files=($(find "$BACKUP_DIR" -name "amki_*" -type f | sort -r))
    
    if [ ${#backup_files[@]} -eq 0 ]; then
        log "${YELLOW}⚠️  No backup files found${NC}"
        return 1
    fi
    
    echo ""
    printf "%-5s %-30s %-15s %-10s %-20s\n" "No." "Filename" "Type" "Size" "Date"
    printf "%-5s %-30s %-15s %-10s %-20s\n" "----" "------------------------------" "---------------" "----------" "--------------------"
    
    local i=1
    for file in "${backup_files[@]}"; do
        local basename=$(basename "$file")
        local size=$(du -h "$file" | cut -f1)
        local date=$(stat -c %y "$file" | cut -d. -f1)
        local type=$(detect_backup_type "$file")
        
        printf "%-5s %-30s %-15s %-10s %-20s\n" "$i" "$basename" "$type" "$size" "$date"
        ((i++))
    done
    echo ""
}

# Function to show usage
show_usage() {
    echo "AMKI PostgreSQL Database Restore Script"
    echo ""
    echo "Usage: $0 [OPTIONS] [BACKUP_FILE]"
    echo ""
    echo "Options:"
    echo "  -l, --list    List available backup files"
    echo "  -h, --help    Show this help message"
    echo ""
    echo "Arguments:"
    echo "  BACKUP_FILE   Path to backup file to restore"
    echo "                If not provided, will list available backups"
    echo ""
    echo "Examples:"
    echo "  $0 -l                                    # List available backups"
    echo "  $0 backups/amki_full_20250831.sql.gz    # Restore specific backup"
    echo "  $0 backups/amki_binary_20250831.backup  # Restore binary backup"
    echo ""
    echo "Supported backup formats:"
    echo "  - PostgreSQL custom format (.backup)"
    echo "  - SQL dump (.sql)"
    echo "  - Compressed SQL dump (.sql.gz)"
    echo ""
}

# Main restore function
main() {
    local backup_file="$1"
    
    log "${BLUE}🔄 Starting AMKI PostgreSQL database restore...${NC}"
    log "   📅 Timestamp: $TIMESTAMP"
    log "   🏠 Host: $DB_HOST:$DB_PORT"
    log "   🗄️  Target Database: $DB_NAME"
    
    # Test database connection
    if ! test_connection; then
        log "${RED}❌ Cannot connect to PostgreSQL server${NC}"
        exit 1
    fi
    
    # If no backup file specified, list available backups
    if [ -z "$backup_file" ]; then
        list_backups
        echo "Please specify a backup file to restore."
        echo "Usage: $0 [backup_file]"
        exit 1
    fi
    
    # Resolve relative paths
    if [[ "$backup_file" != /* ]]; then
        if [[ "$backup_file" == backups/* ]] || [[ -f "$backup_file" ]]; then
            # File exists in current location
            backup_file="$backup_file"
        elif [[ -f "$BACKUP_DIR/$backup_file" ]]; then
            backup_file="$BACKUP_DIR/$backup_file"
        elif [[ -f "$BACKUP_DIR/$(basename $backup_file)" ]]; then
            backup_file="$BACKUP_DIR/$(basename $backup_file)"
        fi
    fi
    
    # Check if backup file exists
    if [ ! -f "$backup_file" ]; then
        log "${RED}❌ Backup file not found: $backup_file${NC}"
        list_backups
        exit 1
    fi
    
    log "   📁 Backup file: $backup_file"
    
    # Detect backup type
    local backup_type=$(detect_backup_type "$backup_file")
    log "   🔍 Backup type: $backup_type"
    
    if [ "$backup_type" = "unknown" ]; then
        log "${RED}❌ Unknown backup file format${NC}"
        exit 1
    fi
    
    # Confirm restore operation
    echo ""
    echo -e "${YELLOW}⚠️  WARNING: This will replace the current database!${NC}"
    echo -e "${YELLOW}   Current database: $DB_NAME${NC}"
    echo -e "${YELLOW}   Backup file: $(basename $backup_file)${NC}"
    echo ""
    read -p "Are you sure you want to proceed? (yes/no): " confirm
    
    if [ "$confirm" != "yes" ]; then
        log "${YELLOW}❌ Restore operation cancelled by user${NC}"
        exit 0
    fi
    
    # Create safety backup
    backup_current_db
    
    # Perform restore based on backup type
    local restore_success=0
    
    case "$backup_type" in
        "binary")
            restore_binary_backup "$backup_file"
            restore_success=$?
            ;;
        "sql_gz")
            restore_sql_backup "$backup_file" true
            restore_success=$?
            ;;
        "sql")
            restore_sql_backup "$backup_file" false
            restore_success=$?
            ;;
        *)
            log "${RED}❌ Unsupported backup type: $backup_type${NC}"
            exit 1
            ;;
    esac
    
    # Verify restore
    if [ $restore_success -eq 0 ]; then
        verify_restore
        log "\n${GREEN}🎉 Database restore completed successfully!${NC}"
        log "${BLUE}💡 Remember to restart application services if needed${NC}"
    else
        log "\n${RED}❌ Database restore failed${NC}"
        log "${YELLOW}💡 Check logs in $LOG_DIR/restore.log for details${NC}"
        log "${YELLOW}💡 Safety backup is available if needed${NC}"
        exit 1
    fi
}

# Handle command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -l|--list)
            list_backups
            exit 0
            ;;
        -h|--help)
            show_usage
            exit 0
            ;;
        -*)
            echo "Unknown option: $1"
            show_usage
            exit 1
            ;;
        *)
            backup_file="$1"
            break
            ;;
    esac
    shift
done

# Check prerequisites
if ! command -v pg_restore &> /dev/null || ! command -v psql &> /dev/null; then
    log "${RED}❌ PostgreSQL client tools not found${NC}"
    log "${YELLOW}Install with: sudo apt install postgresql-client${NC}"
    exit 1
fi

# Run main function
main "$backup_file"