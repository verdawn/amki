#!/bin/bash

# AMKI PostgreSQL Docker Container Backup Script
# Usage: ./postgresql_backup_docker.sh [quick|full]

set -e  # Exit on any error

# Configuration
CONTAINER_NAME="amki-postgres"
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
    
    if docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1;" >/dev/null 2>&1; then
        log "${GREEN}✅ Database connection successful${NC}"
        return 0
    else
        log "${RED}❌ Database connection failed${NC}"
        return 1
    fi
}

# Function to check if container is running
check_container() {
    if ! docker ps | grep -q "$CONTAINER_NAME"; then
        log "${RED}❌ PostgreSQL container '$CONTAINER_NAME' is not running${NC}"
        log "${YELLOW}💡 Start container with: docker compose up -d postgres${NC}"
        return 1
    fi
    return 0
}

# Function to get database statistics
show_stats() {
    log "\n${BLUE}📊 Database Statistics:${NC}"
    
    # Database size
    DB_SIZE=$(docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -d "$DB_NAME" -t -c "SELECT pg_size_pretty(pg_database_size('$DB_NAME'));")
    log "   💾 Database size: $(echo $DB_SIZE | xargs)"
    
    # Table statistics
    tables=("users" "words" "word_definitions" "user_word_progress" "study_sessions")
    for table in "${tables[@]}"; do
        count=$(docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -d "$DB_NAME" -t -c "SELECT COUNT(*) FROM $table;" 2>/dev/null | xargs)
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
    
    if docker exec "$CONTAINER_NAME" pg_dump \
        -U "$DB_USER" \
        -d "$DB_NAME" \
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
    
    if docker exec "$CONTAINER_NAME" pg_dump \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        --format=custom \
        --compress=9 \
        --verbose \
        > "$backup_file" 2>> "$LOG_DIR/backup.log"; then
        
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
    
    if docker exec "$CONTAINER_NAME" pg_dump \
        -U "$DB_USER" \
        -d "$DB_NAME" \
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

# Function to backup using physical copy (additional safety)
create_physical_backup() {
    local backup_dir="$BACKUP_DIR/physical_${TIMESTAMP}"
    local data_dir="/home/nem/project/amki/infrastructure/volumes/postgres-data"
    
    log "${CYAN}🗂️  Creating physical backup...${NC}"
    
    # Stop writes temporarily by creating a checkpoint
    docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -d "$DB_NAME" -c "CHECKPOINT;" >/dev/null 2>&1
    
    # Create physical copy
    if cp -r "$data_dir" "$backup_dir" 2>/dev/null; then
        # Compress the physical backup
        tar -czf "${backup_dir}.tar.gz" -C "$BACKUP_DIR" "$(basename $backup_dir)" 2>/dev/null
        rm -rf "$backup_dir"
        
        local size=$(du -h "${backup_dir}.tar.gz" | cut -f1)
        log "${GREEN}✅ Physical backup created: $(basename ${backup_dir}.tar.gz) ($size)${NC}"
        return 0
    else
        log "${YELLOW}⚠️  Physical backup failed (may require root permissions)${NC}"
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
            if docker exec "$CONTAINER_NAME" pg_restore --list "$backup_file" >/dev/null 2>&1; then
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
    
    local removed_count=0
    
    # Clean SQL backups
    find "$BACKUP_DIR" -name "amki_full_*.sql.gz" -mtime +7 -type f -delete 2>/dev/null && ((removed_count++))
    
    # Clean binary backups
    find "$BACKUP_DIR" -name "amki_binary_*.backup" -mtime +7 -type f -delete 2>/dev/null && ((removed_count++))
    
    # Clean schema backups
    find "$BACKUP_DIR" -name "amki_schema_*.sql" -mtime +7 -type f -delete 2>/dev/null && ((removed_count++))
    
    # Clean physical backups
    find "$BACKUP_DIR" -name "physical_*.tar.gz" -mtime +7 -type f -delete 2>/dev/null && ((removed_count++))
    
    log "${GREEN}✅ Cleanup completed${NC}"
}

# Function to send notification
send_notification() {
    local status="$1"
    local message="$2"
    
    if [ "$status" = "success" ]; then
        log "${GREEN}📧 Backup completed successfully${NC}"
    else
        log "${RED}📧 Backup failed: $message${NC}"
    fi
}

# Main backup function
main() {
    local mode="${1:-full}"
    
    log "${BLUE}🔄 Starting AMKI PostgreSQL Docker backup...${NC}"
    log "   🎯 Mode: $mode"
    log "   📅 Timestamp: $TIMESTAMP"
    log "   🐳 Container: $CONTAINER_NAME"
    log "   🗄️  Database: $DB_NAME"
    
    # Check if container is running
    if ! check_container; then
        send_notification "error" "Container not running"
        exit 1
    fi
    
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
            log "\n${BLUE}🔄 Creating full backup (SQL + Binary + Schema + Physical)...${NC}"
            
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
            
            # Create physical backup (best effort)
            create_physical_backup || true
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
        log "\n${GREEN}🎉 PostgreSQL Docker backup completed successfully!${NC}"
        log "${BLUE}📁 Backup location: $BACKUP_DIR${NC}"
        log "${BLUE}📊 Total backup size: $total_size${NC}"
        send_notification "success"
    else
        log "\n${RED}❌ Backup completed with errors${NC}"
        send_notification "error" "Some backup operations failed"
        exit 1
    fi
}

# Function to restore from backup
restore_backup() {
    local backup_file="$1"
    local target_db="${2:-${DB_NAME}_restore_$(date +%Y%m%d_%H%M%S)}"
    
    if [ -z "$backup_file" ]; then
        log "${RED}❌ No backup file specified${NC}"
        log "${YELLOW}Usage: $0 restore <backup_file> [target_database]${NC}"
        return 1
    fi
    
    if [ ! -f "$backup_file" ]; then
        log "${RED}❌ Backup file not found: $backup_file${NC}"
        return 1
    fi
    
    log "${BLUE}🔄 Starting restore process...${NC}"
    log "   📁 Backup file: $backup_file"
    log "   🎯 Target database: $target_db"
    
    # Check if container is running
    if ! check_container; then
        return 1
    fi
    
    # Test database connection
    if ! test_connection; then
        return 1
    fi
    
    # Create target database
    log "${BLUE}🗄️  Creating target database: $target_db${NC}"
    if docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -c "CREATE DATABASE \"$target_db\";" 2>/dev/null; then
        log "${GREEN}✅ Target database created${NC}"
    else
        log "${YELLOW}⚠️  Target database may already exist${NC}"
    fi
    
    # Detect backup type and restore
    if [[ "$backup_file" == *.backup ]]; then
        log "${BLUE}💾 Restoring from binary backup...${NC}"
        
        if cat "$backup_file" | docker exec -i "$CONTAINER_NAME" pg_restore -U "$DB_USER" -d "$target_db" -v; then
            log "${GREEN}✅ Binary backup restored successfully${NC}"
        else
            log "${RED}❌ Binary backup restoration failed${NC}"
            return 1
        fi
        
    elif [[ "$backup_file" == *.sql.gz ]]; then
        log "${BLUE}📋 Restoring from compressed SQL backup...${NC}"
        log "${YELLOW}⚠️  Note: SQL backups may have database name conflicts${NC}"
        
        # For SQL dumps, we need to be more careful about database creation
        if zcat "$backup_file" | sed "s/amki_main/$target_db/g" | docker exec -i "$CONTAINER_NAME" psql -U "$DB_USER" -d "$target_db"; then
            log "${GREEN}✅ SQL backup restored successfully${NC}"
        else
            log "${YELLOW}⚠️  SQL backup restoration completed with warnings${NC}"
        fi
        
    elif [[ "$backup_file" == *.sql ]]; then
        log "${BLUE}📋 Restoring from SQL backup...${NC}"
        
        if cat "$backup_file" | sed "s/amki_main/$target_db/g" | docker exec -i "$CONTAINER_NAME" psql -U "$DB_USER" -d "$target_db"; then
            log "${GREEN}✅ SQL backup restored successfully${NC}"
        else
            log "${YELLOW}⚠️  SQL backup restoration completed with warnings${NC}"
        fi
        
    else
        log "${RED}❌ Unsupported backup file format${NC}"
        log "${YELLOW}Supported formats: .backup (binary), .sql.gz (compressed SQL), .sql (SQL)${NC}"
        return 1
    fi
    
    # Verify restoration
    log "${BLUE}🔍 Verifying restored data...${NC}"
    local word_count=$(docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -d "$target_db" -t -c "SELECT COUNT(*) FROM words;" 2>/dev/null | xargs)
    local user_count=$(docker exec "$CONTAINER_NAME" psql -U "$DB_USER" -d "$target_db" -t -c "SELECT COUNT(*) FROM users;" 2>/dev/null | xargs)
    
    if [ -n "$word_count" ] && [ -n "$user_count" ]; then
        log "${GREEN}✅ Restoration verified: $word_count words, $user_count users${NC}"
        log "${BLUE}📊 Restored database: $target_db${NC}"
        return 0
    else
        log "${YELLOW}⚠️  Could not verify restoration (tables may not exist)${NC}"
        return 1
    fi
}

# Show usage information
show_usage() {
    echo "AMKI PostgreSQL Docker Container Backup Script"
    echo ""
    echo "Usage: $0 [MODE|COMMAND]"
    echo ""
    echo "Backup Modes:"
    echo "  full   - Complete backup (SQL + Binary + Schema + Physical) [default]"
    echo "  quick  - Quick binary backup only"
    echo "  sql    - SQL dump backup only"
    echo ""
    echo "Restore Command:"
    echo "  restore <backup_file> [target_database]"
    echo "         - Restore from backup file to target database"
    echo "         - If target_database not specified, auto-generates name"
    echo ""
    echo "Prerequisites:"
    echo "  - Docker container '$CONTAINER_NAME' must be running"
    echo "  - Container must be accessible and healthy"
    echo ""
    echo "Examples:"
    echo "  $0                    # Full backup"
    echo "  $0 full              # Full backup"
    echo "  $0 quick             # Quick backup"
    echo "  $0 sql               # SQL dump only"
    echo "  $0 restore backup.backup                    # Restore to auto-named DB"
    echo "  $0 restore backup.backup my_test_db         # Restore to specific DB"
    echo "  $0 restore amki_full_20250831_210932.sql.gz # Restore SQL backup"
}

# Handle command line arguments
if [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
    show_usage
    exit 0
fi

# Check if Docker is available
if ! command -v docker &> /dev/null; then
    log "${RED}❌ Docker is not installed or not in PATH${NC}"
    exit 1
fi

# Handle restore command
if [ "$1" = "restore" ]; then
    shift  # Remove 'restore' from arguments
    restore_backup "$@"
    exit $?
fi

# Run main backup function
main "$@"